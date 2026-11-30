import { computed, onScopeDispose, readonly, ref } from 'vue'
import { about } from '@/data/about'
import {
  BOOT_COMMAND,
  BOOT_TODOS,
  COMMANDS,
  FALLBACK_REPLY,
  INTERRUPTED_REPLY,
  REVEAL_LENGTH,
  SPINNER_FRAMES,
  SPINNER_VERBS,
  TIMING,
  notFoundReply,
  resolveIntent,
  toolCallFor,
  type Intent,
  type RevealKind,
  type ToolCall,
  type ToolIntent,
} from '@/data/terminal'

export interface ShellBlock { id: number; kind: 'shell'; text: string; typing: boolean }
export interface WelcomeBlock { id: number; kind: 'welcome' }
export interface TodosBlock { id: number; kind: 'todos'; done: number }
export interface PromptBlock { id: number; kind: 'prompt'; text: string }
export interface ToolBlock { id: number; kind: 'tool'; call: ToolCall; status: 'running' | 'done' | 'interrupted' }
export interface TextBlock { id: number; kind: 'text'; tokens: string[]; shown: number; showNext: boolean }
export interface RevealBlock { id: number; kind: RevealKind; shown: number }

export type Block = ShellBlock | WelcomeBlock | TodosBlock | PromptBlock | ToolBlock | TextBlock | RevealBlock
export type Phase = 'booting' | 'running' | 'ready'

export interface SessionOptions {
  /** The question the boot sequence types and answers by itself */
  bootQuery: string
  /** Set when the visitor arrived on a path that doesn't exist */
  notFoundPath?: string | null
  /** Collapses every delay to zero */
  reducedMotion?: boolean
}

function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}

/** Resolves after `ms`, or rejects with an AbortError as soon as `signal` aborts */
export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const onAbort = () => {
      clearTimeout(id)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    const id = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

/** Splits text into words that keep their trailing whitespace, so joining them restores it exactly */
export function tokenize(text: string): string[] {
  return text.match(/\S+\s*/g) ?? []
}

/**
 * Runs the terminal: the boot sequence, then one command at a time. Every step
 * is an awaited, abortable delay, so Esc (or a new command during boot) can
 * stop the sequence cleanly at any point.
 */
export function useTerminalSession(options: SessionOptions) {
  const blocks = ref<Block[]>([])
  // Ready until boot() starts, so a session that never boots still accepts input
  const phase = ref<Phase>('ready')
  /** The prompt's text; the boot sequence types into it too */
  const draft = ref('')
  const history = ref<string[]>([])

  const spinnerFrame = ref(0)
  const verb = ref(SPINNER_VERBS[0])
  const startedAt = ref(0)
  const now = ref(0)
  const elapsed = computed(() => `${Math.max(0, Math.round((now.value - startedAt.value) / 1000))}s`)
  const spinner = computed(() => SPINNER_FRAMES[spinnerFrame.value % SPINNER_FRAMES.length])

  let nextId = 1
  let bootController: AbortController | null = null
  let runController: AbortController | null = null
  let spinnerTimer: ReturnType<typeof setInterval> | undefined

  const delay = (ms: number) => (options.reducedMotion ? 0 : ms)

  /** Appends a block and returns its reactive copy, so later mutations re-render it */
  function push<B extends Block>(block: B): B {
    blocks.value.push(block)
    return blocks.value[blocks.value.length - 1] as B
  }

  function startSpinner() {
    startedAt.value = now.value = Date.now()
    spinnerFrame.value = 0
    verb.value = SPINNER_VERBS[Math.floor(Math.random() * SPINNER_VERBS.length)]
    clearInterval(spinnerTimer)
    spinnerTimer = setInterval(() => {
      now.value = Date.now()
      if (options.reducedMotion) return
      spinnerFrame.value++
      if (spinnerFrame.value % TIMING.verbEvery === 0) {
        verb.value = SPINNER_VERBS[Math.floor(Math.random() * SPINNER_VERBS.length)]
      }
    }, TIMING.spinnerFrame)
  }

  function stopSpinner() {
    clearInterval(spinnerTimer)
    spinnerTimer = undefined
  }

  async function streamText(text: string, showNext: boolean, signal: AbortSignal) {
    const block = push<TextBlock>({ id: nextId++, kind: 'text', tokens: tokenize(text), shown: 0, showNext: false })
    if (options.reducedMotion) {
      block.shown = block.tokens.length
    } else {
      for (let i = 1; i <= block.tokens.length; i++) {
        block.shown = i
        await sleep(TIMING.wordMin + Math.random() * TIMING.wordJitter, signal)
      }
    }
    block.showNext = showNext
  }

  async function reveal(kind: RevealKind, signal: AbortSignal) {
    const block = push<RevealBlock>({ id: nextId++, kind, shown: 0 })
    await sleep(delay(120), signal)
    for (let i = 1; i <= REVEAL_LENGTH[kind]; i++) {
      block.shown = i
      if (i < REVEAL_LENGTH[kind]) await sleep(delay(TIMING.reveal[kind]), signal)
    }
  }

  async function output(intent: ToolIntent, signal: AbortSignal) {
    if (intent === 'about') return streamText(about, true, signal)
    if (intent === 'fallback') return streamText(FALLBACK_REPLY, false, signal)
    return reveal(intent, signal)
  }

  /** Marks whatever was in flight as stopped and says so */
  function settleInterrupted() {
    for (const block of blocks.value) {
      if (block.kind === 'tool' && block.status === 'running') block.status = 'interrupted'
      if (block.kind === 'text' && block.shown < block.tokens.length) block.shown = block.tokens.length
    }
    const tokens = tokenize(INTERRUPTED_REPLY)
    push<TextBlock>({ id: nextId++, kind: 'text', tokens, shown: tokens.length, showNext: false })
  }

  /**
   * Runs one line of input. Resolves when the output has finished, or straight
   * away if something is already running.
   */
  async function run(raw: string, forced?: Intent) {
    const input = raw.trim()
    if (!input) return
    if (phase.value === 'booting') skipBoot()
    if (phase.value === 'running') return

    history.value.push(input)
    const intent = forced ?? resolveIntent(input)

    if (intent === 'clear') {
      blocks.value = []
      return
    }

    push<PromptBlock>({ id: nextId++, kind: 'prompt', text: input })

    const controller = (runController = new AbortController())
    const { signal } = controller
    phase.value = 'running'
    startSpinner()

    try {
      if (intent === 'help') {
        await reveal('help', signal)
      } else {
        await sleep(delay(TIMING.think), signal)
        const tool = push<ToolBlock>({ id: nextId++, kind: 'tool', call: toolCallFor(intent, input), status: 'running' })
        await sleep(delay(TIMING.tool), signal)
        tool.status = 'done'
        await sleep(delay(TIMING.afterTool), signal)
        await output(intent, signal)
      }
    } catch (err) {
      if (!isAbort(err)) throw err
      settleInterrupted()
    } finally {
      if (runController === controller) runController = null
      stopSpinner()
      phase.value = 'ready'
    }
  }

  async function sayNotFound(path: string) {
    const controller = (runController = new AbortController())
    phase.value = 'running'
    startSpinner()
    try {
      await sleep(delay(TIMING.think), controller.signal)
      await streamText(notFoundReply(path), false, controller.signal)
    } catch (err) {
      if (!isAbort(err)) throw err
      settleInterrupted()
    } finally {
      if (runController === controller) runController = null
      stopSpinner()
      phase.value = 'ready'
    }
  }

  /** Types `npx chrish.me`, shows the welcome panel and todos, then asks the boot question */
  async function boot() {
    bootController?.abort()
    runController?.abort()
    stopSpinner()
    blocks.value = []
    draft.value = ''
    phase.value = 'booting'

    const controller = (bootController = new AbortController())
    const { signal } = controller

    try {
      const shell = push<ShellBlock>({ id: nextId++, kind: 'shell', text: '', typing: true })
      await sleep(delay(TIMING.bootDelay), signal)
      if (options.reducedMotion) {
        shell.text = BOOT_COMMAND
      } else {
        for (const ch of BOOT_COMMAND) {
          shell.text += ch
          await sleep(TIMING.bootChar, signal)
        }
      }
      shell.typing = false

      await sleep(delay(TIMING.beforeWelcome), signal)
      push<WelcomeBlock>({ id: nextId++, kind: 'welcome' })

      await sleep(delay(TIMING.beforeTodos), signal)
      const todos = push<TodosBlock>({ id: nextId++, kind: 'todos', done: 0 })
      await sleep(delay(TIMING.beforeFirstTick), signal)
      for (let i = 1; i <= BOOT_TODOS.length; i++) {
        todos.done = i
        await sleep(delay(TIMING.tick), signal)
      }
      await sleep(delay(TIMING.afterTodos), signal)

      if (!options.reducedMotion) {
        for (const ch of options.bootQuery) {
          draft.value += ch
          await sleep(TIMING.queryChar, signal)
        }
        await sleep(TIMING.beforeSubmit, signal)
      }
    } catch (err) {
      if (!isAbort(err)) throw err
      return
    } finally {
      if (bootController === controller) bootController = null
    }

    draft.value = ''
    phase.value = 'ready'
    await run(options.bootQuery, 'about')
    if (options.notFoundPath) await sayNotFound(options.notFoundPath)
  }

  /** Jumps the boot sequence to its finished state, without asking the boot question */
  function skipBoot() {
    if (phase.value !== 'booting') return
    bootController?.abort()
    bootController = null

    const shell = blocks.value.find((b): b is ShellBlock => b.kind === 'shell')
    if (shell) {
      shell.text = BOOT_COMMAND
      shell.typing = false
    } else {
      push<ShellBlock>({ id: nextId++, kind: 'shell', text: BOOT_COMMAND, typing: false })
    }
    if (!blocks.value.some(b => b.kind === 'welcome')) push<WelcomeBlock>({ id: nextId++, kind: 'welcome' })
    const todos = blocks.value.find((b): b is TodosBlock => b.kind === 'todos')
    if (todos) todos.done = BOOT_TODOS.length
    else push<TodosBlock>({ id: nextId++, kind: 'todos', done: BOOT_TODOS.length })

    draft.value = ''
    phase.value = 'ready'
  }

  /** Esc: skips the boot, or stops the running command */
  function interrupt() {
    if (phase.value === 'booting') skipBoot()
    else runController?.abort()
  }

  onScopeDispose(() => {
    bootController?.abort()
    runController?.abort()
    stopSpinner()
  })

  return {
    blocks,
    phase,
    draft,
    history: readonly(history),
    spinner,
    verb,
    elapsed,
    commands: COMMANDS,
    boot,
    run,
    interrupt,
    skipBoot,
  }
}

export type TerminalSession = ReturnType<typeof useTerminalSession>

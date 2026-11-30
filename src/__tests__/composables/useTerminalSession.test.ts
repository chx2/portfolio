import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { effectScope } from 'vue'
import { useTerminalSession, tokenize, type Block, type TextBlock, type ToolBlock } from '@/composables/useTerminalSession'
import { about } from '@/data/about'
import { BOOT_COMMAND, BOOT_TODOS, FALLBACK_REPLY, INTERRUPTED_REPLY, REVEAL_LENGTH } from '@/data/terminal'

function create(options: Partial<Parameters<typeof useTerminalSession>[0]> = {}) {
  const scope = effectScope()
  const session = scope.run(() => useTerminalSession({ bootQuery: 'Who is chris hackett?', ...options }))!
  return { session, stop: () => scope.stop() }
}

/** Lets a run finish under fake timers; reduced motion still waits a 0 ms tick between steps */
async function settle<T>(promise: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(20000)
  return promise
}

const kinds = (blocks: Block[]) => blocks.map(b => b.kind)
const texts = (blocks: Block[]) =>
  blocks.filter((b): b is TextBlock => b.kind === 'text').map(b => b.tokens.slice(0, b.shown).join(''))

describe('tokenize', () => {
  it('keeps whitespace so the joined tokens equal the original text', () => {
    expect(tokenize(about).join('')).toBe(about.trimStart())
    expect(tokenize('one  two\n\nthree')).toEqual(['one  ', 'two\n\n', 'three'])
  })
})

describe('useTerminalSession', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('boots, then asks and answers its own first question', async () => {
    const { session, stop } = create()
    const done = session.boot()

    await vi.advanceTimersByTimeAsync(1500)
    expect(session.phase.value).toBe('booting')
    expect(session.blocks.value[0]).toMatchObject({ kind: 'shell', text: BOOT_COMMAND })

    await vi.advanceTimersByTimeAsync(30000)
    await done

    expect(kinds(session.blocks.value)).toEqual(['shell', 'welcome', 'todos', 'prompt', 'tool', 'text'])
    expect(session.blocks.value[2]).toMatchObject({ done: BOOT_TODOS.length })
    expect(session.blocks.value[3]).toMatchObject({ text: 'Who is chris hackett?' })
    expect(texts(session.blocks.value)[0]).toBe(about.trimStart())
    expect(session.phase.value).toBe('ready')
    stop()
  })

  it('runs a slash command through a tool call and reveals every line', async () => {
    const { session, stop } = create({ reducedMotion: true })
    await settle(session.run('/projects'))

    const [prompt, tool, output] = session.blocks.value
    expect(prompt).toMatchObject({ kind: 'prompt', text: '/projects' })
    expect(tool).toMatchObject({ kind: 'tool', status: 'done' })
    expect(output).toMatchObject({ kind: 'projects', shown: REVEAL_LENGTH.projects })
    expect(session.history.value).toEqual(['/projects'])
    stop()
  })

  it('answers unrecognised questions with the fallback reply', async () => {
    const { session, stop } = create({ reducedMotion: true })
    await settle(session.run('what is the airspeed of a swallow'))
    expect((session.blocks.value[1] as ToolBlock).call.tool).toBe('Grep')
    expect(texts(session.blocks.value)).toEqual([FALLBACK_REPLY])
    stop()
  })

  it('shows /help without a tool call', async () => {
    const { session, stop } = create({ reducedMotion: true })
    await settle(session.run('/help'))
    expect(kinds(session.blocks.value)).toEqual(['prompt', 'help'])
    stop()
  })

  it('clears the screen', async () => {
    const { session, stop } = create({ reducedMotion: true })
    await settle(session.run('/skills'))
    await settle(session.run('/clear'))
    expect(session.blocks.value).toEqual([])
    stop()
  })

  it('stops a running command on interrupt', async () => {
    const { session, stop } = create()
    const running = session.run('/experience')
    await vi.advanceTimersByTimeAsync(1000)
    expect(session.phase.value).toBe('running')

    session.interrupt()
    await running

    const tool = session.blocks.value.find((b): b is ToolBlock => b.kind === 'tool')
    expect(tool?.status).toBe('interrupted')
    expect(texts(session.blocks.value)).toContain(INTERRUPTED_REPLY)
    expect(session.phase.value).toBe('ready')
    stop()
  })

  it('ignores new input while a command is running', async () => {
    const { session, stop } = create()
    const running = session.run('/skills')
    await settle(session.run('/projects'))
    await vi.advanceTimersByTimeAsync(10000)
    await running
    expect(session.blocks.value.filter(b => b.kind === 'prompt')).toHaveLength(1)
    stop()
  })

  it('skips the rest of the boot when a command is run during it', async () => {
    const { session, stop } = create()
    void session.boot()
    await vi.advanceTimersByTimeAsync(800)

    const running = session.run('/contact')
    await vi.advanceTimersByTimeAsync(10000)
    await running

    expect(kinds(session.blocks.value)).toEqual(['shell', 'welcome', 'todos', 'prompt', 'tool', 'contact'])
    expect(session.blocks.value[0]).toMatchObject({ text: BOOT_COMMAND, typing: false })
    expect(session.blocks.value.filter(b => b.kind === 'prompt')).toHaveLength(1)
    stop()
  })

  it('mentions a missing page after the first answer', async () => {
    const { session, stop } = create({ reducedMotion: true, notFoundPath: '/old-page' })
    await settle(session.boot())
    expect(texts(session.blocks.value).at(-1)).toContain('/old-page')
    stop()
  })
})

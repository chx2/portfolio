<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useTerminalSession } from '@/composables/useTerminalSession'
import { useAnchoredScroll } from '@/composables/useAnchoredScroll'
import { useStatusFavicon } from '@/composables/useStatusFavicon'
import { COMMANDS, INPUT_HINTS, QUICK_COMMANDS, REVEAL_LENGTH, TIMING, type CommandName } from '@/data/terminal'
import { QUERIES } from '@/data/chatIntro'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import WelcomePanel from '@/components/terminal/WelcomePanel.vue'
import TodoList from '@/components/terminal/TodoList.vue'
import ToolCall from '@/components/terminal/ToolCall.vue'
import ExperienceLog from '@/components/terminal/ExperienceLog.vue'
import ProjectsTable from '@/components/terminal/ProjectsTable.vue'
import SkillsJson from '@/components/terminal/SkillsJson.vue'
import VideoMeta from '@/components/terminal/VideoMeta.vue'
import HelpList from '@/components/terminal/HelpList.vue'
import HomeIndicator from '@/components/phone/HomeIndicator.vue'
import { liftStyle, usePhoneLayout, useVisualViewport } from '@/composables/usePhoneLayout'

const props = withDefaults(
  defineProps<{
    /** The question the boot sequence asks itself; random when unset */
    bootQuery?: string
    /** Start the boot sequence on mount */
    autoBoot?: boolean
    /** A command to run as soon as the session starts, skipping the boot's own question */
    initialCommand?: string
    /** False while the window is minimized: global shortcuts stand down */
    active?: boolean
    /** Fills the viewport instead of floating as a window */
    maximized?: boolean
  }>(),
  { bootQuery: undefined, autoBoot: true, initialCommand: undefined, active: true, maximized: false },
)

const emit = defineEmits<{ close: []; minimize: []; maximize: []; openFile: [name: string] }>()

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const finePointer = window.matchMedia?.('(pointer: fine)').matches ?? false
const notFoundPath = window.location.pathname !== '/' ? window.location.pathname : null

const session = useTerminalSession({
  bootQuery: props.bootQuery ?? QUERIES[Math.floor(Math.random() * QUERIES.length)],
  notFoundPath,
  reducedMotion,
})
const { blocks, phase, draft, spinner, verb, elapsed } = session

const NEXT_COMMANDS: CommandName[] = ['projects', 'experience', 'contact']

// --- Phone: a full-screen app ---

const phone = usePhoneLayout()
/** While typing, the keyboard takes half the screen: the quick keys step aside */
const typing = ref(false)
const lift = ref(0)
const viewport = useVisualViewport()
/** Fit the app to what the keyboard leaves visible (iOS doesn't resize the page) */
const pageStyle = computed(() => {
  if (!phone.value) return undefined
  const fit = viewport.height.value != null ? { top: `${viewport.top.value}px`, height: `${viewport.height.value}px`, bottom: 'auto' } : {}
  return { ...fit, ...liftStyle(lift.value) }
})

// --- Scrolling ---

const logEl = ref<HTMLElement | null>(null)
const contentEl = ref<HTMLElement | null>(null)
const scroll = useAnchoredScroll(logEl, contentEl, { anchorSelector: '[data-anchor]', reducedMotion })
const { spacer } = scroll

// A cleared or restarted log is a new array; a sent prompt arrives as the new last block
watch(
  () => [blocks.value, blocks.value.length] as const,
  ([list, length], previous) => {
    const replaced = !previous || list !== previous[0]
    if (replaced) scroll.reset()
    const grew = length > (replaced ? 0 : previous[1])
    if (grew && list[length - 1]?.kind === 'prompt') scroll.anchorToLatest()
  },
)

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])

function onLogKeydown(e: KeyboardEvent) {
  if (SCROLL_KEYS.has(e.key)) scroll.onUserScroll()
}

/** Clicking the log puts the cursor back in the prompt, like a real terminal */
function onLogClick(e: MouseEvent) {
  if (!finePointer) return
  if ((e.target as HTMLElement | null)?.closest('a, button')) return
  if (window.getSelection()?.toString()) return
  inputEl.value?.focus({ preventScroll: true })
}

// --- Prompt ---

const inputEl = ref<HTMLInputElement | null>(null)
let historyIndex = -1

const menuIndex = ref(0)
const menuItems = computed(() => {
  const value = draft.value.trim().toLowerCase()
  if (phase.value === 'booting' || !value.startsWith('/') || /\s/.test(value)) return []
  return COMMANDS.filter(c => `/${c.name}`.startsWith(value))
})
const menuOpen = computed(() => menuItems.value.length > 0)
const activeOption = computed(() =>
  menuOpen.value ? `command-option-${menuItems.value[menuIndex.value % menuItems.value.length].name}` : undefined,
)
watch(menuItems, () => {
  menuIndex.value = 0
})

function submit(text?: string) {
  // The run key doubles as a stop button while a command is running
  if (phase.value === 'running') {
    session.interrupt()
    return
  }
  const value = (text ?? draft.value).trim()
  if (!value) return
  draft.value = ''
  historyIndex = -1
  void session.run(value)
}

function runCommand(name: CommandName) {
  if (phase.value === 'running') return
  submit(`/${name}`)
}

function recall(direction: -1 | 1) {
  const list = session.history.value
  if (!list.length) return
  if (historyIndex < 0) historyIndex = list.length
  historyIndex = Math.min(list.length, Math.max(0, historyIndex + direction))
  draft.value = historyIndex === list.length ? '' : list[historyIndex]
}

function onKeydown(e: KeyboardEvent) {
  // Typing during the boot drops the auto-typed question, so the visitor starts clean
  if (phase.value === 'booting' && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter')) {
    session.skipBoot()
    if (e.key === 'Enter') {
      e.preventDefault()
      return
    }
  }

  if (menuOpen.value) {
    const count = menuItems.value.length
    const current = menuItems.value[menuIndex.value % count]
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      menuIndex.value = (menuIndex.value + (e.key === 'ArrowDown' ? 1 : count - 1)) % count
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      draft.value = `/${current.name}`
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      submit(`/${current.name}`)
      return
    }
  }

  if (e.key === 'Escape') {
    e.preventDefault()
    if (phase.value === 'ready') draft.value = ''
    else session.interrupt()
  } else if (e.key === 'ArrowUp' && !menuOpen.value) {
    e.preventDefault()
    recall(-1)
  } else if (e.key === 'ArrowDown' && !menuOpen.value) {
    e.preventDefault()
    recall(1)
  }
}

/** Esc stops from anywhere; `/` jumps to the prompt with a slash typed */
function onWindowKeydown(e: KeyboardEvent) {
  if (!props.active) return
  const target = e.target as HTMLElement | null
  const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  if (typing) return
  if (e.key === 'Escape' && phase.value !== 'ready') {
    session.interrupt()
  } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault()
    session.skipBoot()
    draft.value = '/'
    inputEl.value?.focus({ preventScroll: true })
  }
}

// --- Placeholder hints, typed out and erased in a loop ---

const hint = ref(reducedMotion ? INPUT_HINTS[0] : '')
let hintTimer: ReturnType<typeof setTimeout> | undefined

function cycleHints(index = 0, length = 0, typing = true) {
  const full = INPUT_HINTS[index % INPUT_HINTS.length]
  hint.value = full.slice(0, length)
  if (typing && length < full.length) hintTimer = setTimeout(() => cycleHints(index, length + 1, true), TIMING.hintChar)
  else if (typing) hintTimer = setTimeout(() => cycleHints(index, length, false), TIMING.hintHold)
  else if (length > 0) hintTimer = setTimeout(() => cycleHints(index, length - 1, false), TIMING.hintErase)
  else hintTimer = setTimeout(() => cycleHints(index + 1, 0, true), 300)
}

// --- Window ---

/** Double-clicking the title bar maximizes, as on a desktop */
function onTitlebarDblclick(e: MouseEvent) {
  if ((e.target as HTMLElement | null)?.closest('button')) return
  emit('maximize')
}

// --- Status ---

const statusText = computed(() => ({ booting: 'booting', running: 'working', ready: 'ready' })[phase.value])
useStatusFavicon(computed(() => phase.value !== 'ready'))

// Restoring a minimized window puts the cursor back in the prompt
watch(
  () => props.active,
  active => {
    if (active && finePointer) nextTick(() => inputEl.value?.focus({ preventScroll: true }))
  },
)

onMounted(() => {
  window.addEventListener('keydown', onWindowKeydown)
  if (!reducedMotion) cycleHints()
  if (finePointer) inputEl.value?.focus({ preventScroll: true })
  if (props.autoBoot) void session.boot()
  // Running a command mid-boot skips straight to the finished boot, then runs it
  if (props.initialCommand) void session.run(props.initialCommand)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onWindowKeydown)
  clearTimeout(hintTimer)
})

defineExpose({ session })
</script>

<template>
  <div class="terminal terminal-page" :class="{ maximized, phone, typing }" :style="pageStyle">
    <h1 class="sr-only">Chris Hackett — Portfolio</h1>

    <div class="window">
      <header v-if="phone" class="titlebar app-bar">
        <button type="button" class="back" aria-label="Minimize terminal" @click="emit('minimize')">
          <svg viewBox="0 0 12 20" aria-hidden="true" focusable="false"><path d="M10 2L2 10l8 8" /></svg>
          <span>Home</span>
        </button>
        <span class="app-title t-strong">Terminal <span class="t-muted">· zsh</span></span>
        <button type="button" class="quit" aria-label="Close terminal" title="Quit, ending the session" @click="emit('close')">Quit</button>
      </header>
      <header v-else class="titlebar" @dblclick="onTitlebarDblclick">
        <span class="lights" role="group" aria-label="Window controls">
          <button type="button" class="light close" aria-label="Close terminal" title="Close" @click="emit('close')">
            <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3.5 3.5l5 5m0-5l-5 5" /></svg>
          </button>
          <button type="button" class="light minimize" aria-label="Minimize terminal" title="Minimize" @click="emit('minimize')">
            <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3 6h6" /></svg>
          </button>
          <button
            type="button"
            class="light maximize"
            :aria-label="maximized ? 'Restore terminal size' : 'Maximize terminal'"
            :aria-pressed="maximized"
            :title="maximized ? 'Restore' : 'Maximize'"
            @click="emit('maximize')"
          >
            <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path :d="maximized ? 'M6 2.5v3.5h3.5M6 9.5V6H2.5' : 'M3.5 6h5M6 3.5v5'" /></svg>
          </button>
        </span>
        <span class="title t-muted">chris@portfolio — ~/portfolio — zsh</span>
      </header>

      <div
        ref="logEl"
        class="log"
        role="log"
        aria-label="Conversation"
        aria-live="polite"
        :aria-busy="phase !== 'ready'"
        tabindex="0"
        @wheel.passive="scroll.onUserScroll"
        @touchmove.passive="scroll.onUserScroll"
        @keydown="onLogKeydown"
        @click="onLogClick"
      >
        <div ref="contentEl" class="content">
          <template v-for="block in blocks" :key="block.id">
            <p v-if="block.kind === 'shell'" class="shell">
              <span class="t-green">chris@portfolio</span> <span class="t-accent">~</span> <span class="t-muted">%</span>
              {{ block.text }}<span v-if="block.typing" class="cursor" aria-hidden="true" />
            </p>

            <WelcomePanel v-else-if="block.kind === 'welcome'" @run="runCommand" />

            <TodoList v-else-if="block.kind === 'todos'" :done="block.done" />

            <p v-else-if="block.kind === 'prompt'" class="prompt" data-anchor>
              <span class="t-accent" aria-hidden="true">&gt;</span> {{ block.text }}
            </p>

            <ToolCall v-else-if="block.kind === 'tool'" :call="block.call" :status="block.status" />

            <div v-else-if="block.kind === 'text'" class="reply">
              <span class="t-strong" aria-hidden="true">●</span>
              <div class="reply-body">
                <p class="reply-text">{{ block.tokens.slice(0, block.shown).join('') }}<span
                  v-if="block.shown < block.tokens.length"
                  class="cursor accent"
                  aria-hidden="true"
                /></p>
                <p v-if="block.showNext" class="next t-muted t-fade-up">
                  next →
                  <template v-for="(name, i) in NEXT_COMMANDS" :key="name">
                    <span v-if="i > 0" aria-hidden="true"> · </span>
                    <button type="button" class="inline-command" @click="runCommand(name)">/{{ name }}</button>
                  </template>
                </p>
              </div>
            </div>

            <ExperienceLog v-else-if="block.kind === 'experience'" :shown="block.shown" />
            <ProjectsTable v-else-if="block.kind === 'projects'" :shown="block.shown" />
            <SkillsJson v-else-if="block.kind === 'skills'" :shown="block.shown" />
            <template v-else-if="block.kind === 'contact'">
              <VideoMeta :shown="block.shown" />
              <p v-if="block.shown >= REVEAL_LENGTH.contact" class="media-link t-muted t-fade-up">
                <span aria-hidden="true">▶</span> play it on your desktop:
                <button type="button" class="inline-command" @click="emit('openFile', 'say-hello.mp4')">say-hello.mp4</button>
              </p>
            </template>
            <HelpList v-else-if="block.kind === 'help'" :shown="block.shown" @run="runCommand" />
          </template>

          <p v-if="phase === 'running'" class="spinner t-fade-up" role="status">
            <span class="frame" aria-hidden="true">{{ spinner }}</span> {{ verb }}…
            <span class="t-muted">({{ elapsed }} · <span class="esc-hint">esc to interrupt</span><span class="tap-hint">tap ■ to stop</span>)</span>
          </p>
        </div>
        <div :style="{ height: `${spacer}px` }" aria-hidden="true" />
      </div>

      <div class="input-area" role="region" aria-label="Chat input">
        <form class="prompt-box" :class="{ ready: phase === 'ready' }" @submit.prevent="submit()">
          <label for="terminal-input" class="t-accent prompt-label">&gt;<span class="sr-only">Ask a question or type a command</span></label>
          <input
            id="terminal-input"
            ref="inputEl"
            v-model="draft"
            type="text"
            role="combobox"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="send"
            aria-autocomplete="list"
            aria-controls="command-menu"
            :aria-expanded="menuOpen"
            :aria-activedescendant="activeOption"
            :placeholder="phase === 'booting' ? '' : hint"
            @keydown="onKeydown"
            @focus="typing = true"
            @blur="typing = false"
          >
          <!-- Pressing run keeps the prompt focused, so a phone's keyboard stays up and nothing shifts under the tap -->
          <button
            type="submit"
            class="run"
            :class="{ stop: phase === 'running' }"
            :aria-label="phase === 'running' ? 'Stop' : 'Run'"
            @mousedown.prevent
          >
            <span aria-hidden="true">{{ phase === 'running' ? '■' : '⏎' }}</span>
          </button>
        </form>

        <ul v-if="menuOpen" id="command-menu" role="listbox" aria-label="Commands" class="menu">
          <li
            v-for="(command, i) in menuItems"
            :id="`command-option-${command.name}`"
            :key="command.name"
            role="option"
            :aria-selected="i === menuIndex"
            :class="{ active: i === menuIndex }"
            @mousedown.prevent
            @mouseenter="menuIndex = i"
            @click="submit(`/${command.name}`)"
          >
            <span class="option-name">/{{ command.name }}</span><span class="t-muted">{{ command.description }}</span>
          </li>
        </ul>
        <div v-else class="keys-slot">
          <div v-show="phase !== 'running'" class="keys">
            <span class="t-muted try" aria-hidden="true">try</span>
            <button
              v-for="(name, i) in QUICK_COMMANDS"
              :key="name"
              type="button"
              class="key"
              :style="{ animationDelay: `${i * 60}ms` }"
              @click="runCommand(name)"
            >
              /{{ name }}
            </button>
          </div>
        </div>
      </div>

      <footer class="statusbar t-muted">
        <span class="shortcuts">/help for commands · ↑ history · esc interrupt</span>
        <span class="status-right">
          <span class="wide-only">~/portfolio</span>
          <span class="wide-only">⎇ main</span>
          <span :class="phase === 'ready' ? 't-green' : 't-amber'">● {{ statusText }}</span>
          <span class="tools">
            <ThemeToggle />
            <a href="/?plain" class="reader-link" aria-label="View plain HTML version" title="Reader view">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </a>
          </span>
        </span>
      </footer>
      <HomeIndicator v-if="phone" @lift="lift = $event" @home="emit('minimize')" />
    </div>

    <footer class="page-footer t-muted">
      <span>Chris Hackett · built with Vue 3, TypeScript &amp; Tailwind</span>
      <span class="page-links">
        <a href="https://github.com/chx2/portfolio" target="_blank" rel="noopener noreferrer">view source ↗</a>
        <button type="button" @click="session.boot()">↺ replay boot</button>
      </span>
    </footer>
  </div>
</template>

<style scoped>
.terminal-page {
  height: 100dvh;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 32px 24px 16px;
  font-size: 14px;
  line-height: 1.6;
  transition: padding 0.35s var(--ease-out);
}
.terminal-page.maximized {
  padding: 0;
  gap: 0;
}

.window {
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--term-border);
  border-radius: 14px;
  background: var(--term-window);
  overflow: hidden;
  animation: term-window-in 0.7s var(--ease-out) both;
  transition: max-width 0.35s var(--ease-out), border-radius 0.35s var(--ease-out);
}
.maximized .window {
  max-width: 100%;
  border-color: transparent;
  border-radius: 0;
}
.maximized .page-footer {
  display: none;
}

.titlebar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 14px;
  height: 40px;
  padding: 0 16px;
  border-bottom: 1px solid var(--term-rule);
  background: var(--term-chrome);
}
.titlebar {
  user-select: none;
}
.lights {
  display: flex;
  margin-left: -4px;
}
/* A 20px hit area around each 12px light */
.light {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.light svg {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--term-faint);
  fill: none;
  stroke: transparent;
  stroke-width: 1.4;
  stroke-linecap: round;
  transition: background-color 0.15s, stroke 0.15s;
}
/* Grey until the controls are pointed at, then traffic-light colors with glyphs */
.lights:hover .close svg,
.close:focus-visible svg { background: #ff5f57; }
.lights:hover .minimize svg,
.minimize:focus-visible svg { background: #febc2e; }
.lights:hover .maximize svg,
.maximize:focus-visible svg { background: #28c840; }
.lights:hover svg,
.light:focus-visible svg {
  stroke: rgba(0, 0, 0, 0.55);
}
.light:focus-visible {
  outline: none;
}
.light:focus-visible svg {
  box-shadow: 0 0 0 2px var(--term-accent);
}
/* Touch screens have no hover, so the colors show all the time */
@media (hover: none) {
  .close svg { background: #ff5f57; }
  .minimize svg { background: #febc2e; }
  .maximize svg { background: #28c840; }
}
.title {
  flex: 1;
  text-align: center;
  font-size: 12px;
  margin-right: 52px;
}

/* --- Log --- */
.log {
  flex: 1;
  min-height: 0;
  position: relative;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 20px 24px;
}
.log:focus-visible {
  outline: 2px solid var(--term-accent);
  outline-offset: -2px;
}
.content {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.content p {
  margin: 0;
}
.shell {
  white-space: pre-wrap;
}
.cursor {
  display: inline-block;
  width: 8px;
  height: 1.1em;
  margin-left: 2px;
  vertical-align: -0.2em;
  background: var(--term-text);
  animation: term-blink 0.8s step-end infinite;
}
.cursor.accent {
  background: var(--term-accent);
  animation-duration: 0.7s;
}
.prompt {
  padding: 6px 12px;
  border-radius: 6px;
  background: var(--term-raised);
  color: var(--term-strong);
  overflow-wrap: anywhere;
  animation: term-sent 1.1s var(--ease-out) both;
}
.reply {
  display: flex;
  gap: 10px;
}
.reply-body {
  min-width: 0;
  max-width: 820px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.reply-text {
  white-space: pre-line;
  color: var(--term-text);
}
.inline-command {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--term-accent);
  cursor: pointer;
}
.inline-command:hover,
.inline-command:focus-visible {
  text-decoration: underline;
}
.media-link {
  margin-left: 20px !important;
}
.spinner {
  color: var(--term-amber);
}
.frame {
  display: inline-block;
  width: 1.2ch;
}
.tap-hint {
  display: none;
}

/* --- Prompt --- */
.input-area {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 24px 16px;
  border-top: 1px solid var(--term-rule);
}
.prompt-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 6px 4px 14px;
  border-radius: 8px;
  border: 1px solid var(--term-border);
  transition: border-color 0.2s, box-shadow 0.2s;
}
.prompt-box.ready {
  border-color: var(--term-accent);
}
.prompt-box:focus-within {
  box-shadow: 0 0 0 3px var(--term-accent-bg);
}
.prompt-label {
  font-weight: 700;
}
.prompt-box input {
  flex: 1;
  min-width: 0;
  height: 40px;
  border: 0;
  background: transparent;
  color: var(--term-strong);
  font: inherit;
  caret-color: var(--term-accent);
  outline: none;
}
.prompt-box input::placeholder {
  color: var(--term-muted);
}
.run {
  min-width: 44px;
  height: 40px;
  padding: 0 12px;
  border-radius: 6px;
  border: 1px solid var(--term-border);
  background-color: var(--term-raised);
  color: var(--term-muted);
  font: inherit;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, color 0.15s;
}
.run:hover,
.run:focus-visible {
  border-color: var(--term-accent);
  color: var(--term-accent);
}
.run.stop {
  color: var(--term-amber);
}

.menu {
  margin: 0;
  padding: 4px;
  list-style: none;
  border-radius: 8px;
  border: 1px solid var(--term-border);
  background: var(--term-chrome);
  animation: term-fade-up 0.18s ease both;
}
.menu li {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 34px;
  padding: 0 12px;
  border-radius: 6px;
  cursor: pointer;
}
.menu li.active {
  background: var(--term-accent-bg);
  color: var(--term-strong);
}
.option-name {
  width: 14ch;
  flex: none;
}
.menu li.active .option-name {
  color: var(--term-accent);
  font-weight: 700;
}

.keys-slot {
  min-height: 44px;
}
.keys {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.try {
  font-size: 12px;
}
.key {
  min-height: 44px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--term-border);
  border-bottom-width: 3px;
  background-color: var(--term-raised);
  color: var(--term-text);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  animation: term-fade-up 0.35s var(--ease-out) backwards;
  transition: background-color 0.15s, border-color 0.15s, transform 0.12s;
}
.key:hover,
.key:focus-visible {
  border-color: var(--term-accent);
  background-color: var(--term-accent-bg);
}
.key:active {
  transform: translateY(1px);
}

/* --- Status bar --- */
.statusbar {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 4px 20px;
  padding: 4px 16px 4px 24px;
  border-top: 1px solid var(--term-rule);
  background: var(--term-chrome);
  font-size: 12px;
}
.status-right {
  display: flex;
  align-items: center;
  gap: 16px;
}
.tools {
  display: flex;
  align-items: center;
  gap: 2px;
}
.reader-link {
  display: flex;
  padding: 6px;
  border-radius: 8px;
  color: var(--term-muted);
  transition: background-color 0.2s, color 0.2s;
}
.reader-link:hover,
.reader-link:focus-visible {
  background-color: var(--term-raised);
  color: var(--term-accent);
}
.reader-link svg {
  width: 16px;
  height: 16px;
}

.page-footer {
  flex: none;
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 16px;
  font-size: 12px;
  animation: term-fade-up 0.5s ease 0.6s both;
}
.page-links {
  display: flex;
  align-items: center;
  gap: 16px;
}
.page-links a {
  color: inherit;
  text-decoration: none;
}
.page-links a:hover,
.page-links a:focus-visible {
  color: var(--term-accent);
}
.page-links button {
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid var(--term-border);
  background: none;
  font: inherit;
  color: inherit;
  cursor: pointer;
}
.page-links button:hover,
.page-links button:focus-visible {
  border-color: var(--term-accent);
  color: var(--term-accent);
}

/* --- Phone: a full-screen app --- */
.terminal-page.phone {
  transition: none;
}
.app-bar {
  gap: 4px;
  height: calc(48px + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) 8px 0 4px;
}
.app-title {
  flex: 1;
  text-align: center;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
}
.back,
.quit {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 80px;
  min-height: 44px;
  padding: 0 8px;
  border: 0;
  border-radius: 10px;
  background: none;
  font: inherit;
  font-size: 14px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.back {
  color: var(--term-accent);
}
.quit {
  justify-content: flex-end;
  color: #ff5f57;
}
.back svg {
  width: 10px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.back:active,
.quit:active {
  background: var(--term-accent-bg);
}
.back:focus-visible,
.quit:focus-visible {
  outline: 2px solid var(--term-accent);
  outline-offset: -2px;
}
/* Every quick key on screen at once, two by two */
.phone .keys {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  overflow: visible;
}
.phone .key {
  min-height: 40px;
}
.phone .keys-slot {
  min-height: 0;
}
/* The keyboard is up: keep the log and the prompt, drop the keys and status bar */
.phone.typing .keys-slot,
.phone.typing .statusbar,
.phone.typing .home-indicator {
  display: none;
}
.phone .statusbar {
  padding-bottom: 4px;
}

/* --- Phone --- */
@media (max-width: 639px) {
  .terminal-page {
    padding: 0;
    gap: 0;
    font-size: 13px;
  }
  .window {
    border: 0;
    border-radius: 0;
  }
  /* The window already fills a phone, so maximize has nothing to do */
  .maximize {
    display: none;
  }
  .light {
    width: 32px;
    height: 32px;
  }
  .title {
    margin-right: 0;
    text-align: left;
  }
  .log {
    padding: 16px;
  }
  .input-area {
    padding: 12px 16px;
  }
  .prompt-box input {
    font-size: 16px; /* keeps iOS from zooming into the field */
  }
  .menu li {
    min-height: 46px;
  }
  .keys {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .try {
    display: none;
  }
  .key {
    flex: none;
  }
  .esc-hint,
  .shortcuts,
  .wide-only {
    display: none;
  }
  .tap-hint {
    display: inline;
  }
  .statusbar {
    padding: 4px 8px 4px 16px;
    padding-bottom: max(4px, env(safe-area-inset-bottom));
    justify-content: flex-end;
  }
  .page-footer {
    display: none;
  }
}
</style>

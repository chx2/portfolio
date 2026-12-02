<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import TerminalPortfolio from '@/components/TerminalPortfolio.vue'
import FileIcon from '@/components/desktop/FileIcon.vue'
import FileWindow from '@/components/desktop/FileWindow.vue'
import CrispyAssistant from '@/components/desktop/CrispyAssistant.vue'
import BallAndChain from '@/components/desktop/BallAndChain.vue'
import BannerArt from '@/components/terminal/BannerArt.vue'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import PhoneHome from '@/components/phone/PhoneHome.vue'
import { DESKTOP_CAPTION, DESKTOP_FILES, type DesktopFile } from '@/data/desktop'
import { FULL_NAME_LINES } from '@/data/terminal'
import { useCrispy } from '@/composables/useCrispy'
import { useIconDrag } from '@/composables/useIconDrag'
import { useAppHistory } from '@/composables/useAppHistory'
import { usePhoneLayout } from '@/composables/usePhoneLayout'
import type { Vec } from '@/utils/chainPhysics'

defineProps<{
  /** Passed through to the terminal; random when unset */
  bootQuery?: string
}>()

type WindowState = 'open' | 'minimized' | 'closed'

/** Closed unmounts the terminal (relaunching reboots it); minimized only hides it */
const windowState = ref<WindowState>('open')
const maximized = ref(false)
/** Which animation the window uses to leave and come back */
const motion = ref<'close' | 'minimize'>('close')
/** Run once by a freshly launched terminal, when a file asked for it */
const launchCommand = ref<string | undefined>()

const terminal = ref<InstanceType<typeof TerminalPortfolio> | null>(null)
const terminalOpen = computed(() => windowState.value === 'open')

const openFile = ref<DesktopFile | null>(null)
const dockTerminal = ref<HTMLButtonElement | null>(null)
const phoneHome = ref<InstanceType<typeof PhoneHome> | null>(null)
let returnFocus: HTMLElement | null = null

/** On a phone the desktop is a home screen, and files and the terminal open as full-screen apps */
const phone = usePhoneLayout()

function focusDock() {
  void nextTick(() => {
    if (phone.value) phoneHome.value?.focusTerminal()
    else dockTerminal.value?.focus({ preventScroll: true })
  })
}

function closeTerminal() {
  motion.value = 'close'
  windowState.value = 'closed'
  maximized.value = false
  focusDock()
}

function minimizeTerminal() {
  motion.value = 'minimize'
  windowState.value = 'minimized'
  focusDock()
}

function toggleMaximize() {
  maximized.value = !maximized.value
}

/** Relaunches a closed terminal or restores a minimized one, optionally running a command in it */
function openTerminal(command?: string) {
  openFile.value = null
  if (windowState.value === 'closed') {
    motion.value = 'close'
    launchCommand.value = command
  } else if (command) {
    const session = terminal.value?.session
    if (session && session.phase.value !== 'running') void session.run(command)
  }
  windowState.value = 'open'
}

// --- Arranging icons ---

const iconDrag = useIconDrag()
const { dragging, arranged } = iconDrag

/** A link in the terminal: tuck the terminal away and open the file on the desktop */
function openFromTerminal(name: string) {
  const file = DESKTOP_FILES.find(f => f.name === name)
  if (!file) return
  minimizeTerminal()
  returnFocus = null
  openFile.value = file
}

function showFile(file: DesktopFile, e: MouseEvent) {
  if (iconDrag.consumeDragClick()) return
  openApp(file, e.currentTarget as HTMLElement)
}

function openApp(file: DesktopFile, from: HTMLElement) {
  returnFocus = from
  openFile.value = file
}

function closeFile() {
  openFile.value = null
  const target = returnFocus
  returnFocus = null
  void nextTick(() => target?.focus({ preventScroll: true }))
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && !terminalOpen.value && openFile.value) closeFile()
}

// The phone's back gesture leaves whichever app is open for the home screen
useAppHistory(
  computed(() => phone.value && (terminalOpen.value || !!openFile.value)),
  () => {
    if (openFile.value) closeFile()
    else if (terminalOpen.value) minimizeTerminal()
  },
)

// --- Crispy, who guards the files ---

const finePointer = window.matchMedia?.('(pointer: fine)').matches ?? false
/** Touch screens get the ball too: it hangs from the last touch and is shaken off for real */
const touch = !finePointer && (window.matchMedia?.('(pointer: coarse)').matches ?? false)
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const crispy = useCrispy({ allowChain: (finePointer || touch) && !reducedMotion, touch })
const { anger, locked: editLocked, visible: crispyVisible, message: crispyMessage, hint: crispyHint, chainLevel, chainId } = crispy

/** Where the pointer is, so a new ball starts under it */
const pointer: Vec = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
function trackPointer(e: PointerEvent) {
  pointer.x = e.clientX
  pointer.y = e.clientY
}

// --- Menu bar clock ---

const clockFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })
const clock = ref(clockFormat.format(new Date()))
let clockTimer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('pointermove', trackPointer, { passive: true })
  // A tap never moves: the ball should still land where the finger last was
  window.addEventListener('pointerdown', trackPointer, { passive: true })
  clockTimer = setInterval(() => (clock.value = clockFormat.format(new Date())), 15000)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('pointermove', trackPointer)
  window.removeEventListener('pointerdown', trackPointer)
  clearInterval(clockTimer)
})

defineExpose({ windowState, maximized, crispy, phone })
</script>

<template>
  <div class="desktop terminal">
    <Transition name="desk">
      <div v-show="!terminalOpen" class="desk" :class="{ phone }" :inert="terminalOpen">
        <h1 class="sr-only">Chris Hackett — Portfolio</h1>

        <PhoneHome
          v-if="phone"
          ref="phoneHome"
          :terminal-state="windowState"
          :open-name="openFile?.name"
          :inert="!!openFile"
          @open="openApp"
          @open-terminal="openTerminal()"
        />

        <template v-else>
        <header class="menubar">
          <span class="t-strong brand"><span class="t-accent" aria-hidden="true">◆</span> chrish.me</span>
          <span class="menubar-right">
            <button v-if="arranged" type="button" class="tidy t-muted" @click="iconDrag.tidy()">tidy up</button>
            <ThemeToggle />
            <span class="t-muted clock">{{ clock }}</span>
          </span>
        </header>

        <div class="wallpaper">
          <BannerArt :lines="FULL_NAME_LINES" label="Chris Hackett" class="wallpaper-art" aria-hidden="true" />
          <p class="caption t-muted" role="status">
            {{ windowState === 'minimized' ? DESKTOP_CAPTION.minimized : DESKTOP_CAPTION.closed }}
          </p>
        </div>

        <nav class="icons-nav" aria-label="Desktop files">
          <ul class="icons">
            <li v-for="file in DESKTOP_FILES" :key="file.name">
              <button
                type="button"
                class="icon"
                :class="{ selected: openFile?.name === file.name, dragging: dragging === file.name }"
                :style="iconDrag.styleFor(file.name)"
                :aria-label="`Open ${file.name}`"
                @pointerdown="iconDrag.onPointerDown(file.name, $event)"
                @click="showFile(file, $event)"
              >
                <FileIcon :kind="file.kind" />
                <span class="icon-label">{{ file.name }}</span>
              </button>
            </li>
          </ul>
        </nav>
        </template>

        <Transition :name="phone ? 'app' : 'viewer'">
          <div v-if="openFile" class="viewer-layer">
            <FileWindow
              :key="openFile.name"
              :file="openFile"
              :edit-locked="editLocked"
              :strikes="crispy.strikes.value"
              :chained="chainLevel > 0"
              @reset-crispy="crispy.reset()"
              @close="closeFile"
              @tamper="crispy.strike()"
              @refused="crispy.refuse()"
              @eyeing="crispy.snark()"
              @run-in-terminal="openTerminal(`/${openFile.command}`)"
            />
          </div>
        </Transition>

        <nav v-if="!phone" class="dock" aria-label="Dock">
          <button
            ref="dockTerminal"
            type="button"
            class="dock-item"
            :aria-label="windowState === 'minimized' ? 'Restore terminal' : 'Open terminal'"
            title="Terminal"
            @click="openTerminal()"
          >
            <FileIcon kind="terminal" />
            <span v-if="windowState === 'minimized'" class="running" aria-hidden="true" />
          </button>
          <span class="dock-rule" aria-hidden="true" />
          <a class="dock-item" href="/?plain" aria-label="Reader view" title="Reader view">
            <FileIcon kind="text" />
          </a>
        </nav>
      </div>
    </Transition>

    <Transition name="crispy">
      <CrispyAssistant
        v-if="crispyVisible"
        :anger="anger"
        :message="crispyMessage"
        :hint="crispyHint"
        :erratic="!reducedMotion"
        @dismiss="crispy.dismiss()"
      />
    </Transition>
    <BallAndChain v-if="chainLevel" :key="chainId" :strike="chainLevel" :start="{ ...pointer }" :touch="touch" @broken="crispy.chainBroken()" />

    <Transition :name="`win-${motion}`">
      <TerminalPortfolio
        v-if="windowState !== 'closed'"
        v-show="terminalOpen"
        ref="terminal"
        class="window-layer"
        :boot-query="bootQuery"
        :initial-command="launchCommand"
        :active="terminalOpen"
        :maximized="maximized"
        @close="closeTerminal"
        @minimize="minimizeTerminal"
        @maximize="toggleMaximize"
        @open-file="openFromTerminal"
      />
    </Transition>
  </div>
</template>

<style scoped>
.desktop {
  position: relative;
  height: 100dvh;
  overflow: hidden;
  background-color: var(--term-page);
  background-image: radial-gradient(var(--term-dots) 1px, transparent 1px);
  background-size: 24px 24px;
  animation: term-drift 30s linear infinite;
  font-size: 14px;
}

.desk {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
}

/* --- Menu bar --- */
.menubar {
  flex: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 32px;
  padding: 0 12px 0 16px;
  border-bottom: 1px solid var(--term-rule);
  background: color-mix(in srgb, var(--term-chrome) 85%, transparent);
  backdrop-filter: blur(8px);
  font-size: 12px;
}
.brand {
  font-weight: 700;
}
.menubar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* --- Wallpaper --- */
.wallpaper {
  position: absolute;
  inset: 32px 0 96px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  padding: 0 24px;
  pointer-events: none;
}
.wallpaper-art {
  width: min(560px, 60vw);
  color: var(--term-faint);
  opacity: 0.55;
}
.caption {
  margin: 0;
  font-size: 12px;
  text-align: center;
}

/* --- Icons --- */
.icons-nav {
  position: relative;
  flex: 1;
  min-height: 0;
  width: max-content;
  padding: 16px 16px 104px;
}
/* A column of icons that wraps into a second column on short screens */
.icons {
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(auto-fill, 108px);
  gap: 4px 8px;
  height: 100%;
  width: max-content;
  margin: 0;
  padding: 0;
  list-style: none;
}
.icon {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 112px;
  padding: 8px 4px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: none;
  color: var(--term-text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, transform 0.15s;
}
.icon:hover,
.icon:focus-visible {
  background: var(--term-accent-bg);
  outline: none;
}
.icon:focus-visible,
.icon.selected {
  border-color: var(--term-accent);
}
.icon {
  /* Pointer drags move the icon; touch keeps scrolling the page */
  touch-action: pan-y;
  user-select: none;
}
.icon.dragging {
  position: relative;
  z-index: 2;
  cursor: grabbing;
  background: var(--term-accent-bg);
  transition: none;
  opacity: 0.85;
}
.tidy {
  padding: 2px 8px;
  border: 1px solid var(--term-border);
  border-radius: 6px;
  background: none;
  font: inherit;
  cursor: pointer;
}
.tidy:hover,
.tidy:focus-visible {
  border-color: var(--term-accent);
  color: var(--term-accent);
}
.icon-label {
  max-width: 100%;
  padding: 0 4px;
  border-radius: 4px;
  overflow-wrap: break-word;
}
.icon.selected .icon-label {
  background: var(--term-accent);
  color: var(--term-window);
}

/* --- File viewer --- */
.viewer-layer {
  position: absolute;
  inset: 48px 24px 104px 156px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  pointer-events: none;
}
.viewer-layer > * {
  pointer-events: auto;
}

/* --- Dock --- */
.dock {
  position: absolute;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border: 1px solid var(--term-border);
  border-radius: 16px;
  background: color-mix(in srgb, var(--term-chrome) 80%, transparent);
  backdrop-filter: blur(10px);
  box-shadow: 0 12px 32px -16px rgba(0, 0, 0, 0.4);
}
.dock-item {
  position: relative;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: none;
  color: inherit;
  cursor: pointer;
  transition: transform 0.2s var(--ease-spring), background-color 0.15s;
}
.dock-item:hover,
.dock-item:focus-visible {
  transform: translateY(-4px);
  background: var(--term-accent-bg);
  outline: none;
}
.dock-item:focus-visible {
  box-shadow: 0 0 0 2px var(--term-accent);
}
.dock-item :deep(.file-icon) {
  width: 40px;
  height: 40px;
}
.running {
  position: absolute;
  bottom: 1px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--term-accent);
}
.dock-rule {
  align-self: stretch;
  width: 1px;
  margin: 6px 2px;
  background: var(--term-border);
}

/* --- Terminal window --- */
.window-layer {
  position: absolute;
  inset: 0;
  z-index: 1;
}

/* --- Motion --- */
.desk-enter-active,
.desk-leave-active {
  transition: opacity 0.3s ease;
}
.desk-enter-from,
.desk-leave-to {
  opacity: 0;
}

.viewer-enter-active,
.viewer-leave-active {
  transition: opacity 0.2s ease, transform 0.25s var(--ease-out);
}
.viewer-enter-from,
.viewer-leave-to {
  opacity: 0;
  transform: scale(0.97) translateY(8px);
}

.win-close-enter-active,
.win-close-leave-active {
  transition: opacity 0.25s ease, transform 0.3s var(--ease-out);
}
.win-close-enter-from,
.win-close-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

/* Minimizing shrinks the window down into the dock */
.win-minimize-enter-active,
.win-minimize-leave-active {
  transform-origin: 50% 100%;
  transition: opacity 0.35s ease, transform 0.4s var(--ease-smooth);
}
.win-minimize-enter-from,
.win-minimize-leave-to {
  opacity: 0;
  transform: translateY(6%) scale(0.08);
}

.crispy-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.crispy-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

/* --- Phone: files open as full-screen apps over the home screen --- */
.desk.phone .viewer-layer {
  inset: 0;
  z-index: 2;
  align-items: stretch;
}
.app-enter-active,
.app-leave-active {
  transition: opacity 0.25s ease, transform 0.3s var(--ease-out);
}
.app-enter-from,
.app-leave-to {
  opacity: 0;
  transform: scale(0.88);
}

/* --- Phone --- */
@media (max-width: 639px) {
  .desktop {
    font-size: 13px;
  }
  .icons-nav {
    flex: none;
    width: auto;
    padding-bottom: 16px;
  }
  .icons {
    grid-auto-flow: row;
    grid-template-rows: none;
    grid-template-columns: repeat(3, 104px);
    height: auto;
    width: 100%;
    justify-content: center;
  }
  .icon {
    width: 104px;
  }
  .wallpaper {
    justify-content: flex-end;
    padding-bottom: 24px;
  }
  .wallpaper-art {
    width: 80vw;
  }
  .viewer-layer {
    inset: 40px 8px 96px;
  }
  .dock-item {
    width: 52px;
    height: 52px;
  }
}
</style>

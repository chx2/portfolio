<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import FileIcon from '@/components/desktop/FileIcon.vue'
import BannerArt from '@/components/terminal/BannerArt.vue'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import { DESKTOP_CAPTION, DESKTOP_FILES, PHONE_HINT, type DesktopFile } from '@/data/desktop'
import { FULL_NAME_LINES } from '@/data/terminal'
import { useHomeReorder } from '@/composables/useHomeReorder'

/**
 * The desktop, on a phone: a status bar, a name widget, a grid of apps that
 * can be held and rearranged, and a dock with the terminal in it.
 */
const props = defineProps<{
  terminalState: 'open' | 'minimized' | 'closed'
  /** The app open over the home screen, if any */
  openName?: string
}>()
const emit = defineEmits<{
  open: [file: DesktopFile, from: HTMLElement]
  openTerminal: []
}>()

const byName = new Map(DESKTOP_FILES.map(f => [f.name, f]))
const appsNav = ref<HTMLElement | null>(null)

/**
 * The app whose grid slot is under a point. Slots are measured by layout, not
 * on screen: apps sliding out of the way are drawn mid-animation, and testing
 * against where they're drawn makes a dragged app bounce back and forth.
 */
function slotAt(x: number, y: number): string | null {
  const list = appsNav.value?.querySelector('ul')
  if (!list) return null
  const origin = list.getBoundingClientRect()
  for (const li of list.querySelectorAll<HTMLElement>('li[data-app]')) {
    const left = origin.left + li.offsetLeft
    const top = origin.top + li.offsetTop
    if (x >= left && x < left + li.offsetWidth && y >= top && y < top + li.offsetHeight) return li.dataset.app ?? null
  }
  return null
}

const reorder = useHomeReorder(
  DESKTOP_FILES.map(f => f.name),
  { hitTest: slotAt },
)
const { order, editing, dragging, ghost, customized } = reorder
const apps = computed(() => order.value.map(name => byName.get(name)!).filter(Boolean))
const ghostFile = computed(() => (dragging.value ? byName.get(dragging.value) : undefined))
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** Labels may wrap after a hyphen or before the extension, never mid-word */
function breakable(name: string): string {
  const ZWSP = String.fromCharCode(0x200b)
  return name.replace(/-/g, `-${ZWSP}`).replace(/\.(?=[^.]+$)/, `${ZWSP}.`)
}

function onAppClick(file: DesktopFile, e: MouseEvent) {
  if (reorder.consumeClick()) return
  emit('open', file, e.currentTarget as HTMLElement)
}

/** Tapping the wallpaper while arranging finishes arranging */
function onHomeClick(e: MouseEvent) {
  if (!editing.value) return
  if ((e.target as HTMLElement | null)?.closest('button, a')) return
  reorder.done()
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && editing.value) reorder.done()
}

// --- Status bar clock ---

const clockFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const clock = ref(clockFormat.format(new Date()))
let clockTimer: ReturnType<typeof setInterval> | undefined

const terminalButton = ref<HTMLButtonElement | null>(null)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  clockTimer = setInterval(() => (clock.value = clockFormat.format(new Date())), 15000)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  clearInterval(clockTimer)
})

defineExpose({
  reorder,
  focusTerminal: () => terminalButton.value?.focus({ preventScroll: true }),
})
</script>

<template>
  <div class="phone-home" :class="{ editing, still: reducedMotion }" @click="onHomeClick">
    <header class="status">
      <span class="t-strong time">{{ clock }}</span>
      <span class="status-right">
        <template v-if="editing">
          <button v-if="customized" type="button" class="pill-button t-muted" @click="reorder.reset()">Reset</button>
          <button type="button" class="pill-button done" @click="reorder.done()">Done</button>
        </template>
        <template v-else>
          <ThemeToggle />
          <span class="t-muted glyphs" aria-hidden="true">
            <svg viewBox="0 0 18 12"><path d="M1 11h2V8H1zM6 11h2V6H6zM11 11h2V3h-2zM16 11h1V1h-1z" /></svg>
            <svg viewBox="0 0 26 12"><rect x="0.75" y="0.75" width="22" height="10.5" rx="3" /><rect class="charge" x="2.5" y="2.5" width="15" height="7" rx="1.5" /><path d="M24.5 4v4" /></svg>
          </span>
        </template>
      </span>
    </header>

    <section class="widget" aria-label="Chris Hackett">
      <BannerArt :lines="FULL_NAME_LINES" label="Chris Hackett" class="widget-art" aria-hidden="true" />
      <p class="caption t-muted" role="status">
        {{ terminalState === 'minimized' ? DESKTOP_CAPTION.minimized : DESKTOP_CAPTION.closed }}
      </p>
    </section>

    <nav ref="appsNav" class="apps-nav" aria-label="Desktop files">
      <TransitionGroup tag="ul" name="reorder" class="apps">
        <li v-for="(file, i) in apps" :key="file.name" :data-app="file.name" :class="{ placeholder: dragging === file.name }">
          <button
            type="button"
            class="app"
            :class="{ selected: openName === file.name }"
            :style="{ '--jiggle-delay': `${(i % 4) * -70}ms` }"
            :aria-label="`Open ${file.name}`"
            @pointerdown="reorder.onPointerDown(file.name, $event)"
            @contextmenu.prevent
            @click="onAppClick(file, $event)"
          >
            <span class="tile"><FileIcon :kind="file.kind" /></span>
            <span class="label">{{ breakable(file.name) }}</span>
          </button>
        </li>
      </TransitionGroup>
    </nav>

    <p class="hint t-muted">{{ editing ? 'Drag apps to move them. Tap Done when finished.' : PHONE_HINT }}</p>

    <nav class="dock" aria-label="Dock">
      <button
        ref="terminalButton"
        type="button"
        class="dock-item"
        :aria-label="terminalState === 'minimized' ? 'Restore terminal' : 'Open terminal'"
        @click="emit('openTerminal')"
      >
        <span class="tile"><FileIcon kind="terminal" /></span>
        <span v-if="terminalState === 'minimized'" class="running" aria-hidden="true" />
      </button>
      <a class="dock-item" href="/?plain" aria-label="Reader view">
        <span class="tile"><FileIcon kind="text" /></span>
      </a>
    </nav>

    <div v-if="ghost && ghostFile" class="ghost" :style="{ transform: `translate(${ghost.x}px, ${ghost.y}px)` }" aria-hidden="true">
      <span class="app">
        <span class="tile"><FileIcon :kind="ghostFile.kind" /></span>
        <span class="label">{{ breakable(ghostFile.name) }}</span>
      </span>
    </div>
  </div>
</template>

<style scoped>
.phone-home {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  padding: env(safe-area-inset-top) 0 0;
  font-size: 13px;
}

/* --- Status bar --- */
.status {
  flex: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 44px;
  padding: 0 14px 0 24px;
}
.time {
  font-weight: 700;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.status-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.glyphs {
  display: flex;
  align-items: center;
  gap: 6px;
}
.glyphs svg {
  height: 11px;
  fill: currentColor;
  stroke: currentColor;
  stroke-width: 1.5;
}
.glyphs svg:first-child {
  width: 17px;
  stroke: none;
}
.glyphs svg:last-child {
  width: 24px;
  fill: none;
}
.glyphs .charge {
  fill: currentColor;
  stroke: none;
}
.pill-button {
  min-height: 32px;
  padding: 0 14px;
  border: 1px solid var(--term-border);
  border-radius: 16px;
  background: var(--term-raised);
  color: inherit;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.pill-button.done {
  border-color: var(--term-accent);
  background: var(--term-accent-bg);
  color: var(--term-accent);
}

/* --- Widget --- */
.widget {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin: 8px 16px 20px;
  padding: 22px 18px 16px;
  border: 1px solid var(--term-border);
  border-radius: 22px;
  background: color-mix(in srgb, var(--term-chrome) 80%, transparent);
  backdrop-filter: blur(8px);
}
.widget-art {
  width: 100%;
  color: var(--term-accent);
  opacity: 0.85;
}
.caption {
  margin: 0;
  font-size: 12px;
  text-align: center;
}

/* --- Apps --- */
.apps-nav {
  flex: none;
  padding: 0 12px;
}
.apps {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.apps li {
  display: flex;
  justify-content: center;
  min-width: 0;
}
.app {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  max-width: 84px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--term-text);
  font: inherit;
  cursor: pointer;
  /* Drags here arrange apps; a long press mustn't select text or open a menu */
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
.tile {
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  border: 1px solid var(--term-border);
  border-radius: 16px;
  background: var(--term-raised);
  box-shadow: 0 6px 16px -10px rgba(0, 0, 0, 0.5);
  transition: transform 0.15s var(--ease-out), border-color 0.15s;
}
.tile :deep(.file-icon) {
  width: 40px;
  height: 40px;
}
.app:active .tile {
  transform: scale(0.92);
}
.app:focus-visible {
  outline: none;
}
.app:focus-visible .tile,
.app.selected .tile {
  border-color: var(--term-accent);
  box-shadow: 0 0 0 2px var(--term-accent-bg);
}
.label {
  display: -webkit-box;
  max-width: 100%;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 11px;
  line-height: 1.3;
  text-align: center;
  overflow-wrap: break-word;
}

/* Arranging: everything jiggles, and the held app's slot is left empty */
.editing .app {
  animation: jiggle 0.28s ease-in-out var(--jiggle-delay) infinite alternate;
}
.editing.still .app {
  animation: none;
}
.placeholder .app {
  visibility: hidden;
}
.reorder-move {
  transition: transform 0.25s var(--ease-out);
}
.ghost {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 70;
  width: 84px;
  pointer-events: none;
}
.ghost .tile {
  transform: scale(1.12);
  border-color: var(--term-accent);
  box-shadow: 0 16px 30px -12px rgba(0, 0, 0, 0.6);
}
.ghost .label {
  opacity: 0.8;
}
@keyframes jiggle {
  from { transform: rotate(-2deg); }
  to { transform: rotate(2deg); }
}

.hint {
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  margin: 0;
  padding: 16px 24px 12px;
  font-size: 11px;
  text-align: center;
}

/* --- Dock --- */
.dock {
  flex: none;
  display: flex;
  justify-content: center;
  gap: 18px;
  margin: 0 12px max(12px, env(safe-area-inset-bottom));
  padding: 12px;
  border: 1px solid var(--term-border);
  border-radius: 28px;
  background: color-mix(in srgb, var(--term-chrome) 80%, transparent);
  backdrop-filter: blur(10px);
}
.dock-item {
  position: relative;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.dock-item:active .tile {
  transform: scale(0.92);
}
.dock-item:focus-visible {
  outline: none;
}
.dock-item:focus-visible .tile {
  border-color: var(--term-accent);
}
.running {
  position: absolute;
  bottom: -7px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--term-accent);
}
</style>

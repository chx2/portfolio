<script setup lang="ts">
/**
 * The pill at the bottom of a phone app. Swipe it up (or tap it) to go home;
 * while it's being dragged the app follows the finger via `lift`.
 */
const emit = defineEmits<{
  /** How far up the pill has been dragged, in px; 0 when let go */
  lift: [px: number]
  home: []
}>()

/** Swipe distance in px that counts as going home */
const HOME_AT = 72
/** Less travel than this is a tap */
const TAP_SLOP = 8

let start: number | null = null
let pointerId = -1
let travelled = 0

function onPointerDown(e: PointerEvent) {
  start = e.clientY
  pointerId = e.pointerId
  travelled = 0
  ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
}

function onPointerMove(e: PointerEvent) {
  if (start === null || e.pointerId !== pointerId) return
  travelled = Math.max(0, start - e.clientY)
  emit('lift', travelled)
}

function onPointerUp(e: PointerEvent) {
  if (start === null || e.pointerId !== pointerId) return
  start = null
  emit('lift', 0)
  if (travelled >= HOME_AT) emit('home')
}

/** Taps and keyboard presses; a swipe has already been handled on release */
function onClick() {
  if (travelled < TAP_SLOP) emit('home')
  travelled = 0
}
</script>

<template>
  <button
    type="button"
    class="home-indicator"
    aria-label="Go to home screen"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @click="onClick"
  >
    <span class="pill" aria-hidden="true" />
  </button>
</template>

<style scoped>
.home-indicator {
  flex: none;
  display: grid;
  place-items: center;
  width: 100%;
  height: calc(22px + env(safe-area-inset-bottom));
  padding: 0 0 env(safe-area-inset-bottom);
  border: 0;
  background: var(--term-chrome);
  cursor: grab;
  touch-action: none;
}
.pill {
  width: 134px;
  height: 5px;
  border-radius: 3px;
  background: var(--term-muted);
  opacity: 0.7;
  transition: opacity 0.15s, transform 0.15s;
}
.home-indicator:active .pill,
.home-indicator:focus-visible .pill {
  opacity: 1;
  transform: scaleX(1.08);
}
.home-indicator:focus-visible {
  outline: 2px solid var(--term-accent);
  outline-offset: -2px;
}
</style>

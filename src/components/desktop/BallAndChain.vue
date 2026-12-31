<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { chainConfig, createChain, shakeStrain, stepChain, type Vec } from '@/utils/chainPhysics'
import { ballLabel } from '@/data/crispy'

const props = defineProps<{
  /** Crispy's strike count: sets the ball's weight */
  strike: number
  /** Where the pointer was when the ball arrived */
  start: Vec
  /** A touch screen: the chain hangs from a fingertip and shaking the tablet strains it */
  touch?: boolean
}>()
const emit = defineEmits<{ broken: [] }>()

/** How long the snapped chain takes to fall away before it's removed */
const FALL_SECONDS = 1.2
const CHAINED_CLASS = 'crispy-chained'
/** Events a chained pointer can't fire where it really is */
const INTERCEPTED = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu'] as const

const canvas = ref<HTMLCanvasElement | null>(null)
const config = chainConfig(props.strike)
const state = createChain(props.start, config)
let pointer: Vec = { ...props.start }
let frame = 0
let last = 0
let released = false
let ctx: CanvasRenderingContext2D | null = null

function onPointerMove(e: PointerEvent) {
  pointer = { x: e.clientX, y: e.clientY }
}

/** Touches keep reporting while the page scrolls, after pointer events have given up */
function onTouch(e: TouchEvent) {
  const t = e.touches[0]
  if (t) pointer = { x: t.clientX, y: t.clientY }
}

// --- Shaking the tablet ---

type MotionPermission = { requestPermission?: () => Promise<'granted' | 'denied'> }
/** Strain from shaking since the last frame */
let shake = 0
let listeningForMotion = false
let askingForMotion = false

function onMotion(e: DeviceMotionEvent) {
  const a = e.acceleration
  let magnitude = a && a.x != null ? Math.hypot(a.x, a.y ?? 0, a.z ?? 0) : null
  if (magnitude == null) {
    const g = e.accelerationIncludingGravity
    if (!g || g.x == null) return
    magnitude = Math.abs(Math.hypot(g.x, g.y ?? 0, g.z ?? 0) - 9.81)
  }
  shake += shakeStrain(magnitude)
}

function listenForMotion() {
  if (listeningForMotion || typeof window.DeviceMotionEvent === 'undefined') return
  listeningForMotion = true
  window.addEventListener('devicemotion', onMotion)
}

/**
 * Some browsers share motion only after asking. Chrome answers straight away;
 * iOS only asks from inside a tap, so every tap while chained asks again until
 * it's allowed (once denied, iOS answers without asking).
 */
function askForMotion() {
  if (listeningForMotion || askingForMotion || released) return
  const request = (window.DeviceMotionEvent as unknown as MotionPermission | undefined)?.requestPermission
  if (typeof request !== 'function') {
    listenForMotion()
    return
  }
  askingForMotion = true
  request
    .call(window.DeviceMotionEvent)
    .then(answer => {
      if (answer === 'granted' && !released) listenForMotion()
    })
    .catch(() => {})
    .finally(() => (askingForMotion = false))
}

/**
 * While chained, a click lands where the dragged-behind cursor is drawn, not
 * where the real pointer is, so the drag is a real handicap.
 */
function intercept(e: Event) {
  if (!e.isTrusted || state.broken) return
  e.preventDefault()
  e.stopImmediatePropagation()
  // The capture listener swallows the press before the trackers see it: a tap moves the pointer too
  if (e.type === 'pointerdown') onPointerMove(e as PointerEvent)
  if (e.type !== 'click') return
  if (props.touch) askForMotion()
  const { x, y } = state.cursor
  const target = document.elementFromPoint(x, y)
  if (!target) return
  target.closest<HTMLElement>('input, textarea, select, button, a, [tabindex], [contenteditable="true"]')?.focus({ preventScroll: true })
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, view: window }))
}

/** Hands the real cursor back; the chain itself keeps falling for a moment */
function release() {
  if (released) return
  released = true
  document.documentElement.classList.remove(CHAINED_CLASS)
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('touchstart', onTouch)
  window.removeEventListener('touchmove', onTouch)
  window.removeEventListener('devicemotion', onMotion)
  for (const type of INTERCEPTED) window.removeEventListener(type, intercept, true)
}

function resize() {
  const el = canvas.value
  if (!el) return
  const dpr = window.devicePixelRatio || 1
  el.width = Math.round(window.innerWidth * dpr)
  el.height = Math.round(window.innerHeight * dpr)
  ctx = el.getContext('2d')
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function mix(a: number[], b: number[], t: number): string {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t))
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`
}

function drawCursor(c: CanvasRenderingContext2D, at: Vec) {
  c.save()
  c.translate(at.x, at.y)
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(0, 17)
  c.lineTo(4.5, 13)
  c.lineTo(7.5, 20)
  c.lineTo(10, 19)
  c.lineTo(7, 12)
  c.lineTo(12.5, 12)
  c.closePath()
  c.fillStyle = '#fff'
  c.strokeStyle = '#000'
  c.lineWidth = 1.2
  c.lineJoin = 'round'
  c.fill()
  c.stroke()
  c.restore()
}

/** No cursor on a touch screen: the chain hangs from a fingertip ring */
function drawFingertip(c: CanvasRenderingContext2D, at: Vec) {
  c.save()
  c.beginPath()
  c.arc(at.x, at.y, 14, 0, Math.PI * 2)
  c.fillStyle = 'rgba(255, 255, 255, 0.25)'
  c.fill()
  c.lineWidth = 2
  c.strokeStyle = 'rgba(0, 0, 0, 0.45)'
  c.stroke()
  c.beginPath()
  c.arc(at.x, at.y, 4, 0, Math.PI * 2)
  c.fillStyle = '#fff'
  c.fill()
  c.restore()
}

function draw() {
  const c = ctx
  if (!c) return
  c.clearRect(0, 0, window.innerWidth, window.innerHeight)
  c.globalAlpha = state.broken ? Math.max(0, 1 - state.sinceBroken / FALL_SECONDS) : 1

  // Links: alternating face-on and edge-on ovals, reddening as the strain builds
  const rope = state.rope
  const jitter = state.strain > 0.6 && !state.broken ? (state.strain - 0.6) * 4 : 0
  c.strokeStyle = mix([139, 148, 163], [239, 68, 68], state.strain)
  c.lineCap = 'round'
  for (let i = 0; i < rope.length - 1; i++) {
    const a = rope[i]
    const b = rope[i + 1]
    const angle = Math.atan2(b.y - a.y, b.x - a.x)
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    c.save()
    c.translate((a.x + b.x) / 2 + (Math.random() - 0.5) * jitter, (a.y + b.y) / 2 + (Math.random() - 0.5) * jitter)
    c.rotate(angle)
    c.lineWidth = 2.5
    c.beginPath()
    if (i % 2 === 0) c.ellipse(0, 0, len / 2 + 2, 4, 0, 0, Math.PI * 2)
    else {
      c.moveTo(-len / 2 - 2, 0)
      c.lineTo(len / 2 + 2, 0)
    }
    c.stroke()
    c.restore()
  }

  // The ball, with its weight stamped on
  const ball = rope[rope.length - 1]
  const r = config.ballRadius
  const gradient = c.createRadialGradient(ball.x - r * 0.35, ball.y - r * 0.4, r * 0.1, ball.x, ball.y, r)
  gradient.addColorStop(0, '#6b7280')
  gradient.addColorStop(0.45, '#2b2f36')
  gradient.addColorStop(1, '#0b0d12')
  c.fillStyle = gradient
  c.beginPath()
  c.arc(ball.x, ball.y, r, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = 'rgba(255, 255, 255, 0.75)'
  c.font = `700 ${Math.round(r * 0.55)}px 'JetBrains Mono', ui-monospace, monospace`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(ballLabel(props.strike), ball.x, ball.y + 1)

  c.globalAlpha = 1
  if (!state.broken) (props.touch ? drawFingertip : drawCursor)(c, state.cursor)
}

function loop(now: number) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
  last = now
  stepChain(state, pointer, dt, config, { width: window.innerWidth, height: window.innerHeight }, shake)
  shake = 0
  if (state.broken) release()
  draw()
  if (state.broken && state.sinceBroken >= FALL_SECONDS) {
    emit('broken')
    return
  }
  frame = requestAnimationFrame(loop)
}

onMounted(() => {
  document.documentElement.classList.add(CHAINED_CLASS)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  if (props.touch) {
    window.addEventListener('touchstart', onTouch, { passive: true })
    window.addEventListener('touchmove', onTouch, { passive: true })
    askForMotion()
  }
  for (const type of INTERCEPTED) window.addEventListener(type, intercept, true)
  window.addEventListener('resize', resize)
  resize()
  frame = requestAnimationFrame(loop)
})

onUnmounted(() => {
  cancelAnimationFrame(frame)
  release()
  window.removeEventListener('resize', resize)
})

defineExpose({ state })
</script>

<template>
  <canvas ref="canvas" class="ball-and-chain" aria-hidden="true" />
</template>

<style scoped>
.ball-and-chain {
  position: fixed;
  inset: 0;
  z-index: 60;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
}
</style>

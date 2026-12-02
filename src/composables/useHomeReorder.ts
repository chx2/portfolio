import { computed, onScopeDispose, ref } from 'vue'

export const ICON_ORDER_KEY = 'phone.iconOrder'
/** Holding an app this long starts arranging */
export const LONG_PRESS_MS = 450
/** Finger travel in px that turns a press into a swipe, cancelling the long press */
const PRESS_TOLERANCE = 10

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface Point {
  x: number
  y: number
}

/** Saved order, kept only for apps that still exist; new apps join at the end */
export function readOrder(names: string[], storage?: Storage): string[] {
  try {
    const saved: unknown = JSON.parse(storage?.getItem(ICON_ORDER_KEY) ?? '[]')
    const known = Array.isArray(saved) ? saved.filter((n): n is string => typeof n === 'string' && names.includes(n)) : []
    const kept = [...new Set(known)]
    return [...kept, ...names.filter(n => !kept.includes(n))]
  } catch {
    return [...names]
  }
}

/** Moves `name` into `target`'s slot, shifting the others along */
export function moveTo(order: string[], name: string, target: string): string[] {
  const from = order.indexOf(name)
  const to = order.indexOf(target)
  if (from < 0 || to < 0 || from === to) return order
  const next = [...order]
  next.splice(from, 1)
  next.splice(to, 0, name)
  return next
}

export interface HomeReorderOptions {
  storage?: Storage
  /** The app under a screen point; injectable because jsdom can't hit-test */
  hitTest?: (x: number, y: number) => string | null
  vibrate?: (ms: number) => void
}

function defaultHitTest(x: number, y: number): string | null {
  const el = document.elementFromPoint?.(x, y)
  return el?.closest<HTMLElement>('[data-app]')?.dataset.app ?? null
}

/**
 * A phone home screen's arranging mode. Long-press an app and every app starts
 * to jiggle; drag one over another to swap it into that slot. A ghost follows
 * the finger while the real slot moves through the grid. The order is saved.
 */
export function useHomeReorder(names: string[], options: HomeReorderOptions = {}) {
  const storage = options.storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
  const hitTest = options.hitTest ?? defaultHitTest
  const vibrate = options.vibrate ?? ((ms: number) => navigator.vibrate?.(ms))

  const order = ref(readOrder(names, storage))
  const editing = ref(false)
  const dragging = ref<string | null>(null)
  /** Where the ghost's top-left corner is, in viewport px */
  const ghost = ref<Point | null>(null)
  const customized = computed(() => order.value.some((name, i) => name !== names[i]))

  let press: { name: string; start: Point; grab: Point; timer?: ReturnType<typeof setTimeout> } | null = null
  /** The click that ends a long press or a drag mustn't open the app */
  let swallowClick = false

  function save() {
    try {
      if (customized.value) storage?.setItem(ICON_ORDER_KEY, JSON.stringify(order.value))
      else storage?.removeItem(ICON_ORDER_KEY)
    } catch {
      // Storage unavailable: the order just won't persist
    }
  }

  function startDrag(at: Point) {
    if (!press) return
    dragging.value = press.name
    ghost.value = { x: at.x - press.grab.x, y: at.y - press.grab.y }
  }

  function onMove(e: PointerEvent) {
    if (!press) return
    const at = { x: e.clientX, y: e.clientY }
    if (!dragging.value) {
      // Moving before the long press lands is a swipe, not a press
      if (Math.hypot(at.x - press.start.x, at.y - press.start.y) > PRESS_TOLERANCE) {
        if (editing.value) startDrag(at)
        else end()
      }
      return
    }
    ghost.value = { x: at.x - press.grab.x, y: at.y - press.grab.y }
    const target = hitTest(at.x, at.y)
    if (target && target !== dragging.value) order.value = moveTo(order.value, dragging.value, target)
  }

  function end() {
    if (press?.timer) clearTimeout(press.timer)
    if (dragging.value) {
      swallowClick = true
      save()
    }
    press = null
    dragging.value = null
    ghost.value = null
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
  }

  function onPointerDown(name: string, e: PointerEvent) {
    if (e.button !== 0) return
    end()
    swallowClick = false
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const start = { x: e.clientX, y: e.clientY }
    press = { name, start, grab: { x: e.clientX - rect.left, y: e.clientY - rect.top } }
    if (!editing.value) {
      press.timer = setTimeout(() => {
        if (!press) return
        editing.value = true
        swallowClick = true
        vibrate(10)
        startDrag(start)
      }, LONG_PRESS_MS)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  /** True when a click should be ignored: while arranging, or right after a long press */
  function consumeClick(): boolean {
    const swallow = swallowClick || editing.value
    swallowClick = false
    return swallow
  }

  function done() {
    end()
    swallowClick = false
    editing.value = false
  }

  /** Back to the original order */
  function reset() {
    order.value = [...names]
    save()
  }

  onScopeDispose(end)

  return { order, editing, dragging, ghost, customized, onPointerDown, consumeClick, done, reset }
}

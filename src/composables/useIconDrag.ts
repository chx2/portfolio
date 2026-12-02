import { computed, onScopeDispose, ref } from 'vue'

export const ICON_LAYOUT_KEY = 'desktop.icons'
/** Pointer travel in px before a press becomes a drag instead of a click */
const DRAG_THRESHOLD = 5

export interface Offset {
  x: number
  y: number
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>

function readLayout(storage?: Storage): Record<string, Offset> {
  try {
    const parsed = JSON.parse(storage?.getItem(ICON_LAYOUT_KEY) ?? '{}')
    const layout: Record<string, Offset> = {}
    for (const [name, value] of Object.entries(parsed ?? {})) {
      const { x, y } = (value ?? {}) as Partial<Offset>
      if (Number.isFinite(x) && Number.isFinite(y)) layout[name] = { x: x!, y: y! }
    }
    return layout
  } catch {
    return {}
  }
}

/**
 * Drag-to-arrange desktop icons. Each icon keeps its grid slot and is moved by
 * an offset from it, saved so the arrangement survives a reload. A press that
 * travels less than DRAG_THRESHOLD stays a click.
 */
export function useIconDrag(storage: Storage | undefined = typeof localStorage === 'undefined' ? undefined : localStorage) {
  const offsets = ref<Record<string, Offset>>(readLayout(storage))
  const dragging = ref<string | null>(null)
  const arranged = computed(() => Object.keys(offsets.value).length > 0)

  let active: { name: string; el: HTMLElement; startX: number; startY: number; base: Offset; moved: boolean } | null = null
  /** Set after a drag so the click that follows the release doesn't open the file */
  let swallowClick = false

  function save() {
    try {
      if (arranged.value) storage?.setItem(ICON_LAYOUT_KEY, JSON.stringify(offsets.value))
      else storage?.removeItem(ICON_LAYOUT_KEY)
    } catch {
      // Storage unavailable: the arrangement just won't persist
    }
  }

  function onMove(e: PointerEvent) {
    if (!active) return
    const dx = e.clientX - active.startX
    const dy = e.clientY - active.startY
    if (!active.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    active.moved = true
    dragging.value = active.name

    // Keep the icon on screen: clamp against where it would land
    const rect = active.el.getBoundingClientRect()
    const current = offsets.value[active.name] ?? { x: 0, y: 0 }
    const slotLeft = rect.left - current.x
    const slotTop = rect.top - current.y
    const x = Math.min(window.innerWidth - rect.width - slotLeft, Math.max(-slotLeft, active.base.x + dx))
    const y = Math.min(window.innerHeight - rect.height - slotTop, Math.max(32 - slotTop, active.base.y + dy))
    offsets.value = { ...offsets.value, [active.name]: { x: Math.round(x), y: Math.round(y) } }
  }

  function onUp() {
    if (active?.moved) {
      swallowClick = true
      save()
    }
    active = null
    dragging.value = null
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
  }

  function onPointerDown(name: string, e: PointerEvent) {
    if (e.button !== 0) return
    swallowClick = false
    active = {
      name,
      el: e.currentTarget as HTMLElement,
      startX: e.clientX,
      startY: e.clientY,
      base: { ...(offsets.value[name] ?? { x: 0, y: 0 }) },
      moved: false,
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  /** True once for the click that ends a drag */
  function consumeDragClick(): boolean {
    const was = swallowClick
    swallowClick = false
    return was
  }

  function styleFor(name: string) {
    const offset = offsets.value[name]
    return offset ? { transform: `translate(${offset.x}px, ${offset.y}px)` } : undefined
  }

  /** Put every icon back in its grid slot */
  function tidy() {
    offsets.value = {}
    save()
  }

  onScopeDispose(onUp)

  return { offsets, dragging, arranged, onPointerDown, consumeDragClick, styleFor, tidy }
}

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { effectScope } from 'vue'
import { ICON_ORDER_KEY, LONG_PRESS_MS, moveTo, readOrder, useHomeReorder } from '@/composables/useHomeReorder'

const NAMES = ['a', 'b', 'c', 'd']

function memoryStorage(initial: Record<string, string> = {}) {
  const data: Record<string, string> = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => void (data[key] = value),
    removeItem: (key: string) => void delete data[key],
  }
}

/** Apps sit in a row, 100px apart */
const hitTest = (x: number) => NAMES[Math.floor(x / 100)] ?? null

function setup(storage = memoryStorage()) {
  const vibrate = vi.fn()
  const scope = effectScope()
  const home = scope.run(() => useHomeReorder(NAMES, { storage, hitTest, vibrate }))!
  return { home, storage, vibrate, scope }
}

function down(home: ReturnType<typeof useHomeReorder>, name: string, x: number) {
  const el = document.createElement('button')
  el.getBoundingClientRect = () => ({ left: Math.floor(x / 100) * 100, top: 0, width: 80, height: 90 }) as DOMRect
  const event = new PointerEvent('pointerdown', { clientX: x, clientY: 40, button: 0 })
  Object.defineProperty(event, 'currentTarget', { value: el })
  home.onPointerDown(name, event)
}
const move = (x: number, y = 40) => window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y }))
const up = () => window.dispatchEvent(new PointerEvent('pointerup'))

describe('readOrder and moveTo', () => {
  it('keeps a saved order, dropping apps that are gone and adding new ones at the end', () => {
    const storage = memoryStorage({ [ICON_ORDER_KEY]: JSON.stringify(['c', 'gone', 'a', 'c']) })
    expect(readOrder(NAMES, storage)).toEqual(['c', 'a', 'b', 'd'])
  })

  it('falls back to the default order on junk', () => {
    expect(readOrder(NAMES, memoryStorage({ [ICON_ORDER_KEY]: '{nope' }))).toEqual(NAMES)
    expect(readOrder(NAMES, memoryStorage({ [ICON_ORDER_KEY]: '"a"' }))).toEqual(NAMES)
  })

  it('moves an app into another slot, shifting the rest', () => {
    expect(moveTo(NAMES, 'a', 'c')).toEqual(['b', 'c', 'a', 'd'])
    expect(moveTo(NAMES, 'd', 'b')).toEqual(['a', 'd', 'b', 'c'])
    expect(moveTo(NAMES, 'a', 'a')).toBe(NAMES)
  })
})

describe('useHomeReorder', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('a quick tap opens the app', () => {
    const { home } = setup()
    down(home, 'a', 40)
    up()
    expect(home.editing.value).toBe(false)
    expect(home.consumeClick()).toBe(false)
  })

  it('holding an app starts arranging, and the click that follows is swallowed', () => {
    const { home, vibrate } = setup()
    down(home, 'a', 40)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(home.editing.value).toBe(true)
    expect(home.dragging.value).toBe('a')
    expect(vibrate).toHaveBeenCalled()
    up()
    expect(home.consumeClick()).toBe(true)
  })

  it('a swipe before the long press lands is not a press', () => {
    const { home } = setup()
    down(home, 'a', 40)
    move(40, 120)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    expect(home.editing.value).toBe(false)
  })

  it('dragging over another app takes its slot, and the order is saved', () => {
    const { home, storage } = setup()
    down(home, 'a', 40)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    move(140)
    move(250)
    expect(home.order.value).toEqual(['b', 'c', 'a', 'd'])
    expect(home.ghost.value).toEqual({ x: 210, y: 0 })
    up()
    expect(home.dragging.value).toBeNull()
    expect(JSON.parse(storage.data[ICON_ORDER_KEY])).toEqual(['b', 'c', 'a', 'd'])
  })

  it('while arranging, apps drag straight away and taps open nothing', () => {
    const { home } = setup()
    down(home, 'a', 40)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    up()
    home.consumeClick()

    down(home, 'd', 340)
    move(320)
    move(40)
    expect(home.order.value[0]).toBe('d')
    up()
    expect(home.consumeClick()).toBe(true)
  })

  it('done stops arranging; reset restores and forgets the order', () => {
    const { home, storage } = setup()
    down(home, 'a', 40)
    vi.advanceTimersByTime(LONG_PRESS_MS)
    move(350)
    up()
    expect(home.customized.value).toBe(true)

    home.done()
    expect(home.editing.value).toBe(false)
    expect(home.consumeClick()).toBe(false)

    home.reset()
    expect(home.order.value).toEqual(NAMES)
    expect(storage.data[ICON_ORDER_KEY]).toBeUndefined()
  })
})

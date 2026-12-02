import { describe, it, expect, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useAppHistory } from '@/composables/useAppHistory'

/** A window whose history is a plain stack, with popstate fired on back() */
function fakeWindow() {
  const target = new EventTarget()
  const stack: unknown[] = [null]
  const win = {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    history: {
      get state() {
        return stack[stack.length - 1]
      },
      pushState: vi.fn((state: unknown) => void stack.push(state)),
      back: vi.fn(() => {
        stack.pop()
        target.dispatchEvent(new Event('popstate'))
      }),
    },
    stack,
    /** The browser's back gesture */
    gesture() {
      win.history.back()
    },
  }
  return win
}

function setup() {
  const win = fakeWindow()
  const open = ref(false)
  const onBack = vi.fn(() => (open.value = false))
  const scope = effectScope()
  scope.run(() => useAppHistory(open, onBack, win as unknown as Window))
  return { win, open, onBack, scope }
}

describe('useAppHistory', () => {
  it('pushes an entry when an app opens, and the back gesture closes it', async () => {
    const { win, open, onBack } = setup()
    open.value = true
    await nextTick()
    expect(win.stack).toHaveLength(2)

    win.gesture()
    expect(onBack).toHaveBeenCalledOnce()
    await nextTick()
    expect(win.stack).toHaveLength(1)
  })

  it('pops its own entry when the app is closed some other way', async () => {
    const { win, open, onBack } = setup()
    open.value = true
    await nextTick()
    open.value = false
    await nextTick()
    expect(win.history.back).toHaveBeenCalledOnce()
    expect(win.stack).toHaveLength(1)
    // Its own pop isn't mistaken for the back gesture
    expect(onBack).not.toHaveBeenCalled()
  })

  it('leaves history alone for an app that was already open', async () => {
    const win = fakeWindow()
    const open = ref(true)
    const onBack = vi.fn()
    effectScope().run(() => useAppHistory(open, onBack, win as unknown as Window))
    open.value = false
    await nextTick()
    expect(win.history.pushState).not.toHaveBeenCalled()
    expect(win.history.back).not.toHaveBeenCalled()
    win.gesture()
    expect(onBack).not.toHaveBeenCalled()
  })

  it('stops listening when disposed', async () => {
    const { win, open, onBack, scope } = setup()
    open.value = true
    await nextTick()
    scope.stop()
    win.gesture()
    expect(onBack).not.toHaveBeenCalled()
  })
})

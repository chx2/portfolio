import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import PortfolioDesktop from '@/components/PortfolioDesktop.vue'
import { DESKTOP_FILES } from '@/data/desktop'
import { PHONE_QUERY } from '@/composables/usePhoneLayout'

vi.mock('@/components/ui/ThemeToggle.vue', () => ({
  default: { template: '<div />' },
}))

/** A phone-sized screen: only the phone breakpoint matches */
function stubPhone() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === PHONE_QUERY,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

async function advance(ms: number) {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}

/** test-utils can't set clientY on its fallback events; real PointerEvents can */
async function swipe(el: Element, type: string, clientY: number) {
  el.dispatchEvent(new PointerEvent(type, { clientY, pointerId: 1, bubbles: true }))
  await flushPromises()
}

function mountPhone() {
  return mount(PortfolioDesktop, { props: { bootQuery: 'Who is chris hackett?' }, attachTo: document.body })
}

async function goHome(wrapper: ReturnType<typeof mountPhone>) {
  await advance(30000)
  await wrapper.get('button[aria-label="Minimize terminal"]').trigger('click')
}

describe('PortfolioDesktop on a phone', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    stubPhone()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
    localStorage.clear()
  })

  it('opens the terminal as a full-screen app with Home and Quit instead of traffic lights', async () => {
    const wrapper = mountPhone()
    expect(wrapper.find('.terminal-page.phone').exists()).toBe(true)
    expect(wrapper.find('.lights').exists()).toBe(false)
    expect(wrapper.get('button[aria-label="Minimize terminal"]').text()).toContain('Home')
    expect(wrapper.get('button[aria-label="Close terminal"]').text()).toBe('Quit')
    expect(wrapper.find('.home-indicator').exists()).toBe(true)
    wrapper.unmount()
  })

  it('while typing, the quick keys and status bar step aside for the keyboard', async () => {
    const wrapper = mountPhone()
    await advance(30000)
    const input = wrapper.get('#terminal-input')
    await input.trigger('focus')
    expect(wrapper.get('.terminal-page').classes()).toContain('typing')
    await input.trigger('blur')
    expect(wrapper.get('.terminal-page').classes()).not.toContain('typing')
    wrapper.unmount()
  })

  it('going home shows a home screen with every file as an app and the terminal in the dock', async () => {
    const wrapper = mountPhone()
    await goHome(wrapper)
    expect(wrapper.find('.phone-home').exists()).toBe(true)
    expect(wrapper.find('.menubar').exists()).toBe(false)
    for (const file of DESKTOP_FILES) expect(wrapper.find(`button[aria-label="Open ${file.name}"]`).exists()).toBe(true)
    expect(wrapper.get('.phone-home button[aria-label="Restore terminal"]').find('.running').exists()).toBe(true)
    wrapper.unmount()
  })

  it('opens a file as an app, and the back gesture returns home', async () => {
    const wrapper = mountPhone()
    await goHome(wrapper)
    const push = vi.spyOn(history, 'pushState')

    await wrapper.get('button[aria-label="Open README.md"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.viewer.phone').exists()).toBe(true)
    expect(wrapper.get('button[aria-label="Close README.md"]').text()).toContain('Home')
    expect(push).toHaveBeenCalledOnce()

    window.dispatchEvent(new PopStateEvent('popstate'))
    await flushPromises()
    expect(wrapper.find('.viewer').exists()).toBe(false)
    wrapper.unmount()
  })

  it('swiping the home bar up far enough closes the app', async () => {
    const wrapper = mountPhone()
    await goHome(wrapper)
    await wrapper.get('button[aria-label="Open say-hello.mp4"]').trigger('click')
    await flushPromises()

    const bar = wrapper.get('.viewer .home-indicator')
    await swipe(bar.element, 'pointerdown', 800)
    await swipe(bar.element, 'pointermove', 760)
    // Following the finger: the app shrinks as it rises
    expect((wrapper.get('.viewer').element as HTMLElement).style.transform).toContain('scale(')
    await swipe(bar.element, 'pointermove', 680)
    await swipe(bar.element, 'pointerup', 680)
    await flushPromises()
    expect(wrapper.find('.viewer').exists()).toBe(false)
    wrapper.unmount()
  })

  it('a short swipe snaps the app back', async () => {
    const wrapper = mountPhone()
    await goHome(wrapper)
    await wrapper.get('button[aria-label="Open resume.pdf"]').trigger('click')
    await flushPromises()

    const bar = wrapper.get('.viewer .home-indicator')
    await swipe(bar.element, 'pointerdown', 800)
    await swipe(bar.element, 'pointermove', 780)
    await swipe(bar.element, 'pointerup', 780)
    await bar.trigger('click')
    expect(wrapper.find('.viewer').exists()).toBe(true)
    expect((wrapper.get('.viewer').element as HTMLElement).style.transform).toBe('')
    wrapper.unmount()
  })

  it('opens the terminal from the dock', async () => {
    const wrapper = mountPhone()
    await goHome(wrapper)
    await wrapper.get('.phone-home button[aria-label="Restore terminal"]').trigger('click')
    expect((wrapper.vm as unknown as { windowState: string }).windowState).toBe('open')
    wrapper.unmount()
  })
})

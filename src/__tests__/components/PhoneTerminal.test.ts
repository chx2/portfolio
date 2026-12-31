import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import PortfolioDesktop from '@/components/PortfolioDesktop.vue'
import { PHONE_QUERY } from '@/composables/usePhoneLayout'

vi.mock('@/components/ui/ThemeToggle.vue', () => ({
  default: { template: '<div />' },
}))

const { downloadResume } = vi.hoisted(() => ({ downloadResume: vi.fn(() => Promise.resolve()) }))
vi.mock('@/utils/resumePdf', () => ({ downloadResume }))

/** Only the phone breakpoint matches; returns a function that changes whether it does */
function stubPhone(isPhone = true) {
  const listeners = new Set<(e: { matches: boolean }) => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === PHONE_QUERY && isPhone,
    media: query,
    addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => query === PHONE_QUERY && listeners.add(fn),
    removeEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.delete(fn),
  }))
  return (matches: boolean) => {
    isPhone = matches
    listeners.forEach(fn => fn({ matches }))
  }
}

async function advance(ms: number) {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}

function mountPhone() {
  return mount(PortfolioDesktop, { props: { bootQuery: 'Who is chris hackett?' }, attachTo: document.body })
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

  it('fills the screen with a terminal that has no way to close or minimize', () => {
    const wrapper = mountPhone()
    expect(wrapper.find('.terminal-page.phone').exists()).toBe(true)
    expect(wrapper.find('.lights').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Minimize terminal"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Close terminal"]').exists()).toBe(false)
    expect(wrapper.find('.desk').exists()).toBe(false)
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

  it('/contact lists the details without offering a file on the desktop', async () => {
    const wrapper = mountPhone()
    await advance(30000)
    await wrapper.get('#terminal-input').setValue('/contact')
    await wrapper.get('form').trigger('submit')
    await advance(30000)
    expect(wrapper.get('[role="log"]').text()).toContain('github.com/chx2')
    expect(wrapper.find('.media-link').exists()).toBe(false)
    wrapper.unmount()
  })

  it('/resume downloads the PDF, and offers a retry if that fails', async () => {
    const wrapper = mountPhone()
    await advance(30000)
    await wrapper.findAll('button.key').find(b => b.text() === '/resume')!.trigger('click')
    await advance(10000)
    expect(wrapper.find('.media-link').exists()).toBe(false)

    downloadResume.mockRejectedValueOnce(new Error('offline'))
    await wrapper.get('button.download').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Try again')

    await wrapper.get('button.download').trigger('click')
    await flushPromises()
    expect(downloadResume).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it.each(['Close', 'Minimize'])('brings the terminal back if the window shrinks to phone size after %s', async control => {
    const resize = stubPhone(false)
    const wrapper = mountPhone()
    await advance(30000)
    await wrapper.get(`button[aria-label="${control} terminal"]`).trigger('click')
    await wrapper.get('button[aria-label="Open README.md"]').trigger('click')

    resize(true)
    await advance(1000)
    expect((wrapper.vm as unknown as { windowState: string }).windowState).toBe('open')
    expect(wrapper.find('.terminal-page.phone').exists()).toBe(true)
    expect(wrapper.find('.desk').exists()).toBe(false)

    // Growing back doesn't resurrect the file that was open
    resize(false)
    await advance(1000)
    expect(wrapper.find('.lights').exists()).toBe(true)
    expect(wrapper.find('.viewer').exists()).toBe(false)
    wrapper.unmount()
  })
})

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import CrispyAssistant from '@/components/desktop/CrispyAssistant.vue'
import FileWindow from '@/components/desktop/FileWindow.vue'
import { BROKEN_LINES, HOP_SECONDS, LOCK_AT } from '@/data/crispy'
import { DESKTOP_FILES } from '@/data/desktop'

const skillsFile = DESKTOP_FILES.find(f => f.name === 'package-skills.json')!

function mountCrispy(props: Record<string, unknown>) {
  return mount(CrispyAssistant, { props: { anger: 1, message: 'Hello', erratic: true, ...props }, attachTo: document.body })
}

describe('Crispy getting erratic', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('has more to say when the chain breaks', () => {
    expect(BROKEN_LINES).toEqual(expect.arrayContaining(['That was a Christmas present.', 'That was a rental.']))
  })

  it('grows with his anger', () => {
    const calm = mountCrispy({ anger: 1 })
    const furious = mountCrispy({ anger: LOCK_AT })
    const scaleOf = (w: ReturnType<typeof mountCrispy>) => Number((w.element as HTMLElement).style.getPropertyValue('--crispy-scale'))
    expect(scaleOf(furious)).toBeGreaterThan(scaleOf(calm))
    expect(furious.classes()).toContain(`anger-${LOCK_AT}`)
    calm.unmount()
    furious.unmount()
  })

  it('stays put while calm, and hops around once angry', async () => {
    const calm = mountCrispy({ anger: 2 })
    await vi.advanceTimersByTimeAsync(10_000)
    expect((calm.element as HTMLElement).style.transform).toBe('translate(0px, 0px)')
    calm.unmount()

    const angry = mountCrispy({ anger: 4 })
    await vi.advanceTimersByTimeAsync(HOP_SECONDS[4] * 1000 + 50)
    expect((angry.element as HTMLElement).style.transform).not.toBe('translate(0px, 0px)')
    angry.unmount()
  })

  it('holds still while pointed at, so the reply can be clicked', async () => {
    const wrapper = mountCrispy({ anger: 5 })
    await wrapper.trigger('pointerenter')
    await vi.advanceTimersByTimeAsync(HOP_SECONDS[5] * 3000)
    expect((wrapper.element as HTMLElement).style.transform).toBe('translate(0px, 0px)')
    wrapper.unmount()
  })

  it('keeps still and normal-sized for reduced motion', async () => {
    const wrapper = mountCrispy({ anger: 5, erratic: false })
    await vi.advanceTimersByTimeAsync(HOP_SECONDS[5] * 3000)
    expect((wrapper.element as HTMLElement).style.transform).toBe('translate(0px, 0px)')
    expect((wrapper.element as HTMLElement).style.getPropertyValue('--crispy-scale')).toBe('1')
    expect(wrapper.classes()).not.toContain('erratic')
    wrapper.unmount()
  })
})

describe('Crispy and file windows', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('leaves the window itself alone: no shoves, tilts or glitches', async () => {
    const wrapper = mount(FileWindow, { props: { file: skillsFile, editLocked: true }, attachTo: document.body })
    const typed = new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: 'x' })
    wrapper.get('.content').element.dispatchEvent(typed)
    await flushPromises()
    expect(wrapper.emitted('refused')).toHaveLength(1)
    expect(wrapper.classes().some(c => c.startsWith('mess-') || c === 'jolting')).toBe(false)
    expect((wrapper.element as HTMLElement).getAttribute('style') ?? '').not.toContain('--tilt')
    wrapper.unmount()
  })

  it('lets Crispy know when the caret goes into an editable file', async () => {
    const wrapper = mount(FileWindow, { props: { file: skillsFile }, attachTo: document.body })
    await wrapper.get('.content').trigger('focusin')
    expect(wrapper.emitted('eyeing')).toHaveLength(1)
    wrapper.unmount()

    const resume = DESKTOP_FILES.find(f => f.name === 'resume.pdf')!
    const other = mount(FileWindow, { props: { file: resume }, attachTo: document.body })
    await other.get('.content').trigger('focusin')
    expect(other.emitted('eyeing')).toBeUndefined()
    other.unmount()
  })

  it('takes the caret out of the file after a strike, so typing stops', async () => {
    const wrapper = mount(FileWindow, { props: { file: skillsFile }, attachTo: document.body })
    const content = wrapper.get('.content').element as HTMLElement
    content.focus()
    await wrapper.get('.content').trigger('input')
    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()

    expect(wrapper.emitted('tamper')).toHaveLength(1)
    const active = document.activeElement
    expect(active?.closest('.content')).toBeNull()
    // Focus lands on the window, so keyboard users aren't dropped on the page
    expect(active).toBe(wrapper.element)
    wrapper.unmount()
  })

  it('cannot be edited while a ball is chained to the cursor', async () => {
    const wrapper = mount(FileWindow, { props: { file: skillsFile, chained: true }, attachTo: document.body })
    expect(wrapper.get('.content').attributes('contenteditable')).toBeUndefined()
    expect(wrapper.find('.badge.chained').exists()).toBe(true)

    // Breaking the chain hands editing back
    await wrapper.setProps({ chained: false })
    expect(wrapper.get('.content').attributes('contenteditable')).toBe('true')
    expect(wrapper.find('.badge.chained').exists()).toBe(false)
    wrapper.unmount()
  })
})

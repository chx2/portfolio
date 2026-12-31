import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import PortfolioDesktop from '@/components/PortfolioDesktop.vue'
import { DESKTOP_FILES } from '@/data/desktop'
import { allProjects } from '@/data/allProjects'
import { experience } from '@/data/experience'
import { skills } from '@/data/skills'
import { contactLines } from '@/data/terminal'
import { AGENTS_MD, REEL_SCENE_SECONDS } from '@/data/desktop'
import { CRISPY_STORAGE_KEY, LOCK_AT, REFUSAL_LINES, RESET_DURATION, RESET_LINE, STRIKE_LINES, TAMPER_DELAY } from '@/data/crispy'

vi.mock('@/components/ui/ThemeToggle.vue', () => ({
  default: { template: '<div />' },
}))

const { downloadResume } = vi.hoisted(() => ({ downloadResume: vi.fn(() => Promise.resolve()) }))
vi.mock('@/utils/resumePdf', () => ({ downloadResume }))

async function advance(ms: number) {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}

function mountDesktop() {
  return mount(PortfolioDesktop, { props: { bootQuery: 'Who is chris hackett?' }, attachTo: document.body })
}

const deskDisplay = (wrapper: ReturnType<typeof mountDesktop>) => (wrapper.get('.desk').element as HTMLElement).style.display

describe('PortfolioDesktop', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
    localStorage.clear()
  })

  it('starts with the terminal open and the desktop hidden', () => {
    const wrapper = mountDesktop()
    expect(wrapper.get('.terminal-page').isVisible()).toBe(true)
    expect(deskDisplay(wrapper)).toBe('none')
    wrapper.unmount()
  })

  it('closes the terminal to the desktop and relaunches it from the dock', async () => {
    const wrapper = mountDesktop()
    await advance(30000)
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')

    expect(wrapper.find('.terminal-page').exists()).toBe(false)
    expect(deskDisplay(wrapper)).toBe('')
    for (const file of DESKTOP_FILES) expect(wrapper.find(`button[aria-label="Open ${file.name}"]`).exists()).toBe(true)

    await wrapper.get('button[aria-label="Open terminal"]').trigger('click')
    expect(wrapper.find('.terminal-page').exists()).toBe(true)
    // A relaunch is a fresh session that boots again
    expect(wrapper.get('[role="log"]').text()).not.toContain('Who is chris hackett?')
    await advance(30000)
    expect(wrapper.get('[role="log"]').text()).toContain('Who is chris hackett?')
    wrapper.unmount()
  })

  it('keeps the session while minimized and restores it from the dock', async () => {
    const wrapper = mountDesktop()
    await advance(30000)
    const before = wrapper.get('[role="log"]').text()

    await wrapper.get('button[aria-label="Minimize terminal"]').trigger('click')
    expect(wrapper.get('.terminal-page').isVisible()).toBe(false)

    await wrapper.get('button[aria-label="Restore terminal"]').trigger('click')
    expect(wrapper.get('.terminal-page').isVisible()).toBe(true)
    expect(wrapper.get('[role="log"]').text()).toBe(before)
    wrapper.unmount()
  })

  it('toggles maximize, and closing resets it', async () => {
    const wrapper = mountDesktop()
    await wrapper.get('button[aria-label="Maximize terminal"]').trigger('click')
    expect(wrapper.get('.terminal-page').classes()).toContain('maximized')
    await wrapper.get('button[aria-label="Restore terminal size"]').trigger('click')
    expect(wrapper.get('.terminal-page').classes()).not.toContain('maximized')

    await wrapper.get('button[aria-label="Maximize terminal"]').trigger('click')
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')
    await wrapper.get('button[aria-label="Open terminal"]').trigger('click')
    expect(wrapper.get('.terminal-page').classes()).not.toContain('maximized')
    wrapper.unmount()
  })

  it('opens a desktop file in its own window and closes it with Escape', async () => {
    const wrapper = mountDesktop()
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')

    await wrapper.get('button[aria-label="Open projects.docx"]').trigger('click')
    const dialog = wrapper.get('[role="dialog"]')
    expect(dialog.text()).toContain('~/projects.docx')
    for (const project of allProjects) expect(dialog.text()).toContain(project.title)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('opens a file in the terminal by running its command', async () => {
    const wrapper = mountDesktop()
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')
    await wrapper.get('button[aria-label="Open career.log"]').trigger('click')
    await wrapper.get('[role="dialog"] button.run-in').trigger('click')

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    await advance(10000)
    const log = wrapper.get('[role="log"]').text()
    expect(log).toContain('/experience')
    for (const job of experience) expect(log).toContain(job.company)
    wrapper.unmount()
  })

  it('links /contact to say-hello.mp4, which plays on the desktop', async () => {
    const wrapper = mountDesktop()
    const terminal = wrapper.findComponent({ name: 'TerminalPortfolio' })
    await terminal.get('input#terminal-input').setValue('/contact')
    await terminal.get('form').trigger('submit')
    await advance(10000)

    await wrapper.get('.media-link button').trigger('click')
    expect(wrapper.get('.terminal-page').isVisible()).toBe(false)
    expect(wrapper.get('[role="dialog"]').text()).toContain('~/say-hello.mp4')
    expect(wrapper.find('[aria-label="say-hello.mp4 player"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('keeps only the terminal and reader view in the dock', async () => {
    const wrapper = mountDesktop()
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')
    const dock = wrapper.get('nav[aria-label="Dock"]')
    expect(dock.findAll('button, a')).toHaveLength(2)
    expect(dock.find('a[href*="github.com"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('cycles say-hello.mp4 through every contact method and jumps by chapter', async () => {
    const wrapper = mountDesktop()
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')
    await wrapper.get('button[aria-label="Open say-hello.mp4"]').trigger('click')
    const player = () => wrapper.get('[aria-label="say-hello.mp4 player"]')

    for (const line of contactLines) {
      expect(player().find(`a[href="${line.href}"]`).exists()).toBe(true)
      await advance(REEL_SCENE_SECONDS * 1000)
    }
    // Loops back to the start
    expect(player().find(`a[href="${contactLines[0].href}"]`).exists()).toBe(true)

    await player().get('button[aria-label="Pause"]').trigger('click')
    const last = contactLines[contactLines.length - 1]
    await player().get(`button[aria-label="Jump to ${last.label}"]`).trigger('click')
    await advance(REEL_SCENE_SECONDS * 3000)
    expect(player().find(`a[href="${last.href}"]`).exists()).toBe(true)
    wrapper.unmount()
  })

  it('shows a resume with experience and projects but no skills', async () => {
    const wrapper = mountDesktop()
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')
    await wrapper.get('button[aria-label="Open resume.pdf"]').trigger('click')
    const text = wrapper.get('[role="dialog"]').text()

    expect(text).toContain('Chris Hackett')
    for (const job of experience) expect(text).toContain(job.company)
    for (const project of allProjects) expect(text).toContain(project.title)
    expect(text).not.toMatch(/skills/i)
    expect(text).not.toContain(skills[0].items.join(', '))
    expect(wrapper.get('[role="dialog"] button.run-in').text()).toContain('/resume')
    // Projects show their full URLs, not "live" / "source" labels
    for (const project of allProjects) {
      if (project.liveUrl) expect(text).toContain(project.liveUrl)
      if (project.repoUrl) expect(text).toContain(project.repoUrl)
    }
    expect(text).not.toContain('100%')
    wrapper.unmount()
  })

  it('links /resume to resume.pdf on the desktop', async () => {
    const wrapper = mountDesktop()
    await advance(30000)
    await wrapper.get('#terminal-input').setValue('/resume')
    await wrapper.get('form').trigger('submit')
    await advance(10000)
    await wrapper.get('.media-link button').trigger('click')
    expect(wrapper.get('[role="dialog"]').text()).toContain('~/resume.pdf')
    wrapper.unmount()
  })

  it('downloads the resume as a PDF from the viewer toolbar', async () => {
    const wrapper = mountDesktop()
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')
    await wrapper.get('button[aria-label="Open resume.pdf"]').trigger('click')
    await wrapper.get('button.download').trigger('click')
    await flushPromises()
    expect(downloadResume).toHaveBeenCalledTimes(1)
    expect(wrapper.get('button.download').text()).toBe('Download PDF')
    wrapper.unmount()
  })

  it('opens the AGENTS.md easter egg', async () => {
    const wrapper = mountDesktop()
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')
    await wrapper.get('button[aria-label="Open AGENTS.md"]').trigger('click')
    const text = wrapper.get('[role="dialog"]').text()
    for (const section of AGENTS_MD.sections) expect(text).toContain(section.heading)
    wrapper.unmount()
  })

  describe('Crispy', () => {
    async function tamper(wrapper: ReturnType<typeof mountDesktop>) {
      const content = wrapper.get('[role="dialog"] .content')
      content.element.textContent = 'all your skills are belong to me'
      await content.trigger('input')
      await advance(TAMPER_DELAY + 50)
    }

    async function openOnDesktop(name = 'package-skills.json') {
      const wrapper = mountDesktop()
      await wrapper.get('button[aria-label="Close terminal"]').trigger('click')
      await wrapper.get(`button[aria-label="Open ${name}"]`).trigger('click')
      return wrapper
    }

    it('lets text files be typed into directly, but not documents or media', async () => {
      const text = await openOnDesktop('package-skills.json')
      expect(text.get('[role="dialog"] .content').attributes('contenteditable')).toBe('true')
      text.unmount()

      for (const name of ['resume.pdf', 'projects.docx', 'say-hello.mp4', 'reset-crispy.exe']) {
        const other = await openOnDesktop(name)
        expect(other.get('[role="dialog"] .content').attributes('contenteditable'), name).toBeUndefined()
        other.unmount()
      }
    })

    it('reverts an edit, scolds the visitor and records a strike', async () => {
      const wrapper = await openOnDesktop()
      const original = wrapper.get('[role="dialog"] .content').text()
      await tamper(wrapper)

      expect(wrapper.get('[role="dialog"] .content').text()).toBe(original)
      expect(wrapper.get('[aria-label="Crispy, the file assistant"]').text()).toContain(STRIKE_LINES[0])
      expect(localStorage.getItem(CRISPY_STORAGE_KEY)).toBe('1')
      wrapper.unmount()
    })

    it(`locks editing after ${LOCK_AT} strikes, and remembers it next visit`, async () => {
      const wrapper = await openOnDesktop()
      for (let i = 0; i < LOCK_AT; i++) await tamper(wrapper)
      expect(wrapper.find('[role="dialog"] .badge.locked').exists()).toBe(true)

      // Keystrokes are now cancelled before they reach the file
      const typed = new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: 'x' })
      wrapper.get('[role="dialog"] .content').element.dispatchEvent(typed)
      await flushPromises()
      expect(typed.defaultPrevented).toBe(true)
      expect(localStorage.getItem(CRISPY_STORAGE_KEY)).toBe(String(LOCK_AT))
      const said = wrapper.get('[aria-label="Crispy, the file assistant"] .message').text()
      expect(REFUSAL_LINES).toContain(said)
      wrapper.unmount()

      const later = await openOnDesktop('README.md')
      expect(later.find('[role="dialog"] .badge.locked').exists()).toBe(true)
      later.unmount()
    })

    it('reset-crispy.exe wipes the record and unlocks editing', async () => {
      localStorage.setItem(CRISPY_STORAGE_KEY, String(LOCK_AT))
      const wrapper = await openOnDesktop('reset-crispy.exe')
      const dialog = () => wrapper.get('[role="dialog"]')
      expect(dialog().text()).toContain(`${LOCK_AT} / ${LOCK_AT}`)

      await dialog().get('button.run').trigger('click')
      expect(dialog().get('button.run').text()).toBe('Running…')
      await advance(RESET_DURATION + 100)

      expect(dialog().text()).toContain('Done.')
      expect(localStorage.getItem(CRISPY_STORAGE_KEY)).toBe('0')
      expect(wrapper.get('[aria-label="Crispy, the file assistant"]').text()).toContain(RESET_LINE)

      await wrapper.get('button[aria-label="Open package-skills.json"]').trigger('click')
      expect(wrapper.find('[role="dialog"] .badge.locked').exists()).toBe(false)
      const typed = new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: 'x' })
      wrapper.get('[role="dialog"] .content').element.dispatchEvent(typed)
      expect(typed.defaultPrevented).toBe(false)
      wrapper.unmount()
    })

    it('reset-crispy.exe has nothing to do with a clean record', async () => {
      const wrapper = await openOnDesktop('reset-crispy.exe')
      expect(wrapper.get('[role="dialog"] button.run').attributes('disabled')).toBeDefined()
      expect(wrapper.get('[role="dialog"]').text()).toContain('No strikes on record')
      wrapper.unmount()
    })

    it('shows the file as modified while the fuse burns', async () => {
      const wrapper = await openOnDesktop()
      await wrapper.get('[role="dialog"] .content').trigger('input')
      expect(wrapper.get('#viewer-title').text()).toContain('modified')
      expect(wrapper.find('[aria-label="Crispy, the file assistant"]').exists()).toBe(false)
      await advance(TAMPER_DELAY + 50)
      expect(wrapper.get('#viewer-title').text()).not.toContain('modified')
      wrapper.unmount()
    })

    it('does nothing to a visitor who only reads', async () => {
      const wrapper = await openOnDesktop()
      await wrapper.get('[role="dialog"] .content').trigger('click')
      await advance(TAMPER_DELAY * 3)
      expect(wrapper.find('[aria-label="Crispy, the file assistant"]').exists()).toBe(false)
      expect(localStorage.getItem(CRISPY_STORAGE_KEY)).toBeNull()
      wrapper.unmount()
    })
  })
})

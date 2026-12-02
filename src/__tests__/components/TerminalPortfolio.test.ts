import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import TerminalPortfolio from '@/components/TerminalPortfolio.vue'
import { allProjects } from '@/data/allProjects'
import { experience } from '@/data/experience'
import { skills } from '@/data/skills'
import { about } from '@/data/about'
import { contact } from '@/data/contact'
import { COMMANDS } from '@/data/terminal'

// ThemeToggle uses localStorage — stub it out
vi.mock('@/components/ui/ThemeToggle.vue', () => ({
  default: { template: '<div />' },
}))

async function advance(ms: number) {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}

function mountTerminal(props: Record<string, unknown> = {}) {
  return mount(TerminalPortfolio, { props: { bootQuery: 'Who is chris hackett?', ...props }, attachTo: document.body })
}

describe('TerminalPortfolio', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('boots and answers the first question with the about text', async () => {
    const wrapper = mountTerminal()
    await advance(30000)
    const log = wrapper.get('[role="log"]')
    expect(log.text()).toContain('npx chrish.me')
    expect(log.text()).toContain('Who is chris hackett?')
    expect(log.text()).toContain(about.slice(0, 40))
    wrapper.unmount()
  })

  it('runs a quick command and lists every project', async () => {
    const wrapper = mountTerminal({ autoBoot: false })
    const key = wrapper.findAll('button.key').find(b => b.text() === '/projects')!
    await key.trigger('click')
    await advance(10000)
    for (const project of allProjects) expect(wrapper.text()).toContain(project.title)
    wrapper.unmount()
  })

  it('runs typed commands for experience, skills and contact', async () => {
    const wrapper = mountTerminal({ autoBoot: false })
    const input = wrapper.get('input#terminal-input')

    for (const command of ['/experience', '/skills', '/contact']) {
      await input.setValue(command)
      await wrapper.get('form').trigger('submit')
      await advance(10000)
    }

    for (const job of experience) expect(wrapper.text()).toContain(job.company)
    for (const group of skills) expect(wrapper.text()).toContain(group.items[0])
    expect(wrapper.find(`a[href="mailto:${contact.email}"]`).exists()).toBe(true)
    wrapper.unmount()
  })

  it('opens the command menu when a slash is typed and runs the highlighted command', async () => {
    const wrapper = mountTerminal({ autoBoot: false })
    const input = wrapper.get('input#terminal-input')

    await input.setValue('/')
    expect(wrapper.findAll('[role="option"]')).toHaveLength(COMMANDS.length)
    expect(input.attributes('aria-expanded')).toBe('true')

    await input.setValue('/sk')
    const options = wrapper.findAll('[role="option"]')
    expect(options).toHaveLength(1)
    expect(options[0].text()).toContain('/skills')

    await input.trigger('keydown', { key: 'Enter' })
    await advance(10000)
    expect(wrapper.find('[role="option"]').exists()).toBe(false)
    expect(wrapper.text()).toContain(skills[0].items[0])
    wrapper.unmount()
  })

  it('turns the run key into a stop button that interrupts', async () => {
    const wrapper = mountTerminal({ autoBoot: false })
    const input = wrapper.get('input#terminal-input')
    await input.setValue('/projects')
    await wrapper.get('form').trigger('submit')
    await advance(500)

    const run = wrapper.get('button.run')
    expect(run.attributes('aria-label')).toBe('Stop')
    await wrapper.get('form').trigger('submit')
    await advance(100)

    expect(wrapper.text()).toContain('Stopped. What should I do instead?')
    expect(wrapper.get('button.run').attributes('aria-label')).toBe('Run')
    wrapper.unmount()
  })

  it('recalls earlier input with the up arrow', async () => {
    const wrapper = mountTerminal({ autoBoot: false })
    const input = wrapper.get('input#terminal-input')
    await input.setValue('/help')
    await wrapper.get('form').trigger('submit')
    await advance(2000)

    await input.trigger('keydown', { key: 'ArrowUp' })
    expect((input.element as HTMLInputElement).value).toBe('/help')
    wrapper.unmount()
  })

  it('keeps the reader view link', () => {
    const wrapper = mountTerminal({ autoBoot: false })
    expect(wrapper.get('a[aria-label="View plain HTML version"]').attributes('href')).toBe('/?plain')
    wrapper.unmount()
  })

  it('emits close, minimize and maximize from the window controls', async () => {
    const wrapper = mountTerminal({ autoBoot: false })
    await wrapper.get('button[aria-label="Close terminal"]').trigger('click')
    await wrapper.get('button[aria-label="Minimize terminal"]').trigger('click')
    await wrapper.get('button[aria-label="Maximize terminal"]').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(wrapper.emitted('minimize')).toHaveLength(1)
    expect(wrapper.emitted('maximize')).toHaveLength(1)
    wrapper.unmount()
  })

  it('maximizes on a title bar double-click and shows the pressed state', async () => {
    const wrapper = mountTerminal({ autoBoot: false, maximized: true })
    expect(wrapper.get('.terminal-page').classes()).toContain('maximized')
    expect(wrapper.get('button.maximize').attributes('aria-pressed')).toBe('true')
    await wrapper.get('header.titlebar').trigger('dblclick')
    expect(wrapper.emitted('maximize')).toHaveLength(1)
    wrapper.unmount()
  })

  it('runs an initial command straight after a skipped boot', async () => {
    const wrapper = mountTerminal({ initialCommand: '/skills' })
    await advance(10000)
    const log = wrapper.get('[role="log"]').text()
    expect(log).toContain('npx chrish.me')
    expect(log).toContain('/skills')
    expect(log).not.toContain('Who is chris hackett?')
    expect(log).toContain(skills[0].items[0])
    wrapper.unmount()
  })

  it('ignores the / shortcut while inactive', async () => {
    const wrapper = mountTerminal({ autoBoot: false, active: false })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }))
    await flushPromises()
    expect((wrapper.get('input#terminal-input').element as HTMLInputElement).value).toBe('')
    wrapper.unmount()
  })

  it('answers /contact with the metadata of say-hello.mp4', async () => {
    const wrapper = mountTerminal({ autoBoot: false })
    await wrapper.get('input#terminal-input').setValue('/contact')
    await wrapper.get('form').trigger('submit')
    await advance(10000)
    const log = wrapper.get('[role="log"]').text()
    expect(log).toContain('Bash(ffprobe say-hello.mp4)')
    expect(log).toContain("from 'say-hello.mp4'")
    expect(log).toContain('Duration:')
    expect(log).not.toContain('say-hello.txt')
    wrapper.unmount()
  })
})

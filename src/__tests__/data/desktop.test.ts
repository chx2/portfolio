import { describe, it, expect } from 'vitest'
import { AGENTS_MD, DESKTOP_FILES } from '@/data/desktop'
import { BANNER_LINES, COMMANDS, FULL_NAME_LINES, SURNAME_LINES, toolCallFor } from '@/data/terminal'

describe('DESKTOP_FILES', () => {
  it('has unique names', () => {
    const names = DESKTOP_FILES.map(f => f.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('points every file at a real command', () => {
    const commands = COMMANDS.map(c => c.name)
    for (const file of DESKTOP_FILES) if (file.command) expect(commands).toContain(file.command)
  })

  it('keeps README.md named the way the terminal reads it', () => {
    expect(toolCallFor('about', '').arg).toBe('README.md')
    expect(DESKTOP_FILES.some(f => f.name === 'README.md' && f.view === 'about')).toBe(true)
  })

  it('includes the resume and the AGENTS.md easter egg', () => {
    expect(DESKTOP_FILES.map(f => f.name)).toEqual(expect.arrayContaining(['resume.pdf', 'AGENTS.md', 'say-hello.mp4']))
    expect(AGENTS_MD.sections.length).toBeGreaterThan(0)
  })
})

describe('FULL_NAME_LINES', () => {
  it('stacks CHRIS over HACKETT with a blank line between', () => {
    expect(FULL_NAME_LINES).toHaveLength(BANNER_LINES.length + 1 + SURNAME_LINES.length)
    expect(FULL_NAME_LINES[BANNER_LINES.length]).toBe('')
    expect(FULL_NAME_LINES.slice(-SURNAME_LINES.length)).toEqual(SURNAME_LINES)
  })

  it('draws every surname row at the same width', () => {
    const widths = new Set(SURNAME_LINES.map(l => Array.from(l).length))
    expect(widths.size).toBe(1)
  })
})

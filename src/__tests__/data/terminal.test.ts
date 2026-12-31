import { describe, it, expect } from 'vitest'
import {
  BANNER_LINES,
  BOOT_TODOS,
  COMMANDS,
  REVEAL_LENGTH,
  SPINNER_VERBS,
  contactLines,
  resolveIntent,
  shortHash,
  toolCallFor,
} from '@/data/terminal'
import { allProjects } from '@/data/allProjects'
import { experience } from '@/data/experience'
import { skills } from '@/data/skills'
import { contact } from '@/data/contact'
import { QUERIES } from '@/data/chatIntro'

describe('resolveIntent', () => {
  it.each(COMMANDS.map(c => c.name))('matches the /%s slash command exactly', name => {
    expect(resolveIntent(`/${name}`)).toBe(name)
    expect(resolveIntent(`  /${name.toUpperCase()}  `)).toBe(name)
  })

  it('treats unknown slash commands as unrecognised', () => {
    expect(resolveIntent('/nope')).toBe('fallback')
    expect(resolveIntent('/')).toBe('fallback')
  })

  it.each([
    ['What projects have you worked on?', 'projects'],
    ['what have you built', 'projects'],
    ["what's your stack?", 'skills'],
    ['What are your skills?', 'skills'],
    ['How can I contact you?', 'contact'],
    ['can I hire you', 'contact'],
    ['What is your work experience?', 'experience'],
    ['where do you work', 'experience'],
    ['can I see your resume?', 'resume'],
    ['Résumé', 'resume'],
    ['download your CV', 'resume'],
    ['who are you?', 'about'],
    ['help', 'help'],
    ['clear', 'clear'],
    ['what is the airspeed of a swallow', 'fallback'],
    ['', 'fallback'],
  ] as const)('maps "%s" to %s', (input, intent) => {
    expect(resolveIntent(input)).toBe(intent)
  })
})

describe('toolCallFor', () => {
  it('reports counts from the portfolio data', () => {
    expect(toolCallFor('projects', '/projects').result).toBe(`Found ${allProjects.length} projects`)
    expect(toolCallFor('skills', '/skills').result).toBe(`Loaded ${skills.length} groups`)
    expect(toolCallFor('experience', '/experience').result).toContain(`${experience.length} roles since`)
  })

  it('quotes and shortens the query for an unrecognised question', () => {
    const call = toolCallFor('fallback', 'x'.repeat(50))
    expect(call.tool).toBe('Grep')
    expect(call.arg.startsWith('"xxx')).toBe(true)
    expect(call.arg).toContain('…')
  })
})

describe('terminal content', () => {
  it('gives each experience entry a stable 7-character hash', () => {
    const hash = shortHash('IMT Insurance:Full-Stack Developer')
    expect(hash).toMatch(/^[0-9a-f]{7}$/)
    expect(shortHash('IMT Insurance:Full-Stack Developer')).toBe(hash)
    expect(shortHash('Amplimark LLC:Web Application Developer')).not.toBe(hash)
  })

  it('builds contact lines from data/contact.ts', () => {
    expect(contactLines.map(l => l.href)).toEqual([`mailto:${contact.email}`, contact.github.url, contact.linkedin.url])
  })

  it('reveals one line per item of each output', () => {
    expect(REVEAL_LENGTH.projects).toBe(allProjects.length)
    expect(REVEAL_LENGTH.experience).toBe(experience.length)
    expect(REVEAL_LENGTH.skills).toBe(skills.length + 2)
    expect(REVEAL_LENGTH.help).toBe(COMMANDS.length)
  })

  it('counts projects in the boot todos', () => {
    expect(BOOT_TODOS).toContain(`Index ${allProjects.length} projects`)
  })

  it('draws the banner on an even grid', () => {
    const widths = new Set(BANNER_LINES.map(l => Array.from(l).length))
    expect(widths.size).toBe(1)
  })

  it('uses the processing phrases as spinner verbs, without trailing dots', () => {
    expect(SPINNER_VERBS.length).toBeGreaterThan(0)
    for (const verb of SPINNER_VERBS) expect(verb.endsWith('.')).toBe(false)
  })

  it('has boot questions that the terminal can type', () => {
    expect(QUERIES.length).toBeGreaterThan(0)
  })
})

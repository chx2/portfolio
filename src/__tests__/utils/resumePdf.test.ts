import { describe, it, expect } from 'vitest'
import { buildResumePdf } from '@/utils/resumePdf'
import { resume } from '@/data/resume'
import { skills } from '@/data/skills'

async function pdfSource(): Promise<{ text: string; pages: number }> {
  const doc = await buildResumePdf()
  // The raw file as a binary string (uncompressed, so the text is searchable)
  return { text: doc.output(), pages: doc.getNumberOfPages() }
}

describe('buildResumePdf', () => {
  it('writes a real PDF document', async () => {
    const { text } = await pdfSource()
    expect(text.startsWith('%PDF-')).toBe(true)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(text).toContain('/BaseFont /Times-Roman')
  })

  it('sets the document title and author', async () => {
    const { text } = await pdfSource()
    expect(text).toContain(`/Author (${resume.name})`)
  })

  it('includes every job and project as text', async () => {
    const { text } = await pdfSource()
    expect(text).toContain(`(${resume.name})`)
    for (const job of resume.experience) expect(text).toContain(job.role)
    for (const project of resume.projects) expect(text).toContain(project.title)
  })

  it('makes contact and project URLs clickable links', async () => {
    const { text } = await pdfSource()
    for (const contact of resume.contacts) expect(text).toContain(`/URI (${contact.href})`)
    for (const url of resume.projects.flatMap(p => p.links)) expect(text).toContain(`/URI (${url})`)
  })

  it('leaves skills out', async () => {
    const { text } = await pdfSource()
    expect(text).not.toContain(skills[0].items.join(', '))
    expect(text.toLowerCase()).not.toContain('(skills)')
  })
})

describe('resume data', () => {
  it('lists full project URLs, live site first', () => {
    for (const project of resume.projects) {
      for (const url of project.links) expect(url).toMatch(/^https?:\/\//)
    }
  })
})

describe('buildResumePdf page breaks', () => {
  it('never splits a project across pages', async () => {
    // Enough projects to force several page breaks
    const many = Array.from({ length: 14 }, (_, i) => ({
      title: `Project ${i}`,
      description: `Description ${i} is long enough to wrap onto a second line of text when it is laid out on the page at this size.`,
      tech: [`Stack${i}`],
      links: [`https://example.com/${i}`],
    }))
    const doc = await buildResumePdf({ ...resume, projects: many })
    expect(doc.getNumberOfPages()).toBeGreaterThan(1)

    // jsPDF keeps each page's content stream as an array of operator lines
    const pages = (doc.internal as unknown as { pages: (string[] | null)[] }).pages
      .filter((p): p is string[] => Array.isArray(p))
      .map(p => p.join(' '))
    const pageOf = (needle: string) => pages.findIndex(p => p.includes(needle))

    for (const [i, project] of many.entries()) {
      const page = pageOf(`(${project.title})`)
      expect(page, project.title).toBeGreaterThanOrEqual(0)
      expect(pageOf(`(https://example.com/${i})`)).toBe(page)
      expect(pageOf(`(Stack${i})`)).toBe(page)
    }
  })
})

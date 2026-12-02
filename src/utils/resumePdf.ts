import type { jsPDF } from 'jspdf'
import { RESUME_FILENAME, resume as defaultResume, type Resume } from '@/data/resume'

// US Letter in points, with the same Times type and teal links as the on-screen page
const PAGE_W = 612
const PAGE_H = 792
const MARGIN = 50
const WIDTH = PAGE_W - MARGIN * 2

const INK: [number, number, number] = [31, 41, 55]
const STRONG: [number, number, number] = [11, 13, 18]
const MUTED: [number, number, number] = [91, 100, 114]
const LINK: [number, number, number] = [14, 116, 144]
const RULE: [number, number, number] = [214, 219, 227]

/**
 * Lays the résumé out as a real, text-based PDF: selectable text, clickable
 * links, and the built-in Times faces so no font has to be embedded. jsPDF is
 * loaded on demand, so it costs nothing until someone asks for the file.
 */
export async function buildResumePdf(data: Resume = defaultResume): Promise<jsPDF> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  doc.setProperties({ title: `${data.name} — Résumé`, author: data.name, subject: data.title })

  let y = MARGIN

  /** Moves down by `height`, starting a new page first if it wouldn't fit */
  function advance(height: number) {
    if (y + height > PAGE_H - MARGIN) {
      doc.addPage()
      y = MARGIN
    }
    y += height
  }

  /** Starts a new page unless a block of `height` fits on this one, so blocks never split */
  function keepTogether(height: number) {
    if (y + height > PAGE_H - MARGIN) {
      doc.addPage()
      y = MARGIN
    }
  }

  /** Height `paragraph()` would take for this text */
  function measure(text: string, size: number, lineHeight: number, indent = 0): number {
    font('normal', size)
    return (doc.splitTextToSize(text, WIDTH - indent) as string[]).length * lineHeight
  }

  function font(style: 'normal' | 'bold' | 'italic', size: number, color = INK) {
    doc.setFont('times', style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }

  function rule(weight: number, color: [number, number, number]) {
    doc.setDrawColor(...color)
    doc.setLineWidth(weight)
    doc.line(MARGIN, y, PAGE_W - MARGIN, y)
  }

  /** Wrapped text; `indent` shifts every line, `hang` draws a marker in the indent */
  function paragraph(text: string, size: number, lineHeight: number, { indent = 0, hang = '', color = INK } = {}) {
    font('normal', size, color)
    const lines: string[] = doc.splitTextToSize(text, WIDTH - indent)
    lines.forEach((line, i) => {
      advance(lineHeight)
      if (i === 0 && hang) doc.text(hang, MARGIN + indent - 10, y)
      doc.text(line, MARGIN + indent, y)
    })
  }

  function link(url: string, size: number) {
    font('normal', size, LINK)
    advance(size + 5)
    doc.textWithLink(url, MARGIN, y, { url })
  }

  const SECTION_HEIGHT = 38

  /** A heading always stays on the same page as the first block under it */
  function section(title: string, firstBlock: number) {
    keepTogether(SECTION_HEIGHT + firstBlock)
    advance(30)
    font('bold', 13, STRONG)
    doc.text(title.toUpperCase(), MARGIN, y, { charSpace: 1.2 })
    advance(6)
    rule(0.6, RULE)
    y += 2
  }

  // --- Header ---
  advance(24)
  font('bold', 30, STRONG)
  doc.text(data.name, PAGE_W / 2, y, { align: 'center' })

  advance(22)
  font('italic', 15, MUTED)
  doc.text(data.title, PAGE_W / 2, y, { align: 'center' })

  advance(20)
  font('normal', 12.5)
  const separator = '  ·  '
  const total =
    data.contacts.reduce((sum, c) => sum + doc.getTextWidth(c.value), 0) +
    doc.getTextWidth(separator) * (data.contacts.length - 1)
  let x = (PAGE_W - total) / 2
  data.contacts.forEach((contact, i) => {
    if (i > 0) {
      doc.setTextColor(...MUTED)
      doc.text(separator, x, y)
      x += doc.getTextWidth(separator)
    }
    doc.setTextColor(...LINK)
    doc.textWithLink(contact.value, x, y, { url: contact.href })
    x += doc.getTextWidth(contact.value)
  })

  advance(12)
  rule(1.4, STRONG)

  // --- Summary ---
  section('Summary', measure(data.summary[0] ?? '', 13.5, 19))
  data.summary.forEach((text, i) => {
    if (i > 0) y += 6
    paragraph(text, 13.5, 19)
  })

  // --- Experience ---
  const jobHeight = (job: Resume['experience'][number], first: boolean) =>
    (first ? 20 : 30) + 4 + job.bullets.reduce((sum, b) => sum + measure(b, 13, 18, 18), 0)

  section('Experience', data.experience[0] ? jobHeight(data.experience[0], true) : 0)
  data.experience.forEach((job, i) => {
    keepTogether(jobHeight(job, i === 0))
    advance(i === 0 ? 20 : 30)
    font('bold', 13.5, STRONG)
    doc.text(job.role, MARGIN, y)
    const roleWidth = doc.getTextWidth(job.role)
    font('normal', 13.5)
    doc.text(`, ${job.company}`, MARGIN + roleWidth, y)
    font('normal', 12.5, MUTED)
    doc.text(job.period, PAGE_W - MARGIN, y, { align: 'right' })
    y += 4
    for (const bullet of job.bullets) paragraph(bullet, 13, 18, { indent: 18, hang: '•' })
  })

  // --- Projects ---
  const projectHeight = (project: Resume['projects'][number], first: boolean) =>
    (first ? 16 : 24) +
    project.links.length * 17.5 +
    (project.description ? measure(project.description, 13, 18) : 0) +
    (project.tech.length ? measure(project.tech.join('  ·  '), 12, 16.5) : 0)

  section('Projects', data.projects[0] ? projectHeight(data.projects[0], true) : 0)
  data.projects.forEach((project, i) => {
    keepTogether(projectHeight(project, i === 0))
    advance(i === 0 ? 20 : 30)
    font('bold', 13.5, STRONG)
    doc.text(project.title, MARGIN, y)
    for (const url of project.links) link(url, 12.5)
    if (project.description) paragraph(project.description, 13, 18)
    if (project.tech.length) paragraph(project.tech.join('  ·  '), 12, 16.5, { color: MUTED })
  })

  return doc
}

/** Builds the PDF and hands it to the browser as a file download */
export async function downloadResume(data: Resume = defaultResume): Promise<void> {
  const doc = await buildResumePdf(data)
  const url = URL.createObjectURL(doc.output('blob'))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = RESUME_FILENAME
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  // Revoking straight away can cancel the download in some browsers
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

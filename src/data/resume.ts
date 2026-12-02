// The résumé on the desktop: drawn by ResumeDoc.vue and written out as a real
// PDF by utils/resumePdf.ts, so both read from this one shape.
import { about } from './about.ts'
import { allProjects } from './allProjects.ts'
import { experience, type Experience } from './experience.ts'
import { contactLines, type ContactLine } from './terminal.ts'

export interface ResumeProject {
  title: string
  description?: string
  tech: string[]
  /** Full URLs, live site first */
  links: string[]
}

export interface Resume {
  name: string
  title: string
  contacts: ContactLine[]
  summary: string[]
  experience: Experience[]
  projects: ResumeProject[]
}

export const RESUME_FILENAME = 'Chris-Hackett-Resume.pdf'

export const resume: Resume = {
  name: 'Chris Hackett',
  title: 'Full-Stack Software Engineer',
  contacts: contactLines,
  // The README's middle paragraphs, without the greeting and the sign-off
  summary: about
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .slice(1, 3),
  experience,
  projects: allProjects.map(project => ({
    title: project.title,
    description: project.description,
    tech: project.tech,
    links: [project.liveUrl, project.repoUrl].filter((url): url is string => !!url),
  })),
}

import { projects, type Project } from './projects.ts'

// Replaced at build time by vite.config.ts; undefined under vitest and in Node
declare const __PINNED_PROJECTS__: Project[] | undefined

export const PINNED_LABEL = 'Current GitHub project'

function sameUrl(a?: string, b?: string): boolean {
  const normalize = (url: string) => url.toLowerCase().replace(/\/+$/, '')
  return !!a && !!b && normalize(a) === normalize(b)
}

/**
 * Appends pinned repos to the curated list. A pin that shares a live or repo URL
 * with a curated project labels that project instead of appearing twice.
 */
export function mergePinned(curated: Project[], pinned: Project[]): Project[] {
  const isMatch = (a: Project, b: Project) => sameUrl(a.repoUrl, b.repoUrl) || sameUrl(a.liveUrl, b.liveUrl)

  return [
    ...curated.map(project => {
      const pin = pinned.find(p => isMatch(project, p))
      return pin ? { ...pin, ...project, isPinned: true } : project
    }),
    ...pinned.filter(pin => !curated.some(project => isMatch(project, pin))),
  ]
}

export const allProjects = mergePinned(
  projects,
  typeof __PINNED_PROJECTS__ === 'undefined' ? [] : __PINNED_PROJECTS__,
)

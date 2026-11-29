import { describe, it, expect } from 'vitest'
import { mergePinned } from '@/data/allProjects'
import type { Project } from '@/data/projects'

const curated: Project[] = [
  { title: 'Site', description: 'Curated text', tech: ['Vue 3'], liveUrl: 'https://example.com' },
  { title: 'Other', description: 'Other text', tech: ['PHP'] },
]

const pin = (over: Partial<Project> = {}): Project => ({
  title: 'repo',
  description: '',
  tech: ['Python'],
  repoUrl: 'https://github.com/me/repo',
  isPinned: true,
  ...over,
})

describe('mergePinned', () => {
  it('returns the curated list unchanged when there are no pins', () => {
    expect(mergePinned(curated, [])).toEqual(curated)
  })

  it('appends pins after curated projects', () => {
    const merged = mergePinned(curated, [pin()])
    expect(merged.map(p => p.title)).toEqual(['Site', 'Other', 'repo'])
    expect(merged.map(p => !!p.isPinned)).toEqual([false, false, true])
  })

  it('labels a matching curated project instead of duplicating it', () => {
    const merged = mergePinned(curated, [pin({ liveUrl: 'https://Example.com/' })])
    expect(merged).toHaveLength(2)
    expect(merged[0]).toEqual({
      ...curated[0],
      repoUrl: 'https://github.com/me/repo',
      isPinned: true,
    })
  })

  it('does not treat missing URLs as a match', () => {
    const merged = mergePinned(curated, [pin({ repoUrl: undefined })])
    expect(merged).toHaveLength(3)
  })
})

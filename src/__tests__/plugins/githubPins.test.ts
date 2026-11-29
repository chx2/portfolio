import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fetchPinnedProjects } from '../../../plugins/githubPins'

const PROFILE = 'https://github.com/someone'

function repo(over = {}) {
  return {
    name: 'repo',
    description: 'A repo',
    url: 'https://github.com/someone/repo',
    homepageUrl: null,
    isPrivate: false,
    languages: { nodes: [{ name: 'Python' }] },
    ...over,
  }
}

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fn)
  return fn
}

const pins = (nodes: unknown[]) => ({ data: { user: { pinnedItems: { nodes } } } })

describe('fetchPinnedProjects', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}))
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('skips the request without a token', async () => {
    const fn = mockFetch(pins([repo()]))
    expect(await fetchPinnedProjects(PROFILE, undefined)).toEqual([])
    expect(fn).not.toHaveBeenCalled()
  })

  it('maps pinned repos for the login in the profile URL', async () => {
    const fn = mockFetch(pins([repo({ homepageUrl: 'https://example.com' })]))
    expect(await fetchPinnedProjects(PROFILE, 't')).toEqual([
      {
        title: 'repo',
        description: 'A repo',
        tech: ['Python'],
        repoUrl: 'https://github.com/someone/repo',
        liveUrl: 'https://example.com',
        isPinned: true,
      },
    ])
    expect(JSON.parse(fn.mock.calls[0][1].body).variables).toEqual({ login: 'someone' })
  })

  it('never includes private or inaccessible repos', async () => {
    mockFetch(pins([repo({ name: 'secret', isPrivate: true }), null, repo()]))
    const result = await fetchPinnedProjects(PROFILE, 't')
    expect(result.map(p => p.title)).toEqual(['repo'])
  })

  it('handles a missing description and a non-web homepage', async () => {
    mockFetch(pins([repo({ description: null, homepageUrl: 'javascript:alert(1)' })]))
    const [project] = await fetchPinnedProjects(PROFILE, 't')
    expect(project.description).toBe('')
    expect(project.liveUrl).toBeUndefined()
  })

  it('returns no pins when GitHub fails', async () => {
    mockFetch({ message: 'Bad credentials' }, 401)
    expect(await fetchPinnedProjects(PROFILE, 't')).toEqual([])

    mockFetch({ data: { user: null }, errors: [{ message: 'Not found' }] })
    expect(await fetchPinnedProjects(PROFILE, 't')).toEqual([])

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await fetchPinnedProjects(PROFILE, 't')).toEqual([])
  })
})

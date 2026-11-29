// Fetches the repositories pinned on a GitHub profile at build time.
// Pins are only exposed through GitHub's authenticated GraphQL API, so this must
// stay out of client code: the token never reaches the bundle, only the results do.
import type { Project } from '../src/data/projects.ts'

const QUERY = `query ($login: String!) {
  user(login: $login) {
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes {
        ... on Repository {
          name
          description
          url
          homepageUrl
          isPrivate
          languages(first: 3, orderBy: { field: SIZE, direction: DESC }) { nodes { name } }
        }
      }
    }
  }
}`

interface PinnedRepo {
  name: string
  description: string | null
  url: string
  homepageUrl: string | null
  isPrivate: boolean
  languages: { nodes: { name: string }[] }
}

interface PinsResponse {
  data?: { user?: { pinnedItems: { nodes: (PinnedRepo | null)[] } } | null }
  errors?: { message: string }[]
}

function toProject(repo: PinnedRepo): Project {
  return {
    title: repo.name,
    description: repo.description ?? '',
    tech: repo.languages.nodes.map(l => l.name),
    repoUrl: repo.url,
    // The homepage is free-form text on GitHub; only accept real web links
    ...(repo.homepageUrl && /^https?:\/\//i.test(repo.homepageUrl) ? { liveUrl: repo.homepageUrl } : {}),
    isPinned: true,
  }
}

/** Never throws: without a token or a usable response, the site builds without pins. */
export async function fetchPinnedProjects(profileUrl: string, token: string | undefined): Promise<Project[]> {
  if (!token) {
    console.warn('[github-pins] GITHUB_TOKEN is not set; skipping pinned projects')
    return []
  }

  try {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'portfolio-build',
      },
      body: JSON.stringify({ query: QUERY, variables: { login: new URL(profileUrl).pathname.slice(1) } }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`GitHub responded with ${res.status}`)

    const { data, errors } = (await res.json()) as PinsResponse
    if (!data?.user) throw new Error(errors?.[0]?.message ?? 'GitHub returned no user')

    // A personal token can see its owner's private pins; never publish those
    return data.user.pinnedItems.nodes
      .filter((repo): repo is PinnedRepo => repo !== null && !repo.isPrivate)
      .map(toProject)
  } catch (err) {
    console.warn('[github-pins] Could not load pinned projects:', err instanceof Error ? err.message : err)
    return []
  }
}

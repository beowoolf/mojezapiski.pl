import { beforeEach, describe, expect, it } from 'vitest'
import { url } from '@nuxt/test-utils/e2e'
import { Window } from 'happy-dom'

type Link = { href: string; text: string }
type Post = { path: string; title: string; tags: Link[] }

// Własny fetch, żeby zachować zakodowane znaki w ścieżce (np. %2F).
const request = (path: string) =>
  fetch(new URL(path, url('/')), { redirect: 'manual' })

const parser = new new Window().DOMParser()

async function getPage(path: string) {
  const response = await request(path)
  expect(response.status, path).toBe(200)
  return parser.parseFromString(await response.text(), 'text/html')
}

type Doc = Awaited<ReturnType<typeof getPage>>

const heading = (doc: Doc) => doc.querySelector('h1')?.textContent?.trim()

function getPosts(doc: Doc): Post[] {
  return [...doc.querySelectorAll('main .mb-5')].map((item) => {
    const toLink = (a: {
      getAttribute(name: string): string | null
      textContent: string | null
    }) => ({
      href: a.getAttribute('href') ?? '',
      text: a.textContent?.trim() ?? '',
    })
    const link = toLink(item.querySelector('h3 a')!)
    return {
      path: link.href,
      title: link.text,
      tags: [...item.querySelectorAll('a[href^="/blog/tags/"]')].map(toLink),
    }
  })
}

const pathsWithTags = (posts: Post[], tags: string[]) =>
  posts
    .filter((post) => post.tags.some((tag) => tags.includes(tag.text)))
    .map((post) => post.path)
    .sort()

const pathsOn = (doc: Doc) =>
  getPosts(doc)
    .map((post) => post.path)
    .sort()

describe('routing (SSR)', () => {
  let posts: Post[]
  let tags: Link[]

  // Kontekst @nuxt/test-utils jest dostępny dopiero w beforeEach.
  beforeEach(async () => {
    if (posts) return
    posts = getPosts(await getPage('/blog/'))
    tags = [
      ...new Map(
        posts.flatMap((post) => post.tags).map((tag) => [tag.text, tag]),
      ).values(),
    ]
  })

  it('renders the homepage and the blog archive', async () => {
    const home = await getPage('/')
    expect(heading(home)).toBe('O życiu w IT i nie tylko')
    expect(getPosts(home).length).toBeGreaterThan(0)

    expect(heading(await getPage('/blog/'))).toBe('Wszystkie wpisy')
    expect(posts.length).toBeGreaterThan(0)
    expect(tags.length).toBeGreaterThan(0)
  })

  it('renders every article linked from the archive', async () => {
    for (const post of posts) {
      const doc = await getPage(post.path)
      expect(heading(doc), post.path).toBe(post.title)
      const articleTags = [
        ...doc.querySelectorAll('.article-header a[href^="/blog/tags/"]'),
      ].map((a) => a.getAttribute('href'))
      expect(articleTags, post.path).toEqual(post.tags.map((t) => t.href))
    }
  })

  it('filters articles for every tag linked from the archive', async () => {
    for (const tag of tags) {
      const doc = await getPage(tag.href)
      expect(heading(doc), tag.href).toBe(
        `Wszystkie wpisy z tagiem "${tag.text}"`,
      )
      expect(pathsOn(doc), tag.href).toEqual(pathsWithTags(posts, [tag.text]))
    }
  })

  it('filters articles by several comma-separated tags', async () => {
    const selected = [tags[0]!.text, tags.at(-1)!.text]
    const doc = await getPage(
      `/blog/tags/${selected.map(encodeURIComponent).join(',')}`,
    )
    expect(pathsOn(doc)).toEqual(pathsWithTags(posts, selected))
  })

  it('shows an empty state for an unknown tag', async () => {
    const doc = await getPage('/blog/tags/nie-ma-takiego-tagu')
    expect(doc.querySelector('main')?.textContent).toContain(
      'Nie znaleziono wpisów.',
    )
  })

  it('serves the same content with and without a trailing slash', async () => {
    const spaced = tags.find((tag) => tag.text.includes(' ')) ?? tags[0]!
    for (const path of ['/blog', posts[0]!.path, spaced.href]) {
      const base = path.replace(/\/$/, '')
      const plain = await getPage(base)
      const slashed = await getPage(`${base}/`)
      expect(heading(slashed), path).toBe(heading(plain))
      expect(pathsOn(slashed), path).toEqual(pathsOn(plain))
    }
  })

  it.each(['/nie-ma-takiej-strony', '/blog/nie-ma-takiego-wpisu'])(
    'returns 404 for %s',
    async (path) => {
      const response = await request(path)
      expect(response.status).toBe(404)
    },
  )
})

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPage, url } from '@nuxt/test-utils/e2e'
import type { Page } from 'playwright-core'

const ARTICLE =
  '/blog/regula-dry-filozofia-styl-zycia-i-fundament-programowania'
const ARTICLE_TITLE =
  'Reguła DRY: Filozofia, styl życia i fundament programowania'

describe('client-side navigation', () => {
  let page: Page
  let errors: string[]

  const currentPath = () => {
    const { pathname, hash } = new URL(page.url())
    return pathname + hash
  }
  const waitForHeading = (text: string) =>
    page.locator('h1', { hasText: text }).waitFor({ timeout: 15_000 })

  beforeEach(async () => {
    errors = []
    page = await createPage(undefined, {
      viewport: { width: 1280, height: 800 },
      serviceWorkers: 'block',
    })
    // Testy nie powinny zależeć od zewnętrznych usług ani wysyłać statystyk.
    const origin = new URL(url('/')).origin
    await page.route(
      (target) => target.origin !== origin,
      (route) => route.fulfill({ status: 200, body: '' }),
    )
    await page
      .context()
      .addCookies([{ name: 'isCookiesAccepted', value: 'true', url: origin }])
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })

    await page.goto(url('/'), { waitUntil: 'hydration' })
    // Znacznik znika przy pełnym przeładowaniu strony.
    await page.evaluate(() => Object.assign(window, { __spa: true }))
  })

  afterEach(async () => {
    await page?.close()
  })

  it('navigates between pages without reloading', async () => {
    const menu = page.locator('a.nav-link[href="/blog/"]')
    await menu.click()
    await waitForHeading('Wszystkie wpisy')
    expect(currentPath()).toBe('/blog/')
    expect(await menu.getAttribute('aria-current')).toBe('page')

    await page.locator(`main h3 a[href="${ARTICLE}"]`).click()
    await waitForHeading(ARTICLE_TITLE)
    expect(currentPath()).toBe(ARTICLE)

    const anchor = page.locator('.toc a').last()
    const hash = await anchor.getAttribute('href')
    await anchor.click()
    await page.waitForURL((target) => target.hash === hash)
    await page.waitForFunction(() => window.scrollY > 0)

    const neighbour = page.locator('.prev-next-cont a').first()
    const neighbourPath = await neighbour.getAttribute('href')
    const neighbourTitle = (await neighbour.innerText()).trim()
    await neighbour.click()
    await waitForHeading(neighbourTitle)
    expect(currentPath()).toBe(neighbourPath)

    await page.goBack()
    await waitForHeading(ARTICLE_TITLE)
    expect(currentPath()).toBe(ARTICLE + hash)

    await page.goBack()
    await page.waitForURL((target) => target.hash === '')
    await page.goBack()
    await waitForHeading('Wszystkie wpisy')
    expect(currentPath()).toBe('/blog/')
    await page.waitForFunction(() => window.scrollY > 0)

    await page.goForward()
    await waitForHeading(ARTICLE_TITLE)

    await page.locator('.article-header a', { hasText: 'DRY' }).first().click()
    await waitForHeading('Wszystkie wpisy z tagiem "DRY"')
    expect(await page.locator(`main h3 a[href="${ARTICLE}"]`).count()).toBe(1)

    expect(await page.evaluate(() => '__spa' in window)).toBe(true)
    expect(errors).toEqual([])
  })

  it('navigates between tags, including tags with a slash', async () => {
    await page.locator('main a[title$=" w programowanie"]').first().click()
    await waitForHeading('Wszystkie wpisy z tagiem "programowanie"')

    await page.locator('main a[title$=" w Open/Close"]').first().click()
    await waitForHeading('Wszystkie wpisy z tagiem "Open/Close"')
    expect(await page.locator('main h3 a').count()).toBeGreaterThan(0)

    expect(await page.evaluate(() => '__spa' in window)).toBe(true)
    expect(errors).toEqual([])
  })

  it('shows the 404 page for a missing article', async () => {
    await page.evaluate(() =>
      (
        window as unknown as {
          useNuxtApp: () => { $router: { push: (to: string) => unknown } }
        }
      )
        .useNuxtApp()
        .$router.push('/blog/nie-ma-takiego-wpisu'),
    )
    await page.getByText('404').first().waitFor({ timeout: 15_000 })
  })
})

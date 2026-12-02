import { test, expect, devices, type Page } from '@playwright/test'

// A Chromium phone, so CI needs no extra browser
test.use({ ...devices['Pixel 7'] })

const conversation = (page: Page) => page.getByRole('log', { name: 'Conversation' })
const chatInput = (page: Page) => page.getByRole('region', { name: 'Chat input' })

async function waitForReady(page: Page) {
  await expect(conversation(page)).toContainText('contacting me below', { timeout: 30000 })
  await expect(chatInput(page).getByRole('button', { name: 'Run', exact: true })).toBeVisible()
}

async function goHome(page: Page) {
  await page.goto('/')
  await waitForReady(page)
  await page.getByRole('button', { name: 'Minimize terminal' }).tap()
  await expect(conversation(page)).toBeHidden()
}

test.describe('Portfolio on a phone', () => {
  test('the terminal is a full-screen app with every quick command on screen', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    await expect(page.getByRole('button', { name: 'Minimize terminal' })).toContainText('Home')
    await expect(page.getByRole('button', { name: 'Close terminal' })).toHaveText('Quit')

    const width = page.viewportSize()!.width
    for (const name of ['projects', 'experience', 'skills', 'contact']) {
      const box = await chatInput(page).getByRole('button', { name: `/${name}` }).boundingBox()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width)
    }
  })

  test('going home shows the app grid, and a tapped app opens full screen', async ({ page }) => {
    await goHome(page)
    await expect(page.getByRole('navigation', { name: 'Desktop files' })).toBeVisible()

    await page.getByRole('button', { name: 'Open resume.pdf' }).tap()
    const app = page.getByRole('dialog')
    await expect(app).toContainText('~/resume.pdf')
    // Once it has zoomed in from the icon, it fills the screen
    await expect.poll(async () => (await app.boundingBox())?.width).toBe(page.viewportSize()!.width)

    await page.getByRole('button', { name: 'Close resume.pdf' }).tap()
    await expect(app).toHaveCount(0)
  })

  test("the phone's back gesture closes an app instead of leaving the site", async ({ page }) => {
    await goHome(page)
    await page.getByRole('button', { name: 'Open career.log' }).tap()
    await expect(page.getByRole('dialog')).toBeVisible()

    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Desktop files' })).toBeVisible()
  })

  test('the dock brings the terminal back with its session', async ({ page }) => {
    await goHome(page)
    await page.getByRole('button', { name: 'Restore terminal' }).tap()
    await expect(conversation(page)).toContainText("Hello, I'm Chris")
  })
})

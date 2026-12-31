import { test, expect, devices, type Page } from '@playwright/test'

// A Chromium phone, so CI needs no extra browser
test.use({ ...devices['Pixel 7'] })

const conversation = (page: Page) => page.getByRole('log', { name: 'Conversation' })
const chatInput = (page: Page) => page.getByRole('region', { name: 'Chat input' })

async function waitForReady(page: Page) {
  await expect(conversation(page)).toContainText('contacting me below', { timeout: 30000 })
  await expect(chatInput(page).getByRole('button', { name: 'Run', exact: true })).toBeVisible()
}

/** The terminal fills the viewport, with no window controls and no desktop behind it */
async function expectLockedFullScreen(page: Page) {
  await expect(page.getByRole('button', { name: /(Close|Minimize|Maximize) terminal/ })).toHaveCount(0)
  await expect(page.locator('.desk')).toHaveCount(0)
  const { width, height } = page.viewportSize()!
  await expect.poll(() => page.locator('.window').boundingBox()).toEqual({ x: 0, y: 0, width, height })
}

test.describe('Portfolio on a phone', () => {
  test('the terminal is a full-screen app with every quick command on screen', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    await expectLockedFullScreen(page)

    const width = page.viewportSize()!.width
    for (const name of ['projects', 'experience', 'skills', 'contact', 'resume']) {
      const box = await chatInput(page).getByRole('button', { name: `/${name}` }).boundingBox()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width)
    }
  })

  test('/resume downloads the PDF', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)
    await chatInput(page).getByRole('button', { name: '/resume' }).tap()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download PDF' }).tap()
    expect((await download).suggestedFilename()).toBe('Chris-Hackett-Resume.pdf')
  })

  test('stays a locked full-screen terminal with the phone on its side', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)
    await page.setViewportSize({ width: 863, height: 412 })
    await expectLockedFullScreen(page)
  })
})

import { test, expect, type Page } from '@playwright/test'

const conversation = (page: Page) => page.getByRole('log', { name: 'Conversation' })
const chatInput = (page: Page) => page.getByRole('region', { name: 'Chat input' })

/** Waits for the boot sequence to finish answering its own first question */
async function waitForReady(page: Page) {
  await expect(conversation(page)).toContainText('contacting me below', { timeout: 30000 })
  await expect(chatInput(page).getByRole('button', { name: 'Run', exact: true })).toBeVisible()
}

test.describe('Portfolio home page', () => {
  test('has correct page title', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/Chris Hackett/)
  })

  test('boots by typing the launch command', async ({ page }) => {
    await page.goto('/')
    await expect(conversation(page)).toContainText('npx chrish.me', { timeout: 5000 })
    await expect(conversation(page).getByRole('img', { name: 'Chris' })).toBeVisible({ timeout: 5000 })
  })

  test('answers its own first question after booting', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)
    await expect(conversation(page)).toContainText("Hello, I'm Chris")
    await expect(chatInput(page)).toBeVisible()
  })

  test('a quick command key runs and lists projects', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    await chatInput(page).getByRole('button', { name: '/projects', exact: true }).click()

    await expect(conversation(page)).toContainText('Glob(projects/*)')
    await expect(conversation(page)).toContainText('Forged In Trivia', { timeout: 10000 })
  })

  test('typing a slash opens the command menu', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    const input = page.getByRole('combobox')
    await input.fill('/ex')
    await expect(page.getByRole('listbox', { name: 'Commands' })).toBeVisible()
    await expect(page.getByRole('option', { name: /\/experience/ })).toBeVisible()

    await input.press('Enter')
    await expect(conversation(page)).toContainText('IMT Insurance', { timeout: 10000 })
  })

  test('a plain-English question gets an answer', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    const input = page.getByRole('combobox')
    await input.fill("what's your stack?")
    await input.press('Enter')

    await expect(conversation(page)).toContainText('Read(package.json)')
    await expect(conversation(page)).toContainText('Playwright', { timeout: 10000 })
  })

  test('clicking the theme icon switches the page theme', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    const html = page.locator('html')
    const wasDark = await html.evaluate((el) => el.classList.contains('dark'))

    const toggleLabel = wasDark ? 'Switch to light mode' : 'Switch to dark mode'
    await page.getByRole('button', { name: toggleLabel }).click()

    if (wasDark) {
      await expect(html).not.toHaveClass(/\bdark\b/)
    } else {
      await expect(html).toHaveClass(/\bdark\b/)
    }
  })

  test('clicking the reader mode link navigates to the plain HTML view', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    await page.getByRole('link', { name: 'View plain HTML version' }).click()

    await expect(page).toHaveURL(/\?plain/)
    await expect(page.locator('html')).toHaveClass(/\bplain\b/)
  })

  test('loading a 404 URL shows an additional message', async ({ page }) => {
    await page.goto('/does-not-exist')
    await waitForReady(page)

    await expect(conversation(page).getByText('One more thing', { exact: false })).toBeVisible({ timeout: 10000 })
  })

  test('closing the terminal reveals a desktop whose files open and relaunch it', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    await page.getByRole('button', { name: 'Close terminal' }).click()
    await expect(conversation(page)).toHaveCount(0)

    await page.getByRole('button', { name: 'Open package-skills.json' }).click()
    const viewer = page.getByRole('dialog')
    await expect(viewer).toContainText('~/package-skills.json')
    await page.keyboard.press('Escape')
    await expect(viewer).toHaveCount(0)

    await page.getByRole('button', { name: 'Open projects.docx' }).click()
    await page.getByRole('button', { name: /open in terminal/ }).click()
    await expect(conversation(page)).toContainText('Glob(projects/*)', { timeout: 10000 })
  })

  test('editing a desktop file summons Crispy, who reverts it', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)
    await page.getByRole('button', { name: 'Close terminal' }).click()
    await page.getByRole('button', { name: 'Open package-skills.json' }).click()

    const viewer = page.getByRole('dialog')
    const original = await viewer.locator('.content').textContent()
    await viewer.locator('.content').click()
    await page.keyboard.type('mine now')

    await expect(page.getByRole('status', { name: 'Crispy, the file assistant' })).toContainText('read-only', { timeout: 5000 })
    expect(await viewer.locator('.content').textContent()).toBe(original)
    expect(await page.evaluate(() => localStorage.getItem('crispy.strikes'))).toBe('1')
  })

  test('minimizing keeps the session and the dock restores it', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    await page.getByRole('button', { name: 'Minimize terminal' }).click()
    await expect(conversation(page)).toBeHidden()
    await page.getByRole('button', { name: 'Restore terminal' }).click()
    await expect(conversation(page)).toContainText("Hello, I'm Chris")
  })
})

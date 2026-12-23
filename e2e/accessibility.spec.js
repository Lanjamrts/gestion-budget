import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function createBudget(page) {
  await page.goto('/')
  await page.getByLabel('Monthly take-home pay').fill('2600')
  await page.getByRole('button', { name: 'Create my budget' }).click()
}

async function analyze(page, label) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    results.violations,
    `${label}: ${JSON.stringify(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.length })))}`
  ).toEqual([])
}

test('landing page has no automated accessibility violations in light and dark', async ({
  page,
}) => {
  test.setTimeout(120000)
  await page.goto('/')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.getByRole('heading', { name: 'Private by construction' })).toBeVisible()
  await analyze(page, 'landing light')

  await page.evaluate(() => {
    localStorage.setItem('budget-prefs', JSON.stringify({ theme: 'dark', locale: 'en' }))
  })
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.getByRole('heading', { name: 'Private by construction' })).toBeVisible()
  await analyze(page, 'landing dark')
})

test('app screens have no automated accessibility violations across themes', async ({ page }) => {
  test.setTimeout(600000)
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('budget-prefs', JSON.stringify({ theme: 'light', locale: 'en' }))
  })
  await createBudget(page)
  await expect(page).toHaveURL(/#\/overview/)

  const screens = [
    ['overview', 'Overview'],
    ['transactions', 'Transactions'],
    ['budgets', 'Budgets'],
    ['goals', 'Goals'],
    ['accounts', 'Accounts'],
    ['reports', 'Reports'],
    ['review', 'Year in review'],
    ['settings', 'Settings'],
  ]

  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page
        .locator('.rail')
        .getByRole('radiogroup', { name: 'Theme' })
        .getByRole('radio', { name: 'Dark' })
        .click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    }
    for (const [key, label] of screens) {
      await page.locator('.rail').getByRole('button', { name: label, exact: true }).click()
      await page.waitForTimeout(150)
      await analyze(page, `${key} ${theme}`)
      if (key === "review") {
        await page.keyboard.press("Escape")
        await expect(page.locator(".overview-quiet")).toBeVisible()
      }
    }
  }
})

test('mobile app shell has no automated accessibility violations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await createBudget(page)
  await expect(page).toHaveURL(/#\/overview/)
  await analyze(page, 'mobile overview')

  await page.locator('.mobile-tabs').getByRole('button', { name: 'More' }).click()
  await analyze(page, 'mobile more sheet')
})

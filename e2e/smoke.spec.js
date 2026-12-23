import { test, expect } from '@playwright/test'

async function createBudget(page) {
  await page.goto('/')
  await page.getByLabel('Monthly take-home pay').fill('2600')
  await page.getByLabel('Rent or mortgage').fill('700')
  await page.getByRole('button', { name: 'Create my budget' }).click()
  await expect(page).toHaveURL(/#\/overview/)
  await expect(page.locator('.overview-quiet')).toBeVisible()
}

test('the landing calculator creates a budget that survives a reload', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await createBudget(page)
  await page.reload()
  await expect(page.getByText('Monthly income').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('a plain-language expense is added from the command palette', async ({ page }) => {
  await createBudget(page)
  await page.keyboard.press('Control+k')
  const palette = page.getByRole('dialog', { name: 'Search or jump' })
  await palette.getByRole('textbox').fill('coffee 4.50 yesterday')
  await palette.getByRole('option').first().press('Enter')
  await expect(page.getByText('Transaction added')).toBeVisible()
})

test('a visitor who skips the calculator gets an empty budget', async ({ page }) => {
  await page.goto('/#/overview')
  await expect(page.getByRole('heading', { name: "Let's set up your budget" })).toBeVisible()
})

test('mobile has four tabs plus More and no horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await createBudget(page)
  await expect(page.locator('.mobile-tabs').getByRole('button')).toHaveCount(5)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0)
})

test('the app reloads offline', async ({ page, context }) => {
  await createBudget(page)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.reload()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.overview-quiet')).toBeVisible()
})

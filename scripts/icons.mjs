/** Regenerate the favicon, app icons and social image: `npm run icons` (preview server must run for the OG shot). */
import { chromium } from "@playwright/test"
import { writeFileSync } from "node:fs"

const exe = process.env.PLAYWRIGHT_EXECUTABLE
const browser = await chromium.launch(exe ? { executablePath: exe } : {})
const page = await browser.newPage()
const svg = (radius, scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="#C6F432"/><g transform="translate(32 32) scale(${scale}) translate(-12 -12)" fill="none" stroke="#0B0F0D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18 10 6l4 9 3-5 3 8"/></g></svg>`
writeFileSync("public/favicon.svg", svg(14, 2))
const icons = [["favicon-32", 32, 14, 2.2], ["apple-touch-icon", 180, 0, 2], ["icon-192", 192, 14, 2], ["icon-512", 512, 14, 2], ["icon-maskable-192", 192, 0, 1.6], ["icon-maskable-512", 512, 0, 1.6]]
for (const [name, size, radius, scale] of icons) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body{margin:0}svg{width:${size}px;height:${size}px;display:block}</style>${svg(radius, scale)}`)
  await page.screenshot({ path: `public/${name}.png`, omitBackground: true })
}
const social = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: "en-US", reducedMotion: "reduce" })
await social.goto("http://localhost:4173/")
await social.waitForSelector(".plan")
await social.screenshot({ path: "public/og-image.png" })
await browser.close()

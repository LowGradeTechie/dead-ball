import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

// Run with the Vite development server already listening on port 5173.
const base = 'http://127.0.0.1:5173'
await mkdir('.test-output', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text())
  })
  page.on('pageerror', console.log)

  async function snap(name, scale = 1100) {
    await page.evaluate(() => document.fonts.ready)
    const pic = await page.screenshot({ animations: 'disabled' })
    await sharp(pic)
      .resize({ width: scale, withoutEnlargement: true })
      .png()
      .toFile('.test-output/' + name + '.png')
  }

  for (const mobile of [false, true]) {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 })
    await page.goto(base)
    await snap(mobile ? 'phone' : 'hero', 1440)
    if (process.argv.includes('quick')) break
    for (const [name, selector] of [
      [mobile ? 'details' : 'facts', '.facts'],
      [mobile ? 'flow' : 'how', '#how'],
      [mobile ? 'form' : 'register', '#register'],
      [mobile ? 'phone-footer' : 'footer', 'footer'],
    ]) {
      await page.locator(selector).evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
      await snap(name)
    }
    for (const [route, ready] of [['team', '#lookup'], ['bracket', '#tree .match']]) {
      await page.goto(base + '/' + route)
      await page.waitForSelector(ready)
      await snap((mobile ? 'phone-' : '') + route, 1300)
    }
  }
} finally {
  await browser.close()
}

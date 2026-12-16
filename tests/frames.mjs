import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
mkdirSync('.test-output', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
page.on('pageerror', console.log)
await page.addInitScript(() => {
  const raf = window.requestAnimationFrame.bind(window)
  window.tick = 0
  window.requestAnimationFrame = (cb) => raf(() => cb(500 + window.tick))
})
await page.goto('http://127.0.0.1:5173')
await page.waitForSelector('#orb canvas')
await page.waitForTimeout(400)
const imgs = []
for (const time of [0, 530, 650, 970, 1350, 1570, 1690, 1820, 2070, 2400, 2900, 3400]) {
  await page.evaluate((t) => (window.tick = t), time)
  await page.waitForTimeout(160)
  const buf = await sharp(await page.screenshot())
    .resize(470)
    .png()
    .toBuffer()
  imgs.push({ input: buf, top: Math.floor(imgs.length / 3) * 294, left: (imgs.length % 3) * 470 })
}
await sharp({ create: { width: 1410, height: 1176, channels: 3, background: 'black' } })
  .composite(imgs)
  .png()
  .toFile('.test-output/kick.png')
await browser.close()

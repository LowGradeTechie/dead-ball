import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
mkdirSync('.test-output', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) console.log(m.text())
})
page.on('pageerror', console.log)
const base = 'http://127.0.0.1:5173'
await page.goto(base)
await page.waitForTimeout(1200)
async function snap(name, scale = 1100) {
  await page.waitForTimeout(300)
  const pic = await page.screenshot()
  await sharp(pic)
    .resize({ width: scale, withoutEnlargement: true })
    .png()
    .toFile('.test-output/' + name + '.png')
}
await snap('hero', 1440)
if (process.argv.includes('quick')) {
  await browser.close()
  process.exit(0)
}
console.log(await page.locator('#orb').innerHTML())
if (process.argv.includes('bake')) {
  const imgs = await page.evaluate(async () => {
    const { createBall } = await import('/src/leather.js')
    const node = document.createElement('div')
    const draw = await createBall(node, 720)
    return [0, 1, 2, 3].map((i) => {
      draw(0, 0, 0, i, 0)
      return node.firstChild.toDataURL().split(',')[1]
    })
  })
  await sharp(Buffer.from(imgs[0], 'base64'))
    .resize(96)
    .webp({ quality: 94 })
    .toFile('.test-output/mark.webp')
  for (const [i, data] of imgs.entries())
    await sharp(Buffer.from(data, 'base64'))
      .webp({ quality: 93 })
      .toFile('.test-output/still-' + i + '.webp')
}
for (const [name, selector] of [
  ['facts', '.facts'],
  ['how', '#how'],
  ['register', '#register'],
]) {
  await page.locator(selector).evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await snap(name)
}
await page.setViewportSize({ width: 390, height: 844 })
await page.evaluate(() => window.scrollTo(0, 0))
await snap('phone')
for (const [name, selector] of [
  ['details', '.facts'],
  ['flow', '#how'],
  ['form', '#register'],
]) {
  await page.locator(selector).evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await snap(name)
}
await page.setViewportSize({ width: 1440, height: 900 })
for (const route of ['team', 'bracket']) {
  await page.goto(base + '/' + route)
  await snap(route, 1300)
}
await browser.close()

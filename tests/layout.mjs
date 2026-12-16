import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'

// Run with the Vite development server already listening on port 5173.
const sizes = [
  [360, 740],
  [844, 390],
  [390, 844],
  [768, 1024],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
]
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const failures = []

async function checkHero(page) {
  await page.goto('http://127.0.0.1:5173/')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => {
    const orb = document.querySelector('#orb')
    const surface = orb?.querySelector('canvas:not([hidden]), img')
    if (!surface?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
    if (surface instanceof HTMLImageElement && !surface.naturalWidth) return false
    if (!orb.style.transform || !surface.width || !surface.height) return false
    const rect = surface.getBoundingClientRect()
    return rect.width > 0 && rect.bottom > 0 && rect.top < innerHeight
  })
  // Let the first painted frame reach the compositor before measuring the hero.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  return page.evaluate(() => {
    const issues = []
    for (const [selector, min] of [
      ['.hero-cta .btn', 2],
      ['.slogan', 1],
      ['nav a', 2],
    ]) {
      const items = document.querySelectorAll(selector)
      if (items.length < min) issues.push(selector + ' missing')
      items.forEach((el, i) => {
        const r = el.getBoundingClientRect()
        const name = selector + '[' + i + ']'
        if (
          !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
          !r.width ||
          !r.height
        )
          issues.push(name + ' hidden')
        else if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
          issues.push(name + ' outside viewport: ' + [r.left, r.top, r.right, r.bottom].map(Math.round))
        else if (
          el.matches('a,button') &&
          !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        )
          issues.push(name + ' blocked at its center')
      })
    }
    return issues
  })
}

async function checkDock(page, section) {
  await page
    .locator(section)
    .evaluate((el) =>
      window.scrollTo({ top: scrollY + el.getBoundingClientRect().top, behavior: 'instant' }),
    )
  const offset = (section) => {
    const dock = document.querySelector(section + ' .dock')?.getBoundingClientRect()
    const ball = document.querySelector('#orb')?.getBoundingClientRect()
    if (!dock?.width || !dock.height || !ball?.width || !ball.height) return 'Missing ball or dock'
    const dx = ball.left + ball.width / 2 - (dock.left + dock.width / 2)
    const dy = ball.top + ball.height / 2 - (dock.top + dock.height / 2)
    return Math.hypot(dx, dy) <= 4 ? '' : 'Ball offset in px: ' + [dx, dy].map(Math.round)
  }
  // Allow scroll-linked interpolation to settle even on a software renderer.
  const deadline = Date.now() + 2500
  let issue
  do {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
    issue = await page.evaluate(offset, section)
  } while (issue && Date.now() < deadline)
  return issue ? [issue] : []
}

try {
  for (const [width, height] of sizes) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'no-preference' })
    page.setDefaultTimeout(10000)
    for (const section of ['.hero', '.facts', '#how', '#register']) {
      const key = width + 'x' + height + '-' + section.slice(1)
      const issues = await (section === '.hero' ? checkHero(page) : checkDock(page, section)).catch(
        (err) => [err.message],
      )
      if (issues.length) {
        const path = '.test-output/layout-' + key + '.png'
        await mkdir('.test-output', { recursive: true })
        await page.screenshot({ path })
        failures.push(path + ' — ' + issues.join(', '))
      } else console.log('Passed', key)
    }
    await page.close()
  }
} finally {
  await browser.close()
}
if (failures.length) {
  console.error(failures.join('\n'))
  process.exitCode = 1
}

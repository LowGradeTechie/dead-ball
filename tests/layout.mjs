import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Run with the Vite development server already listening on port 5173.
const sizes = [
  [320, 568],
  [360, 740],
  [844, 390],
  [390, 844],
  [680, 770],
  [768, 1024],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [3440, 1440],
]
const sections = {
  hero: [
    ['nav a', 2],
    ['#title', 1],
    ['.kicker', 1],
    ['.slogan', 1],
    ['.hero-cta a[href="#register"]', 1],
    ['nav a[href="/team"]', 1],
    ['.matchline .stat', 4],
    ['.down', 1],
  ],
  facts: [
    ['.facts h2', 1],
    ['.table dt', 6],
    ['.table dd', 12],
  ],
  how: [
    ['#how h2', 1],
    ['.flow ol li', 3],
  ],
  register: [
    ['#register h2', 1],
    ['.slots em', 1],
    ['#reg-form input[required]', 5],
    ['#reg-form input[name=player]', 7],
    ['#reg-form [data-add]', 1],
    ['#reg-form [type=submit]', 1],
  ],
}

async function checkSection(page, selectors) {
  for (const [selector, min] of selectors) {
    const items = await page.locator(selector).all()
    assert(items.length >= min, selector + ' missing')
    for (const [i, item] of items.entries()) {
      const name = selector + '[' + i + ']'
      // In landscape the stats and some controls may require normal vertical scrolling.
      await item.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
      const accessible = await item.evaluate(async (el) => {
        // Let any scroll-triggered entrances start before checking their end position.
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        // Table cells move with their row. Include the owning animation before measuring.
        const animations = []
        for (let node = el; node; node = node.parentElement) {
          animations.push(...node.getAnimations().filter((a) =>
            a.timeline === document.timeline && a.effect.getTiming().iterations !== Infinity,
          ))
        }
        await Promise.all(animations.map((a) => a.finished))
        const r = el.getBoundingClientRect()
        if (
          !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
          r.width <= 1 || r.height <= 1
        ) return 'hidden'
        if (r.left < -1 || r.right > innerWidth + 1 || r.bottom <= 0 || r.top >= innerHeight)
          return 'outside viewport: ' + [r.left, r.top, r.right, r.bottom].map(Math.round)
        if (
          el.matches('a, button, input') &&
          !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        ) return 'blocked at its center'
        return ''
      })
      assert.equal(accessible, '', name + ' ' + accessible)
    }
  }
}

const browser = await chromium.launch({ channel: 'chrome' })
const failures = []
try {
  for (const [width, height] of sizes) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'no-preference' })
    page.setDefaultTimeout(10000)
    await page.goto('http://127.0.0.1:5173/')
    await page.evaluate(() => document.fonts.ready)
    for (const [name, selectors] of Object.entries(sections)) {
      const key = width + 'x' + height + '-' + name
      try {
        if (name === 'hero') {
          const action = await page.locator('.hero-cta').boundingBox()
          assert(action.y + action.height <= height, 'Registration must be visible on arrival')
          assert(await page.locator('.slogan').evaluate(el => {
            const line = parseFloat(getComputedStyle(el).lineHeight)
            return Math.abs(el.offsetHeight - 2 * line) < 2
          }), 'Slogan should occupy two lines')
        }
        await checkSection(page, selectors)
        console.log('Passed', key)
      } catch (err) {
        const path = '.test-output/layout-' + key + '.png'
        await mkdir('.test-output', { recursive: true })
        await page.screenshot({ path })
        failures.push(path + ' — ' + err.message)
      }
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

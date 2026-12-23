import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const server = await preview({ preview: { host: '127.0.0.1', port: 4178 } })
const root = server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome' })
const problems = []
const normalize = (s) => s.replace(/[.\s]/g, '').toLowerCase()

// A partial repaint used to leave a thin red copy of the previous glyph widths.
// At the baseline every painted pixel should join the letter immediately above.
async function checkBaseline(page) {
  const box = await page.locator('.word').last().boundingBox()
  const width = Math.ceil(box.width)
  const pixels = await sharp(await page.screenshot())
    .extract({ left: Math.floor(box.x), top: Math.floor(box.y + box.height) - 3, width, height: 5 })
    .extractChannel('red').raw().toBuffer()
  for (let y = 1; y < 5; y++) {
    for (let x = 4; x < width - 4; x++) {
      if (pixels[y * width + x] < 24) continue
      const above = (y - 1) * width + x
      assert(pixels.subarray(above - 4, above + 5).some(r => r > 14), 'Stray red line below BALL')
    }
  }
}

async function assertDarkTextOnly(page) {
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark')
  assert.doesNotMatch(await page.locator('body').textContent(), /[↗↓]/, 'Avoid platform emoji arrows')
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(
    'body, header, footer, .stage, .matchline, .page, section, form, .panel, input, .ticket, .match',
  )].filter(el => {
    const [r,g,b] = getComputedStyle(el).backgroundColor.match(/\d+/g).map(Number)
    return Math.max(r, g, b) > 65
  }).map(el => el.id || el.className || el.tagName)), [])
  assert.equal(await page.locator('img, picture, svg, canvas, video, [role="img"]').count(), 0)
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('body,body *')]
    .filter(el => getComputedStyle(el).backgroundImage !== 'none')
    .map(el => el.tagName)), [])
}

async function setup(width, height, reducedMotion = 'reduce') {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion })
  p.setDefaultTimeout(6500)
  p.on('pageerror', (err) => problems.push(String(err)))
  p.on('request', (request) => {
    if (request.resourceType() === 'image') problems.push('Image request ' + request.url().slice(0, 120))
  })
  await p.addInitScript(() => {
    // An entrance may finish before load on a slow connection.
    window.titleAnimated = false
    document.addEventListener('animationstart', (event) => {
      if (event.target.matches('#title, #title *')) window.titleAnimated = true
    })
  })
  return p
}
try {
  const page = await setup(1366, 768, 'no-preference')
  const $ = (s) => page.locator(s)
  await page.goto(root)
  assert.equal(await $('#boot, #replay, #orb, .ball-zone, .dock').count(), 0)
  assert.equal(normalize(await $('#title').textContent()), 'deadball')
  assert.equal(normalize(await $('.slogan').textContent()), 'onekickallglory')
  for (const link of ['.hero a[href="#register"]', 'nav a[href="/team"]']) {
    assert(
      await $(link).evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(x + width / 2, y + height / 2))
      }),
      link + ' should accept clicks immediately',
    )
  }
  assert.equal(await $('.closed-card:visible').count(), 0)
  assert(await $('#reg-form').isVisible())
  await assertDarkTextOnly(page)
  await page.waitForFunction(() => window.titleAnimated)

  // With the original font loaded, the two rows trade width while their outer edges stay put.
  await page.evaluate(() => document.fonts.ready)
  const widths = () => $('.word').evaluateAll(rows => rows.map(row =>
    Array.from(row.children, letter => letter.getBoundingClientRect().width)))
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.word > span')].every(el => el.style.fontVariationSettings === '"wdth" 100'))
  const rest = await widths()
  await $('.lockup').hover({ position: { x: 94, y: 108 } })
  await page.waitForFunction(width =>
    document.querySelector('.word > span').getBoundingClientRect().width > width + 18, rest[0][0])
  const stretched = await widths()
  for (const [i, row] of stretched.entries()) {
    assert(row[0] > rest[i][0] && row[3] < rest[i][3])
    const sum = values => values.reduce((total, n) => total + n, 0)
    assert(Math.abs(sum(row) - sum(rest[i])) < 2, 'Letter motion changed the row width')
  }
  await checkBaseline(page)
  await $('.reg-cta').hover({ position: { x: 16, y: 16 } })
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.reg-cta')).transform !== 'none')
  await page.mouse.move(0, 0)
  const opacity = await $('#title').evaluate((el) => Number(getComputedStyle(el).opacity))
  await page.evaluate(() => window.scrollTo({ top: innerHeight * 0.5, behavior: 'instant' }))
  await page.waitForFunction(
    (initial) => Number(getComputedStyle(document.querySelector('#title')).opacity) < initial,
    opacity,
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await $('.lockup').hover({ position: { x: 94, y: 108 } })
  assert.deepEqual(await widths(), rest, 'Reduced motion should restore and hold the original widths')
  await $('.reg-cta').click()
  await page.waitForURL(root + '#register')
  await $('#reg-form button[type=submit]').click()
  assert.equal(await $('.err:not(:empty)').count(), 5)
  const team = {
    team_name: 'Preview FC',
    captain: 'Test Captain',
    vice_captain: 'Second Player',
    phone: '+91 90000 00001',
    vice_phone: '9000000002',
  }
  for (const [name, value] of Object.entries(team)) await $('#reg-form [name=' + name + ']').fill(value)
  assert.equal(await $('[name=player]').count(), 7)
  for (let i = 0; i < 6; i++) await $('[data-add]').click()
  assert(await $('[data-add]').isHidden())
  for (let i = 0; i < 13; i++)
    await $('[name=player]')
      .nth(i)
      .fill('Test ' + (i + 3))
  assert.equal(await $('[data-count]').textContent(), '15 players')
  await $('#reg-form button[type=submit]').click()
  await $('#new-banner').waitFor()
  const id = await $('#t-id').textContent()
  assert.match(id, /^DB-[A-Z0-9]{5}$/)
  assert.equal(await $('#sq-view li').count(), 15)
  await $('#sq-edit').click()
  await $('#sq-fields input').last().fill('')
  await $('#sq-form [type=submit]').click()
  await $('#sq-edit').waitFor()
  assert.equal(await $('#sq-view li').count(), 14)
  await $('#switch').click()
  await $('[name=ref]').fill('preview fc')
  await $('#lookup-form [name=phone]').fill(team.phone)
  await $('#lookup-form button').click()
  await $('#t-id').waitFor()
  assert.equal(await $('#t-id').textContent(), id)
  assert(await $('#new-banner').isHidden())
  assert.equal(await $('#p-upi').textContent(), 'UPI details coming soon')
  await assertDarkTextOnly(page)
  await $('#pay-form button').click()
  assert.equal(await $('#pay-form .err:not(:empty)').count(), 2)
  await $('[name=utr]').fill('1234 5678 9012')
  await $('[name=proof]').setInputFiles({
    name: 'test-proof.png',
    mimeType: 'image/png',
    buffer: await $('[name=utr]').screenshot(),
  })
  await page.waitForFunction(() => document.querySelector('#drop-hint').textContent.includes('test-proof.png'))
  await assertDarkTextOnly(page)
  await $('#pay-form button').click()
  await $('#state-submitted').waitFor()
  await page.reload()
  await $('#state-submitted').waitFor()
  await $('#replace').click()
  await $('#pay-form').waitFor()

  // Changing teams must not carry an unfinished proof or edited roster across.
  await $('[name=utr]').fill('555555555555')
  await $('[name=proof]').setInputFiles({
    name: 'draft.png',
    mimeType: 'image/png',
    buffer: await $('[name=utr]').screenshot(),
  })
  await page.waitForFunction(() => document.querySelector('#drop-hint').textContent.includes('draft.png'))
  await $('#sq-edit').click()
  await $('#sq-fields input').first().fill('Unsaved change')
  await $('#switch').click()
  assert.equal(await $('[name=utr]').inputValue(), '')
  assert.equal(await $('[name=proof]').inputValue(), '')
  assert(!((await $('#drop-hint').textContent()).includes('draft.png')))
  assert(await $('#sq-form').isHidden())
  await page.goto(root)
  await page.waitForFunction(() => document.querySelector('[data-slots-left]').textContent === '8')
  assert.deepEqual(await $('[data-slots-left]').allTextContents(), ['8', '8', '8'])
  assert.equal(await $('.meter .available').count(), 8)
  console.log(
    'Passed: validation, 9+6, ticket, roster, lookup, local test proof, saved session, slot count',
  )
  const phone = await setup(375, 812)
  await phone.goto(root)
  await assertDarkTextOnly(phone)
  assert.equal(await phone.evaluate(() => window.titleAnimated), false)
  assert.equal(
    await phone.locator('#title').evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  )
  await phone.locator('.down').click()
  await phone.waitForURL(root + '#details')
  for (const [selector, title] of [
    ['.facts h2', 'Details'],
    ['#how h2', 'How to get in'],
    ['#register h2', 'Register your team'],
  ]) {
    const heading = phone.locator(selector)
    await heading.scrollIntoViewIfNeeded()
    assert.equal(normalize(await heading.textContent()), normalize(title))
    assert(
      await heading.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return (
          r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight &&
          el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        )
      }),
      title + ' must be visible with reduced motion',
    )
  }
  await phone.goto(root + 'bracket')
  await phone.waitForSelector('.match')
  await assertDarkTextOnly(phone)
  assert.equal(await phone.locator('.match').count(), 11)
  assert.equal(await phone.locator('.level3 .side').last().textContent(), 'Winner of M10')
  assert(await phone.locator('.overflow').evaluate((e) => e.scrollWidth > e.clientWidth))
  for (const i of [3, 1, 2, 0]) {
    const button = phone.locator('.rounds button').nth(i)
    await button.click()
    await phone.waitForFunction(index =>
      document.querySelectorAll('.rounds button')[index].getAttribute('aria-current') === 'step', i)
    const offset = await phone.locator('#round-' + i).evaluate(el =>
      el.getBoundingClientRect().left - document.querySelector('.overflow').getBoundingClientRect().left)
    assert(Math.abs(offset) < 1, 'Round must snap into view')
  }
  for (const width of [320, 390, 680, 768, 820, 1200, 1280]) {
    await phone.setViewportSize({ width, height: 770 })
    for (const route of ['', 'team', 'bracket']) {
      await phone.goto(root + route)
      await phone.waitForSelector(route === 'team' ? '#lookup' : route ? '#tree .match' : '.slogan')
      await phone.evaluate(() => document.fonts.ready)
      await assertDarkTextOnly(phone)
      if (route === '') {
        const maker = phone.locator('footer .maker')
        assert.match(await maker.innerText(), /made by\s+Snithik Reddy/i)
        const profile = maker.locator('a').and(maker.getByRole('link', { name: /instagram/i }))
        assert.equal(await profile.getAttribute('href'), 'https://www.instagram.com/low_grade_techie/')
        await profile.click({ trial: true })
        const box = await profile.boundingBox()
        const founders = await phone.locator('footer').getByText('Founders', { exact: true }).boundingBox()
        assert(box.y >= founders.y + founders.height, 'Maker credit belongs below Founders')
        assert(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= phone.viewportSize().height,
          'Instagram link outside viewport at ' + width)
      }
      assert(
        await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow at ' + width + ' on /' + route,
      )
    }
  }
  await page.goto(root + 'bracket')
  await $('.match').first().focus()
  assert.deepEqual(await $('.in-path .match-id').allTextContents(), ['M1', 'M5', 'M9', 'M11'])
  await $('.match').nth(3).hover()
  assert.deepEqual(await $('.in-path .match-id').allTextContents(), ['M4', 'M8', 'M10', 'M11'])
  await page.mouse.move(0, 0)
  assert.deepEqual(await $('.in-path .match-id').allTextContents(), ['M1', 'M5', 'M9', 'M11'])
  console.log('Passed: variable lettering, fixed row widths, round controls and knockout paths')
  for (let i = 0; i < 8; i++) {
    const r = await page.request.post(root + 'api/register', {
      data: { ...team, team_name: 'Test ' + i, phone: '900000001' + i, players: [] },
    })
    assert(r.ok())
  }
  await page.goto(root)
  await page.waitForSelector('.closed-card.full')
  assert(await page.locator('.reg-cta').isHidden())
  assert(await page.locator('.closed-card.closed').isHidden())
  assert(await page.locator('#reg-form').isHidden())
  assert.equal(await page.locator('.slots em').textContent(), '0')
  assert.equal(await $('.meter .available').count(), 0)
  assert(await $('.reg-status').isVisible())
  await page.route('**/api/availability', (route) =>
    route.fulfill({ json: { reg: 'closed', slots: 1 } }),
  )
  await page.reload()
  await page.waitForSelector('.closed-card.closed')
  assert(await page.locator('#reg-form').isHidden())
  assert(await page.locator('.closed-card.full').isHidden())
  assert(await page.locator('.reg-cta').isHidden())
  console.log('Passed: full and closed registration states')
  assert.deepEqual(problems, [])
  console.log('Passed: image-free dark UI, motion, reduced motion, section titles, 11-match draw, page widths, no page exceptions')
} finally {
  await browser.close()
  await server.close()
}

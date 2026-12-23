import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const server = await preview({ preview: { host: '127.0.0.1', port: 4178 } })
const root = server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const problems = []
async function setup(width, height, noGL = false) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(6500)
  p.on('pageerror', (err) => problems.push(String(err)))
  if (noGL)
    await p.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (id, ...args) {
        return id.includes('webgl') ? null : original.call(this, id, ...args)
      }
    })
  return p
}
try {
  const page = await setup(1366, 768)
  const $ = (s) => page.locator(s)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(root)
  await $('#orb canvas').waitFor()
  assert.equal(await $('#boot, #replay').count(), 0)
  assert(
    await $('#stadium').evaluate((img) =>
      [img, img.closest('.field')].some((el) => el && getComputedStyle(el).filter.includes('grayscale(1)')),
    ),
    'The stadium must be monochrome',
  )
  for (const link of ['.hero a[href="#register"]', '.hero a[href="/team"]']) {
    assert(
      await $(link).evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(x + width / 2, y + height / 2))
      }),
      link + ' should accept clicks immediately',
    )
  }
  const heading = $('#how').getByRole('heading', { name: 'How to get in', exact: true })
  assert(await heading.evaluate((el) => el.getBoundingClientRect().width <= 1))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await $('.reg-cta').click()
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
  assert(await $('.qr-note').isVisible())
  await $('#pay-form button').click()
  assert.equal(await $('#pay-form .err:not(:empty)').count(), 2)
  await $('[name=utr]').fill('1234 5678 9012')
  await $('[name=proof]').setInputFiles('public/still-1.webp')
  await $('#preview').waitFor()
  await $('#pay-form button').click()
  await $('#state-submitted').waitFor()
  await page.reload()
  await $('#state-submitted').waitFor()
  await $('#replace').click()
  await $('#pay-form').waitFor()
  await page.goto(root)
  await page.waitForFunction(() => document.querySelector('[data-slots-left]').textContent === '8')
  console.log(
    'Passed: validation, 9+6, ticket, roster, lookup, local test proof, saved session, slot count',
  )
  const phone = await setup(375, 812, true)
  await phone.goto(root)
  await phone.waitForSelector('#orb img')
  for (const [i, section] of ['.hero', '.facts', '#how', '#register'].entries()) {
    await phone.locator(section).evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await phone.waitForFunction((n) => {
      const img = document.querySelector('#orb img')
      return img.src.includes('still-' + n) && img.naturalWidth > 0
    }, i)
  }
  await phone.goto(root + 'bracket')
  await phone.waitForSelector('.match')
  assert.equal(await phone.locator('.match').count(), 11)
  assert.equal(await phone.locator('.level3 .side').last().textContent(), 'Winner of M10')
  assert(await phone.locator('.overflow').evaluate((e) => e.scrollWidth > e.clientWidth))
  for (const width of [320, 390, 768, 820, 1280]) {
    await phone.setViewportSize({ width, height: 770 })
    for (const route of ['', 'team', 'bracket']) {
      await phone.goto(root + route)
      await phone.waitForSelector(route === 'team' ? '#lookup' : route ? '#tree .match' : '#orb img')
      assert(
        await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow at ' + width + ' on /' + route,
      )
    }
  }
  await page.goto(root + 'bracket')
  for (let i = 0; i < 8; i++) {
    const r = await page.request.post(root + 'api/register', {
      data: { ...team, team_name: 'Test ' + i, phone: '900000001' + i, players: [] },
    })
    assert(r.ok())
  }
  await page.goto(root)
  await page.waitForSelector('.closed-card.full')
  assert(await page.locator('.reg-cta').isHidden())
  assert.equal(await page.locator('.slots em').textContent(), '0')
  await page.route('**/api/availability', (route) =>
    route.fulfill({ json: { reg: 'closed', slots: 1 } }),
  )
  await page.reload()
  await page.waitForSelector('.closed-card.closed')
  assert(await page.locator('#reg-form').isHidden())
  console.log('Passed: full and closed registration states')
  assert.deepEqual(problems, [])
  console.log('Passed: WebGL fallback, 11-match draw, page widths, no page exceptions')
} finally {
  await browser.close()
  await server.close()
}

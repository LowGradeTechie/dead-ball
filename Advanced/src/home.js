import { DB } from './common.js'
;(() => {
  const form = document.getElementById('reg-form')
  if (!form) return
  const alertBox = document.getElementById('reg-alert')
  const btn = form.querySelector('button[type="submit"]')
  const squad = DB.squad(document.getElementById('reg-squad'))
  const mobile = (v) => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    alertBox.textContent = ''
    const data = Object.fromEntries(new FormData(form))
    delete data.player
    const fields = {}
    if (!data.team_name.trim()) fields.team_name = 'Enter a team name.'
    if (!data.captain.trim()) fields.captain = 'Enter the captain’s name.'
    const digits = mobile(data.phone)
    if (!/^[6-9]\d{9}$/.test(digits)) fields.phone = 'Enter a 10-digit Indian mobile number.'
    if (!data.vice_captain.trim()) fields.vice_captain = 'Enter the vice-captain’s name.'
    const viceDigits = mobile(data.vice_phone)
    if (!/^[6-9]\d{9}$/.test(viceDigits)) fields.vice_phone = 'Enter a 10-digit Indian mobile number.'
    else if (viceDigits === digits) fields.vice_phone = 'Use a different number from the captain’s.'
    DB.showErrors(form, fields)
    if (Object.keys(fields).length) return

    DB.busy(btn, true, 'Registering…')
    const res = await DB.api('/api/register', {
      json: { ...data, phone: digits, vice_phone: viceDigits, players: squad.values() },
    })
    DB.busy(btn, false)
    if (!res.ok) {
      alertBox.textContent = res.data.error
      DB.showErrors(form, res.data.fields || {})
      if (res.status === 409 && /slots/.test(res.data.error)) {
        document.body.dataset.reg = 'full'
        document.querySelectorAll('[data-slots-left]').forEach((el) => (el.textContent = 0))
      }
      return
    }
    DB.save(res.data.id, res.data.phone)
    location.href = `/team?id=${encodeURIComponent(res.data.id)}&new=1`
  })
})()
function availability() {
  fetch('/api/availability', { cache: 'no-store' })
    .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null))
    .then((data) => {
      if (!data) return
      if (['open', 'full', 'closed'].includes(data.reg)) document.body.dataset.reg = data.reg
      if (Number.isInteger(data.slots))
        document.querySelectorAll('[data-slots-left]').forEach((el) => (el.textContent = data.slots))
    })
    .catch(() => {})
}
if (import.meta.env.DEV || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
  window.addEventListener('pageshow', availability)

const meter = document.querySelector('.meter')
const left = document.querySelector('.slots em')
for (let i = 0; i < 12; i++) meter.append(document.createElement('span'))
function capacity() {
  const n = Number(left.textContent)
  Array.from(meter.children).forEach((slot, i) => slot.classList.toggle('available', i < n))
}
new MutationObserver(capacity).observe(left, { childList: true })
capacity()

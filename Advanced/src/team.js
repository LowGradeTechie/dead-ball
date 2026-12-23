import { DB } from './common.js'
;(() => {
  const $ = (id) => document.getElementById(id)
  const params = new URLSearchParams(location.search)
  const MAX_UPLOAD = 1_300_000
  let current = null // { team, pay }
  let proofBlob = null

  /* ---------- lookup ---------- */

  const lookupForm = $('lookup-form')

  function showLookup(prefillId) {
    $('loading').hidden = true
    $('view').hidden = true
    $('lookup').hidden = false
    if (prefillId) lookupForm.ref.value = prefillId
    ;(prefillId ? lookupForm.phone : lookupForm.ref).focus()
  }

  async function fetchTeam(ref, phone) {
    return DB.api('/api/lookup', { json: { ref, phone } })
  }

  lookupForm.addEventListener('submit', async (e) => {
    e.preventDefault()
    $('lookup-alert').textContent = ''
    const ref = lookupForm.ref.value.trim()
    const phone = lookupForm.phone.value.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')
    const fields = {}
    if (!ref) fields.ref = 'Enter your registration ID or team name.'
    if (!/^[6-9]\d{9}$/.test(phone)) fields.phone = 'Enter the 10-digit number used to register.'
    DB.showErrors(lookupForm, fields)
    if (Object.keys(fields).length) return
    const btn = lookupForm.querySelector('button[type="submit"]')
    DB.busy(btn, true, 'Looking up…')
    const res = await fetchTeam(ref, phone)
    DB.busy(btn, false)
    if (!res.ok) {
      $('lookup-alert').textContent = res.data.error
      return
    }
    DB.save(res.data.team.id, phone)
    history.replaceState(null, '', `/team?id=${encodeURIComponent(res.data.team.id)}`)
    render(res.data)
  })

  /* ---------- view ---------- */

  const STATUS_TEXT = {
    unpaid: 'Unpaid',
    submitted: 'Under review',
    verified: 'Verified',
    rejected: 'Not matched',
  }

  function render(data) {
    current = data
    const { team, pay } = data
    $('loading').hidden = true
    $('lookup').hidden = true
    $('view').hidden = false
    $('new-banner').hidden = params.get('new') !== '1'

    $('t-id').textContent = team.id
    $('t-stub').textContent = team.id
    $('t-team').textContent = team.team_name
    $('t-captain').textContent = team.captain
    $('t-phone').textContent = `+91 ${team.phone.slice(0, 5)} ${team.phone.slice(5)}`
    const st = $('t-status')
    st.className = `status ${team.pay_status}`
    st.textContent = STATUS_TEXT[team.pay_status]

    $('state-verified').hidden = team.pay_status !== 'verified'
    $('state-submitted').hidden = team.pay_status !== 'submitted'
    $('rejected-alert').hidden = team.pay_status !== 'rejected'
    $('pay').hidden = team.pay_status === 'verified' || team.pay_status === 'submitted'
    if (team.pay_status === 'submitted') {
      $('submitted-line').textContent = `UTR ${team.utr} sent ${DB.when(team.paid_at)}.`
    }
    renderPay(team, pay)
    renderSquad(team)
  }

  /* ---------- squad ---------- */

  const sqForm = $('sq-form')
  const sqEditor = DB.squad($('sq-fields'))

  function renderSquad(team) {
    const rows = [
      [team.captain, 'C'],
      ...(team.vice_captain ? [[team.vice_captain, 'VC']] : []),
      ...team.players.map((n) => [n, '']),
    ]
    const n = rows.length
    const missing = team.squad_min - n
    $('sq-count').textContent = missing > 0 ? `${n} of ${team.squad_min}` : `${n} players`
    $('sq-count').classList.toggle('short', missing > 0)
    $('sq-line').textContent =
      missing > 0
        ? `Name ${missing} more to field a full ${team.squad_min}. Up to ${team.squad_max} with subs.`
        : `Full side named. Up to ${team.squad_max} with subs.`
    $('sq-view').textContent = ''
    $('sq-view').append(
      ...rows.map(([name, tag]) => {
        const li = document.createElement('li')
        li.textContent = name
        if (tag) {
          const role = tag === 'C' ? 'captain' : 'vice-captain'
          const b = document.createElement('b')
          b.className = 'squad-tag'
          b.textContent = tag
          b.title = role
          b.setAttribute('aria-hidden', 'true')
          const sr = document.createElement('span')
          sr.className = 'sr-only'
          sr.textContent = `, ${role}`
          li.append(' ', b, sr)
        }
        return li
      }),
    )
    $('sq-edit').textContent = missing > 0 ? 'Add players' : 'Edit squad'
    if (sqForm.hidden) sqEditor.set(team.players)
  }

  function closeSquad() {
    sqForm.hidden = true
    $('sq-edit').hidden = false
    $('sq-alert').textContent = ''
    DB.showErrors(sqForm, {})
    sqEditor.set(current.team.players)
  }

  $('sq-edit').addEventListener('click', () => {
    sqForm.hidden = false
    $('sq-edit').hidden = true
    const empty = [...sqForm.querySelectorAll('.squad-list input')].find((i) => !i.value)
    ;(empty || sqForm.querySelector('.squad-list input')).focus()
  })
  $('sq-cancel').addEventListener('click', closeSquad)

  sqForm.addEventListener('submit', async (e) => {
    e.preventDefault()
    $('sq-alert').textContent = ''
    DB.showErrors(sqForm, {})
    const session = DB.load()
    const btn = sqForm.querySelector('button[type="submit"]')
    DB.busy(btn, true, 'Saving…')
    const res = await DB.api('/api/squad', {
      json: {
        id: current.team.id,
        phone: (session && session.phone) || current.team.phone,
        players: sqEditor.values(),
      },
    })
    DB.busy(btn, false)
    if (!res.ok) {
      $('sq-alert').textContent = res.data.error
      DB.showErrors(sqForm, res.data.fields || {})
      return
    }
    current = res.data
    closeSquad()
    renderSquad(res.data.team)
    $('sq-line').textContent = `Saved. ${$('sq-line').textContent}`
  })

  // pay.mode: 'vpa' (QR + deep link), 'number' (pay to a UPI-linked mobile, no QR), or null (not set up yet).
  function renderPay(team, pay) {
    const byNumber = pay.mode === 'number'
    const qr = $('qr')
    qr.hidden = byNumber
    $('how-number').hidden = !byNumber
    if (!byNumber) {
      qr.textContent = ''
      if (pay.ready && pay.qr) {
        const img = new Image()
        img.alt = ''
        img.src = 'data:image/svg+xml,' + encodeURIComponent(pay.qr)
        qr.append(img)
      }
      qr.classList.toggle('placeholder', !pay.ready)
      if (!pay.ready) {
        const note = document.createElement('span')
        note.className = 'qr-note'
        note.textContent = 'UPI details coming soon'
        qr.appendChild(note)
      }
      qr.setAttribute('role', 'img')
      qr.setAttribute(
        'aria-label',
        pay.ready ? `UPI QR code to pay ₹${pay.fee}` : 'UPI QR code, not available yet',
      )
    }

    $('p-amount').textContent = `₹${pay.fee.toLocaleString('en-IN')}`
    $('p-upi-label').textContent = byNumber ? 'UPI number' : 'UPI ID'
    $('p-upi').textContent = !pay.ready
      ? 'organiser@upi'
      : byNumber
        ? pay.upi_number.replace(/^(\d{5})(\d{5})$/, '$1 $2')
        : pay.upi_id
    $('p-upi').classList.toggle('blur', !pay.ready)
    // Only show a payee name the organisers actually gave; the app shows the real one.
    $('p-name-row').hidden = pay.ready && !pay.upi_name
    $('p-name').textContent = pay.ready ? pay.upi_name || '' : 'Coming soon'
    $('how-check').hidden = !(byNumber && pay.upi_name)
    $('how-name').textContent = pay.upi_name || ''
    $('p-note').textContent = `DEADBALL ${team.id}`
    $('copy-upi').hidden = !pay.ready
    const open = $('open-upi')
    open.hidden = !(pay.link && /Android|iPhone|iPad/i.test(navigator.userAgent))
    if (/^upi:\/\/pay\?/i.test(pay.link)) open.href = pay.link
    else open.hidden = true
  }

  $('copy-id').addEventListener('click', (e) => current && DB.copy(current.team.id, e.currentTarget))
  $('copy-upi').addEventListener('click', (e) => {
    const target = current && (current.pay.upi_id || current.pay.upi_number)
    if (target) DB.copy(target, e.currentTarget)
  })
  $('switch').addEventListener('click', () => {
    DB.forget()
    history.replaceState(null, '', '/team')
    params.delete('new')
    lookupForm.reset()
    showLookup('')
  })
  $('replace').addEventListener('click', () => {
    $('state-submitted').hidden = true
    $('pay').hidden = false
    payForm.utr.focus()
  })

  /* ---------- payment proof ---------- */

  const payForm = $('pay-form')
  const drop = $('drop')
  const fileInput = payForm.proof

  async function compress(file) {
    let bitmap
    try {
      bitmap = await createImageBitmap(file)
    } catch {
      // Browser can't decode it (e.g. HEIC on Chrome). Send as-is if it is already small and web-safe.
      if (/^image\/(jpeg|png|webp)$/.test(file.type) && file.size <= MAX_UPLOAD) return file
      throw new Error('Couldn’t read that image. Take a normal screenshot (JPG or PNG) and try again.')
    }
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close && bitmap.close()
    for (const q of [0.82, 0.7, 0.55, 0.4]) {
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q))
      if (blob && blob.size <= MAX_UPLOAD) return blob
    }
    throw new Error('That image is too large. Crop it and try again.')
  }

  async function pick(file) {
    proofBlob = null
    DB.showErrors(payForm, {})
    if (!file) return
    $('drop-label').textContent = 'Preparing…'
    try {
      proofBlob = await compress(file)
    } catch (err) {
      $('drop-label').textContent = 'Tap to choose a screenshot'
      DB.showErrors(payForm, { proof: err.message })
      return
    }
    let img = $('preview')
    if (!img) {
      img = document.createElement('img')
      img.id = 'preview'
      img.alt = 'Selected payment screenshot'
      drop.insertBefore(img, $('drop-label'))
    }
    if (img.src) URL.revokeObjectURL(img.src)
    img.src = URL.createObjectURL(proofBlob)
    $('drop-label').textContent = 'Tap to change'
    $('drop-hint').textContent = `${file.name} · ${Math.round(proofBlob.size / 1024)} KB`
  }

  fileInput.addEventListener('change', () => pick(fileInput.files[0]))
  ;['dragenter', 'dragover'].forEach((t) =>
    drop.addEventListener(t, (e) => {
      e.preventDefault()
      drop.classList.add('drag')
    }),
  )
  ;['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('drag')))
  drop.addEventListener('drop', (e) => {
    e.preventDefault()
    const f = e.dataTransfer.files[0]
    if (f) pick(f)
  })

  payForm.addEventListener('submit', async (e) => {
    e.preventDefault()
    $('pay-alert').textContent = ''
    const utr = payForm.utr.value.replace(/\s+/g, '')
    const fields = {}
    if (!/^\d{12}$/.test(utr)) fields.utr = 'The UTR is 12 digits. Copy it from your UPI app.'
    if (!proofBlob) fields.proof = 'Attach the payment screenshot.'
    DB.showErrors(payForm, fields)
    if (Object.keys(fields).length) return

    const session = DB.load()
    const fd = new FormData()
    fd.set('id', current.team.id)
    fd.set('phone', (session && session.phone) || current.team.phone)
    fd.set('utr', utr)
    fd.set('proof', proofBlob, 'proof.jpg')

    const btn = payForm.querySelector('button[type="submit"]')
    DB.busy(btn, true, 'Uploading…')
    const res = await DB.api('/api/payment', { form: fd })
    DB.busy(btn, false)
    if (!res.ok) {
      $('pay-alert').textContent = res.data.error
      DB.showErrors(payForm, res.data.fields || {})
      return
    }
    params.delete('new')
    history.replaceState(null, '', '/team?id=' + encodeURIComponent(current.team.id))
    render(res.data)
    $('state-submitted').scrollIntoView({ block: 'start' })
  })

  /* ---------- boot ---------- */

  ;(async () => {
    const urlId = (params.get('id') || '').toUpperCase()
    const session = DB.load()
    if (session && session.id && session.phone && (!urlId || urlId === session.id)) {
      const res = await fetchTeam(session.id, session.phone)
      if (res.ok) {
        if (!urlId) history.replaceState(null, '', `/team?id=${encodeURIComponent(session.id)}`)
        return render(res.data)
      }
      if (res.status === 404) DB.forget()
    }
    showLookup(urlId)
  })()
})()

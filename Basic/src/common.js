// Shared helpers. Loaded before each page script.
export const DB = (() => {
  const SESSION_KEY = 'deadball.team'

  async function api(path, opts = {}) {
    const init = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' }
    if (opts.json !== undefined) {
      init.method = opts.method || 'POST'
      init.headers['Content-Type'] = 'application/json'
      init.body = JSON.stringify(opts.json)
    } else if (opts.form) {
      init.method = 'POST'
      init.body = opts.form
    }
    let res
    try {
      res = await fetch(path, init)
    } catch {
      return {
        ok: false,
        status: 0,
        data: { error: 'No connection. Check your internet and try again.' },
      }
    }
    let data = {}
    try {
      data = await res.json()
    } catch {
      return { ok: false, status: 502, data: { error: 'Request failed (502).' } }
    }
    if (!res.ok && !data.error) data.error = `Request failed (${res.status}).`
    return { ok: res.ok, status: res.status, data }
  }

  function showErrors(form, fields = {}) {
    form.querySelectorAll('[data-err]').forEach((el) => {
      const name = el.dataset.err
      el.textContent = fields[name] || ''
      const input = form.querySelector(`[name="${name}"]`)
      const target = input && input.type === 'file' ? input.closest('.dropzone') : input
      if (target) target.setAttribute('aria-invalid', fields[name] ? 'true' : 'false')
    })
    const first = Object.keys(fields)[0]
    if (first) {
      const el = form.querySelector(`[name="${first}"]`)
      if (el) el.focus()
    }
  }

  // Editing a field clears its own error; the rest stay until the next submit.
  document.addEventListener('input', (e) => {
    const input = e.target
    const form = input.form
    if (!form || !input.name) return
    const key = input.closest('.squad') ? 'players' : input.name
    const err = form.querySelector(`[data-err="${key}"]`)
    if (!err || !err.textContent) return
    err.textContent = ''
    input.setAttribute('aria-invalid', 'false')
  })

  function busy(btn, on, label) {
    if (on) {
      btn.dataset.label = btn.textContent
      btn.textContent = label || 'Working…'
      btn.setAttribute('aria-busy', 'true')
      btn.disabled = true
    } else {
      btn.textContent = btn.dataset.label || btn.textContent
      btn.removeAttribute('aria-busy')
      btn.disabled = false
    }
  }

  function save(id, phone) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ id, phone }))
    } catch {
      /* private mode: ID stays on screen */
    }
  }
  function load() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
    } catch {
      return null
    }
  }
  function forget() {
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch {
      /* nothing stored */
    }
  }

  async function copy(text, btn) {
    try {
      await navigator.clipboard.writeText(text)
      const old = btn.textContent
      btn.textContent = 'Copied'
      btn.classList.add('copy-ok')
      setTimeout(() => {
        btn.textContent = old
        btn.classList.remove('copy-ok')
      }, 1600)
    } catch {
      window.prompt('Copy this:', text)
    }
  }

  const fmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
  const when = (ms) => (ms ? fmt.format(new Date(ms)) : '')

  // Player rows for everyone except the captain and vice-captain (players 1 and 2).
  // Starts with enough rows for a full 9; "Add a sub" adds more up to the squad cap.
  const SQUAD_MIN = 9
  const SQUAD_MAX = 15
  function squad(root, names = []) {
    const list = root.querySelector('.squad-list')
    const add = root.querySelector('[data-add]')
    const count = root.querySelector('[data-count]')
    const inputs = () => [...list.querySelectorAll('input')]
    const values = () =>
      inputs()
        .map((i) => i.value.trim())
        .filter(Boolean)

    function row(value = '') {
      const n = list.children.length + 3
      const input = Object.assign(document.createElement('input'), {
        className: 'input',
        name: 'player',
        maxLength: 60,
        autocomplete: 'off',
        value,
        placeholder: n > SQUAD_MIN ? 'Sub' : '',
      })
      input.setAttribute('aria-label', `Player ${n}`)
      const no = Object.assign(document.createElement('span'), {
        className: 'squad-no',
        textContent: String(n),
      })
      no.setAttribute('aria-hidden', 'true')
      const li = document.createElement('li')
      li.append(no, input)
      list.append(li)
      return input
    }

    function sync() {
      const n = values().length + 2
      count.textContent = n < SQUAD_MIN ? `${n} of ${SQUAD_MIN}` : `${n} players`
      count.classList.toggle('short', n < SQUAD_MIN)
      add.hidden = list.children.length >= SQUAD_MAX - 2
    }

    function set(next) {
      list.textContent = ''
      const want = Math.min(SQUAD_MAX - 2, Math.max(SQUAD_MIN - 2, next.length))
      for (let i = 0; i < want; i++) row(next[i] || '')
      sync()
    }

    list.addEventListener('input', sync)
    add.addEventListener('click', () => {
      row().focus()
      sync()
    })
    set(names)
    return { values, set, min: SQUAD_MIN }
  }

  return { api, showErrors, busy, save, load, forget, copy, when, squad }
})()

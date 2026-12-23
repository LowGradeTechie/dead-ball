import { DB } from './common.js'

const tree = document.getElementById('tree')
const viewport = document.querySelector('.overflow')
const controls = document.querySelector('.rounds')
const compact = matchMedia('(max-width: 1199px)')
const rounds = [
  ['Round 1', [1, 2, 3, 4]],
  ['Quarter-finals', [5, 6, 7, 8]],
  ['Semi-finals', [9, 10]],
  ['Final', [11]],
]
const games = new Map()
const next = new Map()
let focused
const name = (t) => t?.team_name || t?.name || (typeof t === 'string' ? t : '')

function element(tag, cls, content = '') {
  const node = document.createElement(tag)
  node.className = cls
  node.textContent = content
  return node
}

function trace(id) {
  games.forEach((game) => game.classList.remove('in-path'))
  if (compact.matches) return
  while (id) {
    games.get(id).classList.add('in-path')
    id = next.get(id)
  }
}

function makeGame(id, match) {
  const game = element('div', 'game')
  games.set(id, game)
  const box = element('div', 'match')
  box.setAttribute('role', 'group')
  box.setAttribute('aria-label', 'Match ' + id)
  box.append(element('b', 'match-id', 'M' + id))

  // The first four seeds enter at M5–8 against a round one winner.
  const previous = id <= 4 ? [0, 0] : id <= 8 ? [0, id - 4] : [2 * id - 13, 2 * id - 12]
  previous.forEach((n, j) => {
    if (n) next.set(n, id)
    const team = name(j ? (match.b ?? match.team_b) : (match.a ?? match.team_a))
    const fallback = n ? 'Winner of M' + n : 'To be drawn'
    const side = element('div', team ? 'side' : 'side pending')
    side.append(element('span', '', team || fallback))
    const score = j ? match.score_b : match.score_a
    if (score != null) side.append(element('b', '', score))
    box.append(side)
  })

  box.addEventListener('focus', () => {
    focused = id
    trace(id)
  })
  box.addEventListener('blur', () => {
    focused = undefined
    trace()
  })
  box.addEventListener('pointerenter', () => trace(id))
  box.addEventListener('pointerleave', () => trace(focused))
  game.append(box)
  return game
}

function setupRounds() {
  const buttons = [...controls.children]
  const animate = matchMedia('(prefers-reduced-motion: no-preference)')
  let current
  function sync() {
    const index = Math.round(viewport.scrollLeft / viewport.clientWidth)
    if (current === index || !buttons[index]) return
    buttons[current]?.removeAttribute('aria-current')
    buttons[index].setAttribute('aria-current', 'step')
    current = index
  }
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      viewport.scrollTo({
        left: index * viewport.clientWidth,
        behavior: animate.matches ? 'smooth' : 'instant',
      })
    })
  })
  viewport.addEventListener('scroll', sync, { passive: true })
  function layout() {
    trace()
    viewport.tabIndex = compact.matches ? 0 : -1
    tree.querySelectorAll('.match').forEach((box) => {
      if (compact.matches) box.removeAttribute('tabindex')
      else box.tabIndex = 0
    })
    sync()
  }
  compact.addEventListener('change', layout)
  layout()
}

function render(data = {}) {
  const draw = data.published && !data.placeholder
  document.getElementById('loading').hidden = true
  document.getElementById('bracket-placeholder').hidden = !!draw
  const updated = document.getElementById('bracket-updated')
  const timestamp = data.updated_at || data.updatedAt
  if (draw && timestamp) {
    updated.hidden = false
    updated.textContent = 'Updated ' + DB.when(timestamp)
  }
  const matchList = draw ? Object.values(data.matches || {}) : []
  rounds.forEach(([title, ids], level) => {
    const round = element('div', 'draw-round level' + level)
    round.id = 'round-' + level
    round.setAttribute('role', 'group')
    round.setAttribute('aria-label', title)
    const button = element('button', '', title)
    button.setAttribute('aria-controls', round.id)
    controls.append(button)

    // The same rounds read left to right on phones and mirror around M11 on desktop.
    ids.forEach((id, index) => {
      const right = index >= ids.length / 2
      const col = right ? 7 - level : level + 1
      if (index === 0 || index === ids.length / 2) {
        const heading = element('h2', 'round', title)
        heading.style.gridColumn = col
        if (right) heading.setAttribute('aria-hidden', 'true')
        round.append(heading)
      }
      const match = matchList.find((m) => String(m.id ?? m.no).replace(/^M/, '') === String(id))
      const game = makeGame(id, match || {})
      game.style.setProperty('--column', col)
      if (right) game.classList.add('right')
      if (ids.length === 4 && index % 2) game.classList.add('lower')
      if (level === 3) {
        const winner = element('div', 'champion', 'Champion')
        winner.append(element('div', '', name(data.champion) || 'To be decided'))
        game.append(winner)
      }
      round.append(game)
    })
    tree.append(round)
  })
  setupRounds()
}

DB.api('/api/bracket').then((r) => render(r.ok ? r.data : {}))

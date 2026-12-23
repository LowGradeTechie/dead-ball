import { DB } from './common.js'
const tree = document.getElementById('tree')
function element(tag, cls, content = '') {
  const node = document.createElement(tag)
  node.className = cls
  node.textContent = content
  return node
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
  const rounds = ['Round 1', 'Quarter-finals', 'Semi-finals', 'Final']
  const name = (t) => t?.team_name || t?.name || (typeof t === 'string' ? t : '')
  const columns = [[1, 2], [5, 6], [9], [11], [10], [7, 8], [3, 4]]
  columns.forEach((matches, i) => {
    const level = Math.min(i, 6 - i)
    const col = element('div', 'column ' + (i > 3 ? 'right' : 'left') + ' level' + level)
    col.append(element('b', 'round', rounds[level]))
    const games = element('div', 'games')
    if (i === 3) {
      const winner = element('div', 'champion', 'Champion')
      winner.append(element('div', '', name(data.champion) || 'To be decided'))
      games.append(winner)
    }
    for (const id of matches) {
      const m = matchList.find((m) => String(m.id ?? m.no).replace(/^M/, '') === String(id)) || {}
      const box = element('div', 'match')
      box.append(element('b', 'match-id', 'M' + id))
      const previous = id <= 4 ? [0, 0] : id <= 8 ? [0, id - 4] : [2 * id - 13, 2 * id - 12]
      previous.forEach((n, j) => {
        const team = j ? (m.b ?? m.team_b) : (m.a ?? m.team_a)
        const fallback = n ? 'Winner of M' + n : 'To be drawn'
        const line = element('div', name(team) ? 'side' : 'side pending', name(team) || fallback)
        const score = j ? m.score_b : m.score_a
        if (score != null) line.append(element('b', '', score))
        box.append(line)
      })
      games.append(box)
    }
    col.append(games)
    tree.append(col)
  })
}
DB.api('/api/bracket').then((r) => render(r.ok ? r.data : {}))

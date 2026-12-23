import { randomBytes } from 'node:crypto'

// Local Vite development and preview only. Never bundled into dist.
export function localApi() {
  const teams = new Map()
  const available = () => Math.max(0, 9 - teams.size)
  const status = () => ({
    slots: available(),
    reg: process.env.REG_CLOSED ? 'closed' : available() ? 'open' : 'full',
  })
  return async function handle(req, res, path) {
    function send(data, code = 200) {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(data))
    }
    if (path === '/api/availability') return send(status())
    if (path === '/api/bracket') return send({ placeholder: true, published: false, champion: null })
    if (
      req.method !== 'POST' ||
      (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
    )
      return send({ error: 'Bad origin.' }, 403)
    try {
      let size = 0
      const parts = []
      for await (const b of req) {
        if ((size += b.length) > 1400000)
          return send({ error: 'That image is too large. Crop it and try again.' }, 413)
        parts.push(b)
      }
      const body = Buffer.concat(parts)
      const payment = path === '/api/payment'
      const data = payment
        ? Object.fromEntries(
            await new Response(body, {
              headers: { 'Content-Type': req.headers['content-type'] },
            }).formData(),
          )
        : JSON.parse(body)
      const { phone, players } = data
      const validPlayers =
        Array.isArray(players) &&
        players.length <= 13 &&
        players.every((n) => typeof n === 'string' && n.length <= 60)
      const norm = (s) => String(s).trim().toLowerCase()
      if (path === '/api/register') {
        if (status().reg !== 'open') return send({ error: 'All 12 slots taken' }, 409)
        if (
          !validPlayers ||
          ![phone, data.vice_phone].every((n) => /^[6-9]\d{9}$/.test(n)) ||
          phone === data.vice_phone ||
          !['team_name', 'captain', 'vice_captain'].every(
            (k) =>
              typeof data[k] === 'string' &&
              data[k].trim() &&
              data[k].length <= (k === 'team_name' ? 40 : 60),
          )
        )
          return send({ error: 'Request failed (400).' }, 400)
        if ([...teams.values()].some((t) => norm(t.team_name) === norm(data.team_name)))
          return send({ error: 'Team name already registered.' }, 409)
        const id = 'DB-' + randomBytes(3).toString('hex').slice(0, 5).toUpperCase()
        teams.set(id, {
          id,
          phone,
          team_name: data.team_name.trim(),
          captain: data.captain.trim(),
          vice_captain: data.vice_captain.trim(),
          players,
          squad_min: 9,
          squad_max: 15,
          pay_status: 'unpaid',
          utr: null,
          paid_at: null,
        })
        return send({ id, phone }, 201)
      }
      const t =
        path === '/api/lookup'
          ? [...teams.values()].find(
              (t) => t.phone === phone && [norm(t.id), norm(t.team_name)].includes(norm(data.ref)),
            )
          : teams.get(data.id)
      if (!t || t.phone !== phone) return send({ error: 'Registration not found.' }, 404)
      if (path === '/api/squad' && validPlayers) t.players = players
      else if (
        payment &&
        /^\d{12}$/.test(data.utr) &&
        data.proof?.size > 0 &&
        data.proof.size <= 1300000
      ) {
        Object.assign(t, { pay_status: 'submitted', utr: data.utr, paid_at: Date.now() })
      } else if (path !== '/api/lookup') return send({ error: 'Request failed (400).' }, 400)
      send({ team: t, pay: { ready: false, fee: 4000, mode: null } })
    } catch {
      send({ error: 'Request failed (400).' }, 400)
    }
  }
}

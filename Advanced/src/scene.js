import { createBall } from './leather.js'
import { pitch } from './pitch.js'

const $ = (s) => document.querySelector(s)
const orb = $('#orb'),
  hero = $('.hero'),
  field = $('.field')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const stage = pitch()
const clamp = (v) => Math.min(1, Math.max(0, v))
const ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v))
const lerp = (a, b, u) => a + (b - a) * u
const mobile = () => innerWidth < 801
const zone = $('.ball-zone')
const spin = { pointer: null, x: 0, y: 0, yaw: 0, pitch: 0 }
function allowTurning() {
  zone.addEventListener('pointerdown', (e) => {
    if (motion.matches || !e.isPrimary || e.button !== 0) return
    zone.setPointerCapture(e.pointerId)
    spin.pointer = e.pointerId
    spin.x = e.clientX
    spin.y = e.clientY
  })
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== spin.pointer) return
    spin.yaw += ((e.clientX - spin.x) * 4) / d
    spin.pitch = Math.max(-1.24, Math.min(1.24, spin.pitch + ((e.clientY - spin.y) * 2.8) / d))
    spin.x = e.clientX
    spin.y = e.clientY
    request()
  })
  zone.addEventListener('lostpointercapture', () => {
    spin.pointer = null
    // Take the shortest way back to the front after a full turn.
    spin.yaw = Math.atan2(Math.sin(spin.yaw), Math.cos(spin.yaw))
    request()
  })
}

let w,
  h,
  d,
  targets,
  howEdge,
  registerEdge,
  draw,
  raf,
  prev = 0,
  lastAir = 0,
  light = 0,
  slow = 0
function measure() {
  w = hero.clientWidth
  h = hero.clientHeight
  const rect = zone.getBoundingClientRect()
  howEdge = $('#how').getBoundingClientRect().top + scrollY
  registerEdge = $('#register').getBoundingClientRect().top + scrollY
  d = rect.width
  stage.resize(w, h)
  targets = [
    { x: rect.left + rect.width / 2, y: rect.top + scrollY + rect.height / 2, d },
    ...Array.from(document.querySelectorAll('.dock'), (el) => {
      const rect = el.getBoundingClientRect()
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + scrollY + rect.height / 2,
        d: Math.min(rect.width, rect.height),
      }
    }),
  ]
  request()
}
function request() {
  if (!raf && draw && !document.hidden) raf = requestAnimationFrame(render)
}
function render(now) {
  raf = null
  const y = Math.max(0, scrollY)
  const progress = ease(y / (h * 0.66))
  const time = now * 0.001
  field.style.opacity = 1 - ease(y / (h * 0.61))
  hero.classList.toggle('passed', y >= h * 0.4)
  hero.style.setProperty('--show', 1 - ease(y / (h * 0.4)))
  if (y > targets[3].y + targets[3].d * 0.55) {
    orb.hidden = true
    return
  }
  orb.hidden = false
  const ball = { ...targets[0], rx: 0, ry: 0, rz: 0 }
  if (y < h * 0.65 && now - lastAir > (slow > 12 ? 49 : 31)) {
    stage.atmosphere(motion.matches ? 0 : time)
    lastAir = now
  }
  const view = innerHeight
  const howStart = Math.max(h + 0.01, targets[1].y - view * 0.21)
  const howEnd = Math.min(howEdge - 2, Math.max(howStart + 100, targets[2].y - view * 0.48))
  const registerStart = Math.max(howEdge + 2, targets[2].y - view * 0.22)
  const registerEnd = Math.min(registerEdge - 2, targets[3].y - view * 0.53)
  const how = ease((y - howStart) / Math.max(1, howEnd - howStart))
  const register = ease((y - registerStart) / Math.max(1, registerEnd - registerStart))
  let step = progress + how + register
  if (motion.matches) step = Math.round(step)
  const part = Math.min(2, Math.floor(step)),
    u = step - part
  if (y > 0) {
    const a = targets[part],
      b = targets[part + 1]
    const blend = part === 0 && !mobile() ? 1 - (1 - u) ** 2 : u
    const arc = Math.sin(Math.PI * u)
    ball.x = lerp(a.x, b.x, blend)
    ball.y = lerp(a.y, b.y, u)
    ball.d = lerp(a.d, b.d, u) * (1 - arc * (part === 1 ? 0.63 : 0.21))
    ball.rx = 2 * Math.PI * (1 - (1 - u) ** 2.4)
    ball.ry = (part === 1 ? -1 : 1) * arc * 0.7
    ball.rz = -0.3 * arc
    // Cross between columns along the section edge, clear of the table and entry steps.
    if (part === 1 && !mobile()) {
      ball.x = lerp(a.x, b.x, ease((u - 0.26) / 0.48))
      ball.y = u < 0.5 ? lerp(a.y, howEdge, 1 - (1 - 2 * u) ** 2) : lerp(howEdge, b.y, (2 * u - 1) ** 2)
      ball.d *= 1 - 0.27 * arc
    }
    if (part > 0 && mobile()) {
      // Narrow layouts take the ball around the outer edge of the text.
      ball.x += w * 0.97 * Math.min(1, arc * 1.9)
      ball.y = lerp(a.y, b.y, ease(u))
    }
  }
  if (!motion.matches) {
    const breath = 1 - progress
    if (spin.pointer === null) {
      const decay = Math.exp(-Math.min(now - prev, 90) / 180)
      spin.yaw *= decay
      spin.pitch *= decay
    }
    ball.ry += breath * spin.yaw
    ball.rx += breath * spin.pitch
    ball.ry += breath * (Math.sin(time * 0.74) * 0.094 + light * 0.084)
    ball.rx += breath * Math.sin(time * 0.61) * 0.054
    ball.rz += breath * Math.sin(time * 0.56) * 0.043
    ball.y += breath * 4 * Math.sin(time * 1.5)
  }
  ball.rz += 0.235 * (1 - progress)
  const { x, y: top, d: size, rx, ry, rz } = ball
  orb.style.transform =
    'translate3d(' + (x - size / 2) + 'px,' + (top - size / 2) + 'px,0) scale(' + size / 512 + ')'
  // Bring the mark back into view before reshaping its letters.
  const engraving = part + ease((u - 0.53) / 0.42)
  draw(rx, ry, rz, engraving, light * 0.22)
  if (!hero.classList.contains('ready')) hero.classList.add('ready')
  if (prev && now - prev > 47 && now - prev < 180 && ++slow === 13) stage.throttle()
  prev = now
  if (y < h * 0.66 && !motion.matches) {
    if (slow > 12) setTimeout(request, 32)
    else request()
  }
}

async function init() {
  measure()
  await document.fonts.load('400 100px Anton').catch(() => {})
  draw = await createBall(orb, Math.max(490, d))
  allowTurning()
  measure()
  window.addEventListener('resize', measure)
  window.addEventListener('scroll', request, { passive: true })
  document.addEventListener('visibilitychange', request)
  hero.addEventListener('pointermove', (e) => {
    light = (e.clientX / w - 0.5) * 2
  })
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measure)
    observer.observe($('#main'))
    observer.observe(zone)
  }
  motion.addEventListener?.('change', request)
  request()
}
init().catch((err) => {
  console.error(err)
})

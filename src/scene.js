import { createBall } from './leather.js'
import { pitch } from './pitch.js'

const $ = (s) => document.querySelector(s)
const orb = $('#orb'),
  hero = $('.hero'),
  field = $('.field')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const stage = pitch()
const end = 2.91
const clamp = (v) => Math.min(1, Math.max(0, v))
const ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v))
const lerp = (a, b, u) => a + (b - a) * u
const replay = $('#replay')
const mobile = () => innerWidth < 801
let w,
  h,
  d,
  targets,
  draw,
  start,
  raf,
  prev = 0,
  lastAir = 0,
  light = 0,
  slow = 0
let complete = motion.matches || !!location.hash || !!scrollY
function measure() {
  w = hero.clientWidth
  h = hero.clientHeight
  d = Math.min(w * 0.81, h * 0.49, w <= 600 ? h * 0.72 - 174 : Infinity)
  stage.resize(w, h)
  targets = [
    { x: w / 2, y: 0.36 * h, d },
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
  if (!start) start = now
  const y = Math.max(0, scrollY)
  if (y > 0 || motion.matches) complete = true
  let t = complete ? end : Math.min(end, (now - start) * 0.001)
  if (t >= end && !complete) complete = true
  const progress = ease(y / (h * 0.66))
  const time = now * 0.001
  hero.classList.toggle('arrived', t >= 2.4)
  field.style.opacity = 1 - ease(y / (h * 0.61))
  hero.classList.toggle('passed', y >= h * 0.4)
  const copy = $('.hero-copy')
  copy.style.setProperty('--show', 1 - ease(y / (h * 0.4)))
  if (y > targets[3].y + targets[3].d * 0.55) {
    orb.hidden = true
    return
  }
  orb.hidden = false
  let ball = stage.frame(t, d)
  if (y < h * 0.65 && now - lastAir > (slow > 12 ? 49 : 31)) {
    stage.atmosphere(motion.matches ? 0 : time, t)
    lastAir = now
  }
  const view = innerHeight
  const howStart = Math.max(h + 0.01, targets[1].y - view * 0.21)
  const howEnd = Math.max(howStart + 100, targets[2].y - view * 0.48)
  const registerStart = Math.max(howEnd + 20, targets[2].y - view * 0.22)
  const registerEnd = targets[3].y - view * 0.53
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
    if (part === 1 && !mobile()) ball.y += arc * h * 0.04
    if (part > 0 && mobile()) ball.x += arc * w * 0.61
  }
  if (t === end && !motion.matches) {
    const breath = (1 - progress) * ease((now - start - 2800) / 400)
    ball.ry += breath * (Math.sin(time * 0.74) * 0.094 + light * 0.084)
    ball.rx += breath * Math.sin(time * 0.61) * 0.054
    ball.rz += breath * Math.sin(time * 0.56) * 0.043
    ball.y += breath * 4 * Math.sin(time * 1.5)
  }
  const { x, y: top, d: size, rx, ry, rz } = ball
  orb.style.transform =
    'translate3d(' + (x - size / 2) + 'px,' + (top - size / 2) + 'px,0) scale(' + size / 512 + ')'
  // Bring the mark back into view before reshaping its letters.
  const engraving = part + ease((u - 0.53) / 0.42)
  draw(rx, ry, rz, engraving, light * 0.22)
  if (complete && prev && now - prev > 47 && now - prev < 180 && ++slow === 13) stage.throttle()
  prev = now
  if (y < h * 0.66 && !motion.matches) {
    if (slow > 12 && complete) setTimeout(request, 32)
    else request()
  }
}
function play() {
  start = 0
  complete = false
  hero.classList.remove('arrived')
  request()
}

async function init() {
  measure()
  await Promise.all(
    [document.fonts.load('400 100px Anton'), $('#stadium').decode?.(), $('#boot').decode?.()]
      .filter(Boolean)
      .map((p) => p.catch(() => {})),
  )
  draw = await createBall(orb, Math.max(490, d))
  measure()
  replay.addEventListener('click', play)
  window.addEventListener('resize', measure)
  window.addEventListener('scroll', request, { passive: true })
  document.addEventListener('visibilitychange', request)
  hero.addEventListener('pointermove', (e) => {
    light = (e.clientX / w - 0.5) * 2
  })
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe($('#main'))
  motion.addEventListener?.('change', request)
  request()
}
init().catch((err) => {
  console.error(err)
  hero.classList.add('arrived')
})

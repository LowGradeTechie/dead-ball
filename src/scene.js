const motion = matchMedia('(prefers-reduced-motion: reduce)')
const stage = document.querySelector('.stage')
const lockup = document.querySelector('.lockup')
const title = document.getElementById('title')
const words = Array.from(title.children, word => Array.from(word.children))

// Each row has four equal changes of advance per width-axis unit.
// Exchange width between the letters, preserving the edges of each row.
let frame = 0
let visible = false
let focus = null
let lastFrame = 0
// Start with the leading letters wide, then release them as the rows meet.
let expansion = motion.matches ? [0, 0, 0, 0] : [48, -8, -20, -20]

function request() {
  if (!frame && visible && !motion.matches) frame = requestAnimationFrame(render)
}

function render(time) {
  frame = 0
  if (!visible || motion.matches) return
  const elapsed = lastFrame ? Math.min(42, time - lastFrame) : 16
  lastFrame = time
  const ease = 1 - Math.exp(-elapsed / 96)
  const { top, height } = stage.getBoundingClientRect()
  const progress = Math.min(1, Math.max(0, -top / height))
  // Without a pointing device, scrolling passes the emphasis across the row.
  const center = focus ?? (progress * 5)
  const pressure = focus === null ? .75 * Math.sin(progress * Math.PI) : 1
  const weight = expansion.map((_, i) => pressure * Math.exp(-((i - center) ** 2) * 1.85))
  const average = weight.reduce((a, b) => a + b, 0) / weight.length
  let settling = false
  expansion = expansion.map((x, i) => {
    const next = (weight[i] - average) * 72
    if (Math.abs(next - x) < .08) return next
    settling = true
    return x + (next - x) * ease
  })
  title.style.opacity = 1 - progress ** 2
  for (let row = 0; row < 2; row++) {
    const sign = row === 0 ? 1 : -1
    const line = title.children[row]
    line.style.transform = 'translateX(' + sign * progress ** 2 * 14 + '%)'
    words[row].forEach((letter, i) => {
      const width = 100 + expansion[i]
      letter.style.fontVariationSettings = '"wdth" ' + width.toFixed(2)
    })
  }
  if (settling) request()
  else lastFrame = 0
}

function point(event) {
  if (motion.matches || !event.isPrimary) return
  const { left, width } = lockup.getBoundingClientRect()
  focus = Math.min(3, Math.max(0, (event.clientX - left) * 4 / width - .5))
  request()
}
function release() {
  focus = null
  request()
}
lockup.addEventListener('pointermove', point)
lockup.addEventListener('pointerdown', point)
lockup.addEventListener('pointerleave', release)
lockup.addEventListener('pointercancel', release)
lockup.addEventListener('pointerup', (event) => {
  if (event.pointerType !== 'mouse') release()
})
window.addEventListener('scroll', request, { passive: true })
window.addEventListener('resize', request)
motion.addEventListener('change', () => {
  if (!motion.matches) return request()
  cancelAnimationFrame(frame)
  frame = 0
  focus = null
  lastFrame = 0
  expansion.fill(0)
  title.removeAttribute('style')
  title.querySelectorAll('span').forEach(el => el.removeAttribute('style'))
})

const visibility = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (target === stage) {
      visible = isIntersecting
      request()
    } else if (isIntersecting) {
      visibility.unobserve(target)
      target.classList.add('in-view')
    }
  }
})
visibility.observe(stage)
document.querySelectorAll('.facts h2, .table > div, .flow h2, .flow ol, .intro h2, .credits')
  .forEach((el) => visibility.observe(el))

// On phones each step has its own line. Wait for it to scroll into view.
const steps = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) entry.target.classList.remove('pulse')
    else if (entry.intersectionRatio >= .2) entry.target.classList.add('pulse')
  }
}, { threshold: [0, .2] })
document.querySelectorAll('.flow li').forEach((step) => steps.observe(step))

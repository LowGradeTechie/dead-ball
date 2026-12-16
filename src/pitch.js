const clamp = (t) => Math.min(1, Math.max(0, t))
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const mix = (a, b, t) => a + (b - a) * t
const byId = (id) => document.getElementById(id)

export function pitch() {
  const stadium = byId('stadium'),
    boot = byId('boot')
  const goal = byId('net'),
    wind = byId('wind')
  const shadow = document.querySelector('.shadow')
  const ctx = goal.getContext('2d'),
    air = wind.getContext('2d')
  let w,
    h,
    last,
    blades,
    quality = 1
  function resize(width, height) {
    w = width
    h = height
    last = -1
    const ratio = Math.min(1.5, devicePixelRatio)
    goal.width = w * ratio
    goal.height = h * ratio
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    wind.width = w
    wind.height = h
    blades = Array.from({ length: Math.min(2400, w * 1.5) }, () => {
      const y = Math.random()
      return [
        Math.random() * w,
        h * (0.624 + y * 0.39),
        h * (0.002 + 0.041 * y * y) * (0.35 + Math.random()),
        Math.random(),
      ]
    })
  }
  function goalView(t) {
    if (last === t) return
    last = t
    ctx.clearRect(0, 0, w, h)
    const fly = clamp((t - 0.53) / 1.16),
      bounce = clamp((t - 1.69) / 1.22)
    const approach = ease(fly),
      recede = 1 - (1 - bounce) ** 2.4
    const depth = mix(14.5 - 12.9 * fly, 9.15, recede)
    const f = Math.min(h * 0.99, w * 1.06)
    const impact = Math.sin(52 * (t - 1.69)) * Math.exp(-bounce * 18) * (t > 1.69 ? 1 : 0)
    const axis = mix(0.6 + 0.22 * approach, 0.604, recede) * h
    const offset = mix(0.02, 0.82, approach) * (1 - recede)
    const cy = mix(0.24 + (2.2 - (0.45 * h) / f) * approach, 0.27, recede)
    const point = (x, y, z = 0) => [
      w * 0.5 + (f * (x - offset)) / (depth + z),
      axis + (f * (cy - y)) / (depth + z),
    ]
    const top = (x, z = 0) => point(x, 2.44 + 0.023 * impact * Math.cos(x * 0.428) - 0.07 * z, z)
    const bottom = (x, z = 0) => point(x, 0, z)
    const half = 3.66
    const a = top(-half),
      b = top(half),
      c = bottom(-half),
      d = bottom(half)
    const line = (a, b) => {
      ctx.moveTo(...a)
      ctx.lineTo(...b)
    }
    ctx.beginPath()
    for (let i = 0; i <= 60; i++) {
      const x = (i / 30 - 1) * half
      const back = top(x, 1.55)
      line(top(x), back)
      line(back, bottom(x, 2.1))
    }
    for (let i = 0; i <= 20; i++) {
      const y = i / 20,
        z = 2.1 - y * 0.55
      line(point(-half, y * 2.33, z), point(half, y * 2.33, z))
      for (const edge of [-half, half]) line(point(edge, y * 2.44), point(edge, y * 2.33, z))
    }
    for (let i = 1; i < 13; i++) {
      const z = i / 13
      line(top(-half, z * 1.55), top(half, z * 1.55))
      for (const edge of [-half, half]) line(top(edge, z * 1.55), bottom(edge, z * 2.1))
    }
    ctx.strokeStyle = 'rgba(222,233,242,.42)'
    ctx.lineWidth = Math.max(0.54, (f * 0.005) / depth)
    ctx.stroke()
    const bar = (u, v, vertical) => {
      const thickness = Math.max(2, (0.097 * f) / depth)
      const [x, y] = u
      const dx = vertical ? thickness : 0,
        dy = vertical ? 0 : thickness
      const gradient = ctx.createLinearGradient(x - dx / 2, y - dy / 2, x + dx / 2, y + dy / 2)
      gradient.addColorStop(0, '#80909b')
      gradient.addColorStop(0.25, '#fafcff')
      gradient.addColorStop(0.64, '#c9cfd0')
      gradient.addColorStop(1, '#68747a')
      ctx.beginPath()
      line(u, v)
      ctx.strokeStyle = gradient
      ctx.lineWidth = thickness
      ctx.stroke()
    }
    bar(c, a, true)
    bar(d, b, true)
    bar([a[0] - (0.048 * f) / depth, a[1]], [b[0] + (0.048 * f) / depth, b[1]], false)
    const zoom = axis / h / 0.6
    stadium.style.transform = 'translateX(' + -offset * 3 + '%) scale(' + zoom + ')'
    goal.style.opacity = String(0.76 + 0.24 * approach * (1 - recede))
    goal.style.filter = t >= 2.91 ? 'blur(1.1px)' : 'none'
  }
  function atmosphere(s, t) {
    air.clearRect(0, 0, w, h)
    const moving = t > 0.53 && t < 2.91
    if (!moving) {
      for (let k = 0; k < 3; k++) {
        air.beginPath()
        for (let i = k; i < blades.length * quality; i += 3) {
          const [x, y, len, r] = blades[i]
          const sway =
            0.16 +
            0.36 * Math.sin(x * 0.015 + y * 0.03 - s * 3) +
            0.2 * Math.sin(s * 5 - x * 0.017) +
            r * 0.54
          air.moveTo(x, y)
          air.quadraticCurveTo(x + len * 0.08, y - len * 0.7, x + len * sway, y - len)
          air.lineTo(x + len * 0.11, y)
        }
        air.fillStyle = ['#87ad585c', '#122c14a6', '#b3d47941'][k]
        air.fill()
      }
    }
    // Fine streaks and specks lit by the two banks of stadium lights.
    for (let i = 0; i < 44; i++) {
      const fast = i < 10
      const x = ((s * (fast ? 0.18 : 0.038) * (1 + (i % 6) * 0.18) + i * 0.763) % 1) * 1.4 * w - 0.2 * w
      const y = (0.24 + 0.42 * ((i * 0.137) % 1) + 0.025 * Math.sin(s * 1.7 + i)) * h
      const len = fast ? w * (0.05 + 0.016 * (i % 7)) : 2.3
      air.beginPath()
      air.moveTo(x, y)
      air.quadraticCurveTo(x + len * 0.48, y - len * 0.06, x + len, y - len * 0.145)
      air.lineTo(x + len * 0.62, y - len * 0.081 + 1.1)
      air.fillStyle =
        'rgba(238,245,239,' + (fast ? 0.11 : 0.54) * (0.5 + 0.5 * Math.sin(s * 2 + i)) + ')'
      air.fill()
    }
    for (const at of [0.53, 1.69]) {
      const u = (t - at) * 2
      if (u <= 0 || u > 1) continue
      for (let j = 0; j < 76; j++) {
        const angle = j * 2.4,
          r = h * (0.09 + u * (0.17 + (0.6 * (j % 11)) / 11))
        const x = w * 0.5 + r * Math.cos(angle),
          y = h * (at < 1 ? 0.8 : 0.54) + r * Math.sin(angle) + u * u * h * 0.33
        air.fillStyle = at < 1 ? 'rgba(101,155,43,' + (1 - u) + ')' : 'rgba(240,248,255,' + (1 - u) + ')'
        air.fillRect(x, y, (1 - u) * 4, 2)
      }
    }
  }
  function frame(t, diameter) {
    goalView(t)
    const kick = clamp((t - 0.22) / 0.31)
    const follow = clamp((t - 0.53) / 0.36)
    const fly = clamp((t - 0.53) / 1.16)
    const rebound = clamp((t - 1.69) / 1.22)
    const settle = 1 - (1 - rebound) ** 2
    const size = mix(mix(0.32, 0.108, ease(fly * 1.5)) + 0.034 * fly ** 6, diameter / h, ease(rebound))
    const d = Math.min(size * h, w * 0.85)
    const x = w * (0.5 - 0.038 * Math.sin(fly * Math.PI) + 0.049 * Math.sin(rebound * Math.PI))
    const y = h * mix(0.65 - 0.108 * fly - 0.069 * Math.sin(fly * Math.PI), 0.36, settle)
    boot.hidden = t < 0.22 || t >= 0.89
    if (!boot.hidden) {
      const bootW = h * 0.62
      boot.style.width = bootW + 'px'
      boot.style.transform =
        'translate3d(' +
        (x + d * 0.32 + (1 - kick ** 2) * w * 0.68 - follow * w * 0.77) +
        'px,' +
        h * (-0.12 - 0.42 * follow) +
        'px,0) rotate(' +
        ((1 - kick) * -16 + follow * 46) +
        'deg)'
    }
    shadow.style.width = d * 1.1 + 'px'
    shadow.style.top = h * mix(0.811, 0.639, settle) + 'px'
    shadow.style.opacity = String(0.99 - 0.94 * ease(fly * 5) + 0.76 * settle)
    const roll = 2 * Math.PI
    const rest = 1 - ease((rebound - 0.68) / 0.32)
    const rx = -2.5 * roll * fly + (1.5 * roll + 0.85) * settle + roll - 0.85 * ease(rebound)
    const ry = 1.6 * (1 - fly) + Math.sin(fly * Math.PI) * 0.71 + Math.sin(Math.PI * rebound) * 0.94
    const rz = -0.21 * rest + 0.48 * Math.sin(fly * 3.14) + 0.26 * Math.sin(settle * 3.14)
    return { x, y, d, rx, ry, rz }
  }
  return {
    resize,
    frame,
    atmosphere,
    throttle() {
      quality = 0.48
    },
  }
}

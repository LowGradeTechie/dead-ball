const byId = (id) => document.getElementById(id)

export function pitch() {
  const goal = byId('net'),
    wind = byId('wind')
  const shadow = document.querySelector('.shadow')
  const ctx = goal.getContext('2d'),
    air = wind.getContext('2d')
  let w,
    h,
    blades,
    quality = 1
  function resize(width, height, diameter) {
    w = width
    h = height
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
    shadow.style.width = diameter * 1.1 + 'px'
    const depth = 9.15
    const f = Math.min(h * 0.99, w * 1.06)
    const axis = 0.604 * h
    const point = (x, y, z = 0) => [
      w * 0.5 + (f * x) / (depth + z),
      axis + (f * (0.27 - y)) / (depth + z),
    ]
    const top = (x, z = 0) => point(x, 2.44 - 0.07 * z, z)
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
  }
  function atmosphere(s) {
    air.clearRect(0, 0, w, h)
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
  }
  return {
    resize,
    atmosphere,
    throttle() {
      quality = 0.48
    },
  }
}

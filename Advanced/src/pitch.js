export function pitch() {
  const wind = document.getElementById('wind')
  const air = wind.getContext('2d')
  let w,
    h,
    blades,
    quality = 1
  function resize(width, height) {
    w = width
    h = height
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

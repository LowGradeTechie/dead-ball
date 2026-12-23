const reduce = matchMedia('(prefers-reduced-motion: reduce)')
if (matchMedia('(pointer:fine)').matches) {
  document.querySelectorAll('button:not(.rounds button),.btn,nav a').forEach((btn) => {
    let rect
    btn.addEventListener('pointerenter', () => (rect = btn.getBoundingClientRect()))
    btn.addEventListener('pointermove', (e) => {
      if (!rect || reduce.matches || btn.disabled) return
      const dx = (e.clientX - rect.left - rect.width / 2) / rect.width
      const dy = (e.clientY - rect.top - rect.height / 2) / rect.height
      btn.style.transform = 'translate3d(' + dx * 15 + 'px,' + dy * 10 + 'px,0)'
    })
    const reset = () => (btn.style.transform = '')
    btn.addEventListener('pointerleave', reset)
    btn.addEventListener('click', reset)
    reduce.addEventListener('change', reset)
  })
}
if (location.pathname.startsWith('/bracket'))
  document.querySelector('.bracket-link').setAttribute('aria-current', 'page')

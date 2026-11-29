// Slide navigation: ← → / space / click, Home/End, F for fullscreen, ?n in the URL to jump.
const deck = document.querySelector('.deck')
const slides = [...document.querySelectorAll('.slide')]
let i = Math.min(slides.length - 1, Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1))

slides.forEach((s, n) => {
  const num = document.createElement('div')
  num.className = 'num'
  num.textContent = `${n + 1} / ${slides.length}`
  s.appendChild(num)
})

function show(n) {
  i = Math.min(slides.length - 1, Math.max(0, n))
  slides.forEach((s, k) => s.classList.toggle('active', k === i))
  history.replaceState(null, '', `#${i + 1}`)
}

function fit() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080)
  deck.style.transform = `translate(-50%, -50%) scale(${k})`
}

addEventListener('resize', fit)
addEventListener('keydown', (e) => {
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) show(i + 1)
  else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) show(i - 1)
  else if (e.key === 'Home') show(0)
  else if (e.key === 'End') show(slides.length - 1)
  else if (e.key === 'f') document.documentElement.requestFullscreen?.()
  else return
  e.preventDefault()
})
addEventListener('click', (e) => show(e.clientX < innerWidth / 3 ? i - 1 : i + 1))

fit()
show(i)

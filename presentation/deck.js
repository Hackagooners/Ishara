// Slide chrome and navigation for the Ishara decks.
// Each <section class="slide"> gets the cedar-leaf motif (data-leaf="big|corner|low|none")
// and, unless it has data-footer="none", the event footer.
// Keys: ← → / space / click, Home/End, F for fullscreen; #n in the URL opens slide n.

const TEARDROP = 'M300 40 C360 210 560 470 560 700 C560 862 440 962 300 962 C160 962 40 862 40 700 C40 470 240 210 300 40 Z'
const RIBS = [330, 470, 610, 750, 890].map((y) => `M-40 ${y} L300 ${y + 110} L640 ${y - 30}`).join(' ')
let clipId = 0

function leafSvg(cls) {
  const id = `leafclip${clipId++}`
  return `<svg class="leaf ${cls}" viewBox="0 0 600 1000" aria-hidden="true">
    <defs><clipPath id="${id}"><path d="${TEARDROP}"/></clipPath></defs>
    <path d="${TEARDROP}" style="stroke-width:62"/>
    <path d="${RIBS}" clip-path="url(#${id})" style="stroke-width:52"/>
  </svg>`
}

const ICON = `<svg viewBox="0 0 600 1000" aria-hidden="true"><path d="${TEARDROP} ${RIBS.replace(/-40/g, '60').replace(/640/g, '540')}"/></svg>`
const FOOTER = `<div class="footer"><span class="brand">${ICON}Ishara · Team bits</span><span>neoCedrus Hackathon 2026 · Tech for Inclusivity</span></div>`

const deck = document.querySelector('.deck')
const slides = [...document.querySelectorAll('.slide')]

slides.forEach((s, n) => {
  const leaf = s.dataset.leaf ?? 'corner'
  if (leaf !== 'none') s.insertAdjacentHTML('afterbegin', leafSvg(leaf))
  if (s.dataset.footer !== 'none') s.insertAdjacentHTML('beforeend', FOOTER)
  s.insertAdjacentHTML('beforeend', `<div class="num">${n + 1} / ${slides.length}</div>`)
})

let i = Math.min(slides.length - 1, Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1))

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

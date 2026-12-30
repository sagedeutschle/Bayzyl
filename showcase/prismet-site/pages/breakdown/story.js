const header = document.querySelector('header')
const cover = document.querySelector('.cover')
const photo = cover.querySelector('img')
const title = cover.querySelector('.title')
const links = [...document.querySelectorAll('nav a[href^="#"]')]
const chapters = links.map(link => document.querySelector(link.hash))
const articles = [...document.querySelectorAll('article')]
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const mobile = matchMedia('(max-width: 760px)')
const clamp = x => Math.min(1, Math.max(0,x))
let queued = false
function render() {
  queued = false
  const h = innerHeight
  const active = chapters.findLastIndex(el => el.getBoundingClientRect().top <= h * .42)
  links.forEach((link,i) => {
    if (active === i) link.setAttribute('aria-current','location')
    else link.removeAttribute('aria-current')
  })
  header.classList.toggle('solid', scrollY > 28)
  if (reduce.matches) return
  const t = clamp(scrollY / Math.max(1, cover.offsetHeight - h))
  photo.style.transform = mobile.matches ? 'scale('+ (1+t*.26) +')' :
    'scale('+ (1.29+t*.38) +') translateX('+ (10-10*t) +'%)'
  title.style.transform = 'translateY('+ (-12*t) +'vh)'
  title.style.opacity = 1-clamp(t*1.3)
  for (const article of articles) {
    const {top,bottom} = article.getBoundingClientRect()
    if (top > h*1.1 || bottom < -h*.1) continue
    const copy = article.querySelector('.copy')
    const figure = article.querySelector('figure')
    const enter = clamp((h-top)/(h*.48))
    const frame = clamp((h-figure.getBoundingClientRect().top)/(h*.30))
    copy.style.transform = 'translateY('+ (1-enter)*45 +'px)'
    copy.style.opacity = .25+.75*enter
    const img = figure.querySelector('img')
    img.style.clipPath = 'inset('+ (1-frame)*12 +'% '+ (1-frame)*8 +'%)'
    img.style.transform = 'scale('+ (.89+.11*frame) +')'
  }
}
function schedule() {
  if (!queued) requestAnimationFrame(render)
  queued = true
}
function setup() {
  document.documentElement.classList.toggle('motion',!reduce.matches)
  document.querySelectorAll('.scene img,.title,.copy,figure img').forEach(el=>el.removeAttribute('style'))
  schedule()
}
reduce.addEventListener('change',setup)
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',schedule)
addEventListener('pageshow',schedule)
setup()

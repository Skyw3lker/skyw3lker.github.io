const menu = document.querySelector('#menu')
const nav = document.querySelector('nav')
function toggle(open) {
  nav.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', String(open))
}
menu.onclick = () => toggle(!nav.classList.contains('open'))
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) toggle(false)
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    toggle(false)
    menu.focus()
  }
})
const links = [...nav.querySelectorAll('a')]
const sections = links.map(a => document.querySelector(a.hash))
function highlight() {
  const index = sections.findLastIndex(el => el.getBoundingClientRect().top <= 100)
  links.forEach((link,i) => {
    link.classList.toggle('active', i === index)
    if (i === index) link.setAttribute('aria-current','location')
    else link.removeAttribute('aria-current')
  })
}
addEventListener('scroll',highlight,{passive:true})
highlight()
const cases = document.querySelectorAll('dialog')
document.querySelectorAll('[data-case]').forEach(button => {
  button.onclick = () => {
    const panel = cases[button.dataset.case]
    panel.showModal()
    panel.scrollTop = 0
  }
})
const slider = document.querySelector('#window')
function update() {
  // Only the five denials matching the account and IP of line 7 are eligible.
  const count = [0,45,90,135,180].filter(t => 240 - t <= slider.value * 60).length
  document.querySelector('output').textContent =
    slider.value + ' min · ' + count + ' of 5 failures in range · ' +
    (count === 5 ? 'Alert on line 7' : 'No alert')
}
slider.oninput = update
update()

const choices = document.querySelectorAll('.choices button')
for (const button of choices) {
  button.addEventListener('click', () => {
    for (const choice of choices) {
      choice.setAttribute('aria-pressed', String(choice === button))
      document.getElementById(choice.getAttribute('aria-controls')).hidden = choice !== button
    }
  })
}

// Preserve incoming links to the original project section.
function resolveLegacyDemo() {
  if (location.hash.toLowerCase() === '#tradecraft') location.replace('#soc-atlas')
}
addEventListener('hashchange',resolveLegacyDemo)
resolveLegacyDemo()

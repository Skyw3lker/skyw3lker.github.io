import { $, $$, h, lanes, onScreen, still } from './dom.js'
import { HEARTBEAT, rebuild } from './rules.js'
import * as cable from './cable.js'
import * as cases from './cases.js'
import * as lab from './lab.js'
import * as tour from './tour.js?v=3'

const root = document.documentElement
const { log, record } = cable

// ---------- Header ----------
const menu = $('#menu'), nav = $('#nav')
function toggle(open) {
  nav.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', String(open))
}
menu.onclick = () => toggle(!nav.classList.contains('open'))
document.addEventListener('click', e => { if (!menu.contains(e.target)) toggle(false) })
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !nav.classList.contains('open')) return
  toggle(false)
  menu.focus()
})
const dubai = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' })
const tick = () => { $('#dubai').textContent = dubai.format() }
tick()
setInterval(tick, 5000)
document.addEventListener('log', () => { $('#total').textContent = log.sent })

const system = matchMedia('(prefers-color-scheme: dark)')
const night = () => root.dataset.shift ? root.dataset.shift === 'night' : system.matches
const nameShift = () => { $('#shift').ariaLabel = $('#shift').title = night() ? 'Day shift (light)' : 'Night shift (dark)' }
$('#shift').onclick = () => {
  root.dataset.shift = night() ? 'day' : 'night'
  nameShift()
  document.dispatchEvent(new Event('shift'))
}
system.addEventListener('change', nameShift)
nameShift()

// ---------- Copy buttons ----------
async function copy(button, text) {
  const label = button.textContent
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied' } catch { button.textContent = 'Copy failed' }
  setTimeout(() => { button.textContent = label }, 1600)
}
$('#copy-mail').onclick = e => copy(e.currentTarget, 'm.ahmad.dfir@gmail.com')
// The four panels remain readable in sequence without JavaScript.
function setupOnboarding() {
  const list = $('.stages')
  const tabs = $$('button', list)
  const panels = $$('.pipeline .stage')
  function activate(index) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index))
      tab.tabIndex = i === index ? 0 : -1
      panels[i].hidden = i !== index
    })
  }
  list.setAttribute('role', 'tablist')
  list.setAttribute('aria-label', 'Log onboarding stages')
  tabs.forEach((tab, i) => {
    const panel = panels[i]
    tab.id = 'tab-' + panel.id
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-controls', panel.id)
    panel.setAttribute('role', 'tabpanel')
    panel.setAttribute('aria-labelledby', tab.id)
    panel.tabIndex = 0
    tab.onclick = () => activate(i)
    tab.onkeydown = event => {
      const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key]
      if (typeof next !== 'number') return
      event.preventDefault()
      const index = (next + tabs.length) % tabs.length
      activate(index)
      tabs[index].focus()
    }
  })
  activate(0)
  list.hidden = false
}
setupOnboarding()
const items = $$('#checklist label')
$('#checklist').oninput = () => { $('#ticked').textContent = $$('#checklist :checked').length + ' of ' + items.length }
$('#checklist').oninput()
$('#copy-list').onclick = e => copy(e.currentTarget, '## ' + $('#checklist h3').textContent + '\n\n' +
  items.map(label => `- [${$('input', label).checked ? 'x' : ' '}] ${label.textContent.trim()}`).join('\n') + '\n')

// ---------- Career ----------
// One cable from 2008 to today. It climbs a level with every chapter, and at its end the four pairs come out.
const today = 1970 + Date.now() / 31556952e3 // in years
const across = year => 100 * (year - 2008) / (today + 1.2 - 2008) // the open end needs space after today
const levels = [86, 67, 39, 17] // both axes are in % of the drawing
const chapters = $$('.chapters>li').reverse(), roles = $$('.role').reverse()
const from = roles.map(role => +role.dataset.from).concat(today)
function put(el, year, level, until) {
  Object.assign(el.style, { left: across(year) + '%', top: levels[level] + '%', width: until ? across(until) - across(year) + '%' : '' })
  return el
}
let line = 'M2 ' + levels[0]
const steps = chapters.map((chapter, i) => {
  const first = roles.findIndex(role => chapter.contains(role)), x = across(from[first])
  if (i) line += `H${x - 3}Q${x} ${levels[i - 1]} ${x} ${levels[i - 1] - 6}V${levels[i] + 6}Q${x} ${levels[i]} ${x + 3} ${levels[i]}`
  return put(h('p', { className: 'step' }, h('small', { textContent: Math.floor(from[first]) }), h('b', { textContent: $('h3', chapter).textContent }), $('.ask', chapter).textContent),
    from[first], i, from[roles.findLastIndex(role => chapter.contains(role)) + 1])
})
const jobs = roles.map((role, i) => {
  const level = chapters.findIndex(chapter => chapter.contains(role)), { short, place } = role.dataset
  return put(h('button', { type: 'button', className: i && !chapters[level].contains(roles[i - 1]) ? 'bend' : '', title: $('h4', role).textContent,
    onclick: () => {
      const earlier = role.closest('details')
      if (earlier) earlier.open = true
      role.scrollIntoView({ block: 'center' })
      if (!still.matches) role.animate(['8c', '00'].map(alpha => ({ background: '#ffc21f' + alpha, boxShadow: '0 0 0 12px #ffc21f' + alpha })), { duration: 3000, easing: 'ease-in' })
    } }, h('b', { textContent: short }), ' ' + place), from[i], level, from[i + 1])
})
$('#career path').setAttribute('d', line + 'H' + across(today))
$('#career').append(put(h('i', { className: 'plug' }), 2008, 0), ...steps, ...jobs,
  put(h('span', { className: 'ends' }, ...['delivery', 'time', 'fields', 'rule'].map(pair => h('i', { className: pair })), h('small', { textContent: 'today' })), today, 3))
onScreen($('.journey'), on => { if (on) $('#career').classList.add('grown') }, '-25% 0px') // not #career itself: its own clip-path can hide it from the observer

// ---------- Tools ----------
// The port lights of the rack blink with every event of this page, like those of a switch.
const ports = $$('.rack li')
let powered = false
onScreen($('.rack'), on => { powered = on })
document.addEventListener('log', () => {
  if (powered && !still.matches) ports.forEach((port, i) => port.animate([{ opacity: .15 }, { opacity: 1 }], { duration: 170, delay: i * 73 % 700, pseudoElement: '::after' }))
})

// ---------- The visit ----------
const sections = $$('main > section')
const nameOf = Object.fromEntries(sections.map(s => [s.id, s.dataset.name]))
let current = 'top', settle
const navGroup = { cases: 'projects', leadership: 'experience', lab: 'notes', practice: 'notes', visit: 'notes' }
function look() {
  const now = sections.findLast(s => s.getBoundingClientRect().top <= innerHeight * .45)?.id ?? 'top'
  for (const link of $$('a', nav)) {
    if (link.hash === '#' + (navGroup[now] || now)) link.setAttribute('aria-current', 'true')
    else link.removeAttribute('aria-current')
  }
  clearTimeout(settle)
  settle = setTimeout(() => { if (now !== current) { current = now; record('view', now) } }, 300)
}
addEventListener('scroll', look, { passive: true })
setInterval(() => { if (!document.hidden) record('heartbeat', current) }, HEARTBEAT)
document.addEventListener('visibilitychange', () => record(document.hidden ? 'hide' : 'show', current))
document.addEventListener('click', e => {
  const el = e.target.closest('a, button, summary, input')
  if (el) record('click', (el.ariaLabel || el.textContent || el.closest('label')?.textContent || el.id).trim().replace(/\s+/g, ' ').slice(0, 40))
}, true)

const span = ms => { const s = Math.round(ms / 1000); return s < 60 ? s + '\u00a0s' : Math.floor(s / 60) + '\u00a0min' + (s % 60 ? '\u00a0' + s % 60 + '\u00a0s' : '') }
const stamp = ms => Math.floor(ms / 60e3) + ':' + String(Math.round(ms / 1000) % 60).padStart(2, '0')
let said = ''
function visit() {
  const now = Date.now(), v = rebuild(log.events, now), to = Math.max(now, v.from + 60e3)
  const step = [10, 20, 30, 60, 120, 300, 600, 1200, 3600, 7200].find(s => (to - v.from) / (s * 1000) <= 7) ?? 14400
  const mark = m => ({ from: m.time, el: h('i', { className: 'mark', title: m.action + ' ' + m.target }) })
  const room = m => v.bars.findLast(b => b.from <= m.time)?.id
  lanes($('#timeline'), {
    from: v.from, to,
    ticks: Array.from({ length: Math.floor((to - v.from) / (step * 1000)) + 1 }, (_, i) => ({ at: v.from + i * step * 1000, text: stamp(i * step * 1000) })),
    zones: v.gaps.map(gap => ({ from: gap.from, to: gap.to, el: h('div', { className: gap.away ? 'away' : 'silent' }, h('span', { textContent: gap.away ? 'Other tab' : 'No events' })) })),
    rows: sections.map(s => ({
      label: nameOf[s.id],
      items: [...v.bars.filter(b => b.id === s.id).map(b => ({ from: b.from, to: b.to, el: h('i', { className: 'bar' }) })), ...v.marks.filter(m => room(m) === s.id).map(mark)]
    }))
  })
  const time = {}
  for (const b of v.bars) time[b.id] = (time[b.id] ?? 0) + b.to - b.from
  const longest = Object.keys(time).sort((a, b) => time[b] - time[a])[0]
  const missed = sections.filter(s => !time[s.id]), lost = log.sent - log.events.length
  const silent = v.gaps.filter(g => !g.away).reduce((sum, g) => sum + g.to - g.from, 0)
  const text = [
    [`${log.events.length} events in ${span(now - v.from)}.` + (longest ? ` Most of the time went to “${nameOf[longest]}”, ${span(time[longest])}.` : '')],
    lost > 0 && [`${lost} events never arrived while the delivery pair was cut.` + (silent ? ` The timeline has a hole of ${span(silent)}, and nothing in the log says why.` : '')],
    v.misdated > 0 && [`${v.misdated} events are stamped four hours in the future, so they’re missing from the chart.`],
    v.unreadable > 0 && [`${v.unreadable} events arrived without a readable action. They prove that something happened, not what.`],
    missed.length > 0 && ['Not visited yet: ', ...missed.flatMap((s, i) => [i ? ', ' : '', h('a', { href: '#' + s.id, textContent: nameOf[s.id] })]), '.']
  ].filter(Boolean)
  const key = text.slice(1).flat().map(x => x.textContent ?? x).join('')
  const first = $('#findings li')
  if (key === said && first) return first.replaceChildren(...text[0])
  said = key
  $('#findings').replaceChildren(...text.map(line => h('li', {}, ...line)))
}
let clock
onScreen($('#visit'), on => { clearInterval(clock); if (on) { visit(); clock = setInterval(visit, 1000) } })

// Incoming links to an earlier address of the project.
const legacy = () => { if (location.hash.toLowerCase() === '#tradecraft') location.replace('#soc-atlas') }
addEventListener('hashchange', legacy)
legacy()

record('open', 'top')
record('view', 'top')
cable.start()
lab.start(copy)
cases.start()
tour.start()
look()
setTimeout(cable.test, 1300)

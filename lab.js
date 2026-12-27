// The sign-in rule: change it, see which alert it gives, and read it in the language of each platform.
import { SIGNINS, LANGUAGES, correlate } from './rules.js'
import { $, $$, h, lanes } from './dom.js'

const clock = s => '10:0' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
const list = items => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items.at(-1)
const signs = { DENY: ['✕', 'denied'], OK: ['✓', 'signed in'], PENDING: ['?', 'unknown result'] }
const after = { DENY: 'OK', OK: 'DENY', PENDING: 'DENY' }
const ticks = [-120, -60, 0, 60, 120, 180, 240].map(s => ({ at: s, text: s < 0 ? '9:' + (60 + s / 60) : '10:0' + s / 60 }))
let events, language = 'python'

function options() {
  return { minutes: +$('#minutes').value, threshold: +$('#threshold').value, byAddress: $('#byAddress').checked }
}
function explain(result, rule) {
  const { alerts, rejected, successes } = result, [alert] = alerts
  const later = rejected.length ? ` Line ${list(rejected)} is set aside for parser review: PENDING isn’t a result it knows.` : ''
  if (!alert) {
    const best = [...successes].sort((a, b) => b.failures.length - a.failures.length)[0]
    return ['No alert.', (best
      ? `${best.failures.length || 'No'} ${best.failures.length === 1 ? 'failure lies' : 'failures lie'} inside the ${rule.minutes} min before the sign-in at ${clock(best.time)}, and the rule wants ${rule.threshold}.`
      : 'Nobody signed in, so the failures lead nowhere.') + later]
  }
  if (alert.foreign === alert.failures.length) {
    const missed = correlate(events, { ...rule, byAddress: true }).alerts.find(a => !alerts.some(b => b.line === a.line))
    return ['An alert on the wrong address.', `${alert.source} signed in at ${clock(alert.time)} and never failed. Counting by account alone gave it the failures of another client.` +
      (missed ? ` The sign-in that matters, line ${missed.line}, gets no alert: the counter was already cleared.` : '') + later]
  }
  return [alerts.length === 1 ? 'One alert.' : alerts.length + ' alerts.',
    `demo07 signed in from ${alert.source} at ${clock(alert.time)} after ${alert.failures.length} failures. Evidence: lines ${list([...alert.failures, alert.line])}.` + later]
}
function draw() {
  const rule = options(), result = correlate(events, rule)
  const focus = result.alerts[0] ?? result.successes.at(-1)
  const used = new Set(result.alerts.flatMap(a => [...a.failures, a.line]))
  $('#minutesOut').textContent = rule.minutes + ' min'
  $('#thresholdOut').textContent = rule.threshold
  const active = document.activeElement?.dataset?.line
  lanes($('#signins'), {
    from: -125, to: 285, ticks,
    rows: ['192.0.2.7', '192.0.2.8'].map(source => ({
      label: source,
      items: [
        ...(focus && (!rule.byAddress || focus.source === source) ? [{ from: Math.max(-125, focus.time - rule.minutes * 60), to: focus.time, el: h('i', { className: 'window' }) }] : []),
        ...events.filter(e => e.source === source).map(e => {
          const el = h('button', { type: 'button', className: 'event ' + e.result.toLowerCase() + (used.has(e.line) ? ' used' : ''), textContent: signs[e.result][0], title: 'Line ' + e.line + ' · ' + clock(e.time) + ' · ' + signs[e.result][1] })
          el.ariaLabel = el.title + '. Change the result'
          el.dataset.line = e.line
          el.onclick = () => { e.result = after[e.result]; draw() }
          return { from: e.time, el }
        })
      ]
    }))
  })
  if (active) $(`[data-line="${active}"]`).focus({ preventScroll: true })
  const [title, text] = explain(result, rule)
  $('#outcome').replaceChildren(h('strong', { textContent: title }), h('p', { textContent: text }))
  $('#outcome').classList.toggle('good', result.alerts.length > 0 && !result.alerts[0].foreign)
  code(rule)
}
// The chosen values arrive between two control characters, so that they can be marked in the text.
function code(rule = options()) {
  const { code, note } = LANGUAGES[language]
  const text = code({ ...rule, minutes: `\u0001${rule.minutes}\u0002`, threshold: `\u0001${rule.threshold}\u0002` })
  $('#rule-code').replaceChildren(...text.split(/\u0001|\u0002/).map((part, i) => i % 2 ? h('mark', { textContent: part }) : part))
  $('#rule-note').textContent = note
}
function choose(key) {
  language = key
  for (const tab of $$('#languages button')) {
    const on = tab.dataset.key === key
    tab.setAttribute('aria-selected', String(on))
    tab.tabIndex = on ? 0 : -1
  }
  $('#rule-panel').setAttribute('aria-labelledby', 'tab-' + key)
  code()
}
function reset() {
  events = SIGNINS.map(e => ({ ...e }))
  $('#minutes').value = $('#threshold').value = 5
  $('#byAddress').checked = true
  draw()
}
export function start(copy) {
  $('#languages').append(...Object.entries(LANGUAGES).map(([key, { name }]) => {
    const tab = h('button', { type: 'button', id: 'tab-' + key, role: 'tab', textContent: name, onclick: () => choose(key) })
    tab.setAttribute('aria-controls', 'rule-panel')
    tab.dataset.key = key
    return tab
  }))
  $('#languages').onkeydown = e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], tabs = $$('#languages button')
    if (!step) return
    const next = tabs.at((tabs.indexOf(document.activeElement) + step) % tabs.length)
    choose(next.dataset.key)
    next.focus()
  }
  for (const input of $$('.knobs input')) input.oninput = draw
  $('#reset').onclick = reset
  $('#copy-rule').onclick = e => copy(e.currentTarget, $('#rule-code').textContent)
  reset()
  choose(language)
}

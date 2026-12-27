// The cable on the first screen. Every event of this page runs through it, and a cut pair really breaks the pipeline in rules.js.
import { PAIRS, RULE, rawLine, parseLine, fires, diagnose } from './rules.js'
import { $, $$, h, wait, still, onScreen } from './dom.js'

const stage = $('#cable'), canvas = $('canvas', stage), g = canvas.getContext('2d')
const tags = $$('[data-pair]', stage), leds = $$('.tester li', stage), tester = $('.tester', stage)
const cuts = PAIRS.map(() => null), plucks = PAIRS.map(() => ({ x: 0, y: 0, v: 0 }))
const open = i => !!cuts[i]?.open

// ---------- The log ----------
export const log = { sent: 0, events: [] }
let quiet = 0
export function record(action, target) {
  const cut = Object.fromEntries(PAIRS.map((pair, i) => [pair, open(i)]))
  const raw = rawLine(Date.now(), action, target, cut)
  log.sent++
  if (!cut.delivery) log.events.push(parseLine(raw, cut))
  // Heartbeats stop moving on the screen after a while without a visitor action.
  quiet = action === 'heartbeat' ? quiet + 1 : 0
  if (quiet < 5) send()
  document.dispatchEvent(new Event('log'))
  return raw
}

// ---------- Geometry ----------
const TWIST = [54, 63, 47, 57] // as in a real cable, every pair has its own twist rate
const GAP = 17
let W, H, jacket, fan, end, rows, low, high, wires, edge, white, paper, ink
function measure() {
  const box = stage.getBoundingClientRect(), scale = Math.min(devicePixelRatio, 2.5)
  W = box.width; H = box.height
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale)
  g.setTransform(scale, 0, 0, scale, 0, 0)
  const wide = W > 800, column = (W - Math.min(1240, W * .92)) / 2
  jacket = wide ? column + 168 : 22
  fan = wide ? 130 : 40
  rows = leds.map(led => { const r = led.getBoundingClientRect(); return r.top + r.height / 2 - box.top })
  end = tester.getBoundingClientRect().left - box.left + 3
  tags.forEach((tag, i) => {
    tag.style.left = jacket + fan + (wide ? [4, 40, 14, 52][i] : 0) + 'px'
    tag.style.top = rows[i] + 'px'
  })
  low = tags.map(tag => tag.offsetLeft + tag.offsetWidth + 14)
  high = end - (wide ? 40 : 18)
  wires = tags.map(tag => getComputedStyle(tag).borderLeftColor)
  const style = getComputedStyle(canvas)
  edge = style.color; white = style.borderTopColor
  ink = getComputedStyle(stage).color; paper = getComputedStyle(document.body).backgroundColor
  draw(performance.now())
}
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
const cutAt = i => low[i] + cuts[i].at * (high - low[i])
function center(i, x) {
  const middle = (rows[0] + rows[3]) / 2 + (i - 1.5) * 8
  let y = middle + (rows[i] - middle) * smooth((x - jacket) / fan)
  if (plucks[i].y) y += plucks[i].y * Math.exp(-(((x - plucks[i].x) / 80) ** 2))
  if (cuts[i]) y += cuts[i].bend * 10 * Math.exp(-Math.abs(x - cutAt(i)) / 50)
  return y
}
function strand(i, x, side) {
  let swing = Math.sin((x - jacket) / TWIST[i] * 2 * Math.PI + i) * side, width = 5
  if (cuts[i]) { // the strands untwist where they are cut
    const loose = cuts[i].bend * Math.exp(-Math.max(0, Math.abs(x - cutAt(i)) - GAP) / 20)
    swing += (side - swing) * loose
    width += 6 * loose
  }
  return center(i, x) + swing * width
}

// ---------- Drawing ----------
function trace(path, i, side, from, to) {
  path.moveTo(from, strand(i, from, side))
  for (let x = from + 4; x < to; x += 4) path.lineTo(x, strand(i, x, side))
  path.lineTo(to, strand(i, to, side))
}
const line = (path, width, color) => { g.lineWidth = width; g.strokeStyle = color; g.stroke(path) }
function drawPair(i) {
  const gap = cuts[i] ? GAP * Math.max(0, cuts[i].bend) : 0, at = gap ? cutAt(i) : 0
  const layer = () => [0, 1].map(() => ({ color: new Path2D(), outline: new Path2D() })), back = layer(), front = layer()
  const piece = (paths, side, from, to) => {
    trace(paths.color, i, side, from - 1.5, to + 1.5)
    trace(paths.outline, i, side, from, to)
  }
  const add = (paths, side, from, to) => {
    if (gap && from < at + gap && to > at - gap) {
      if (from < at - gap) piece(paths, side, from, at - gap)
      if (to > at + gap) piece(paths, side, at + gap, to)
    } else piece(paths, side, from, to)
  }
  // The strands cross in the middle of each piece, so the seams lie where they are furthest apart.
  let from = jacket - 8
  for (let k = 0; from < end; k++) {
    const to = Math.min(end, jacket + ((.5 + k) * Math.PI - i) / (2 * Math.PI) * TWIST[i])
    if (to <= from) continue
    add((k % 2 ? front : back)[0], 1, from, to)
    add((k % 2 ? back : front)[1], -1, from, to)
    from = to
  }
  for (const [solid, striped] of [back, front]) {
    line(striped.outline, 9, edge); line(striped.color, 6.4, white); line(striped.color, 2, wires[i])
    line(solid.outline, 9, edge); line(solid.color, 6.4, wires[i])
  }
  if (gap) { // bare copper at both ends
    const copper = new Path2D()
    for (const side of [1, -1]) for (const way of [1, -1]) {
      const x = at + way * gap
      copper.moveTo(x, strand(i, x, side))
      copper.lineTo(x - way * 9, strand(i, x, side) + side * 2.5)
    }
    line(copper, 5, edge); line(copper, 2.8, '#e09355')
  }
}
function drawJacket() {
  const y = (rows[0] + rows[3]) / 2
  g.fillStyle = getComputedStyle(tester).backgroundColor
  g.beginPath(); g.roundRect(-20, y - 24, jacket + 20, 48, 4); g.fill()
  g.fillStyle = '#ffffff2b'; g.fillRect(jacket - 9, y - 24, 3, 48)
  if (jacket < 150) return
  g.fillStyle = '#f4f6f3'; g.textAlign = 'right'; g.textBaseline = 'middle'
  g.font = '600 11.5px "Plex Mono", monospace'
  g.fillText('THIS PAGE  ' + String(log.sent).padStart(4, '0') + ' EVENTS', jacket - 20, y + 1)
}
let signals = [], reveal = still.matches ? 1 : 0
function drawSignals(now) {
  signals = signals.filter(s => {
    let x = jacket + (now - s.start) / 900 * (end - jacket)
    const stop = cuts[s.i] ? cutAt(s.i) - GAP : Infinity
    if (s.died || (open(s.i) && x >= stop && jacket + (s.seen ?? 0) <= stop)) {
      s.died ??= now
      const age = (now - s.died) / 300
      g.globalAlpha = Math.max(0, 1 - age); g.lineWidth = 2; g.strokeStyle = ink
      g.beginPath(); g.arc(stop, center(s.i, stop), 5 + 9 * age, 0, 7); g.stroke(); g.globalAlpha = 1
      return age < 1
    }
    s.seen = x - jacket
    if (x >= end) {
      if (!still.matches) leds[s.i].firstElementChild.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], 220)
      return false
    }
    g.beginPath(); g.arc(x, center(s.i, x), 6, 0, 7)
    g.fillStyle = ink; g.fill(); g.lineWidth = 2; g.strokeStyle = paper; g.stroke()
    return true
  })
}
function draw(now) {
  g.clearRect(0, 0, W, H)
  g.lineJoin = 'round'
  g.save()
  if (reveal < 1) { g.beginPath(); g.rect(0, 0, jacket + (end - jacket) * smooth(reveal), H); g.clip() }
  PAIRS.forEach((_, i) => drawPair(i))
  g.restore()
  drawSignals(now)
  drawJacket()
}

// ---------- Motion ----------
let frame = 0, last = 0, visible = true
function wake() {
  if (still.matches) { // no motion: jump to the end of every movement
    cuts.forEach((c, i) => { if (c) { c.bend = 1; if (!c.open) cuts[i] = null } })
    signals = []
    return draw(performance.now())
  }
  if (frame || !visible) return
  last = performance.now()
  frame = requestAnimationFrame(step)
}
function spring(s, key, goal, stiff, damp, dt) {
  s.v += ((goal - s[key]) * stiff - s.v * damp) * dt
  s[key] += s.v * dt
  if (Math.abs(s.v) > .02 || Math.abs(goal - s[key]) > .004) return true
  s[key] = goal; s.v = 0
  return false
}
function step(now) {
  const dt = Math.min((now - last) / 1000, .032)
  last = now
  let moving = signals.length > 0 || reveal < 1
  reveal = Math.min(1, reveal + dt / 1.1)
  PAIRS.forEach((_, i) => {
    if (cuts[i]) {
      if (spring(cuts[i], 'bend', cuts[i].open ? 1 : 0, 200, 13, dt)) moving = true
      else if (!cuts[i].open) cuts[i] = null
    }
    if (spring(plucks[i], 'y', 0, 420, 9, dt)) moving = true
  })
  draw(now)
  frame = moving && visible ? requestAnimationFrame(step) : 0
}
function send() {
  if (still.matches || !visible || !W) return
  PAIRS.forEach((_, i) => signals.push({ i, start: performance.now() }))
  wake()
}
onScreen(stage, on => { visible = on; if (on) wake(); else { signals = []; reveal = 1 } })

// ---------- Cutting ----------
function toggle(i, x = low[i] + (high - low[i]) * [.45, .7, .3, .58][i]) {
  if (open(i)) cuts[i].open = false
  else cuts[i] = { at: Math.min(1, Math.max(0, (x - low[i]) / (high - low[i]))), bend: cuts[i]?.bend ?? 0, v: 0, open: true }
  tags[i].setAttribute('aria-pressed', String(open(i)))
  leds.forEach(led => set(led, 'idle'))
  stage.classList.remove('fired')
  run++
  const cut = PAIRS.filter((_, n) => open(n))
  $('#again').hidden = !cut.length
  document.documentElement.dataset.cut = cut.join(' ') // the same pair breaks wherever the page draws it
  say(cut.length ? (cut.length > 1 ? 'Pairs ' : 'Pair ') + cut.join(' and ') + (cut.length > 1 ? ' are cut.' : ' is cut.') : 'All four pairs are whole.',
    cut.length ? 'Nothing looks wrong yet, and that’s the problem. Run the test to find out what the log shows.' : 'Run the test to prove it.')
  wake()
}
const hit = (x, y) => rows.findIndex((_, i) => x > low[i] - 6 && x < high && Math.abs(y - center(i, x)) < 17)
let before = 0
canvas.addEventListener('pointermove', e => {
  const { offsetX: x, offsetY: y } = e
  if (e.pointerType === 'mouse' && !still.matches) {
    PAIRS.forEach((_, i) => {
      const c = center(i, x)
      if (x > low[i] && x < end && (before - c) * (y - c) < 0) {
        plucks[i].x = x
        plucks[i].v += Math.max(-9, Math.min(9, y - before)) * 26
        wake()
      }
    })
  }
  before = y
  canvas.classList.toggle('near', hit(x, y) >= 0)
})
canvas.addEventListener('click', e => { const i = hit(e.offsetX, e.offsetY); if (i >= 0) toggle(i, e.offsetX) })
tags.forEach((tag, i) => { tag.onclick = () => toggle(i) })

// ---------- Testing ----------
const words = { ok: 'OK', cut: 'CUT', unknown: '?', idle: '' }
function set(led, state) { led.dataset.state = state; led.lastElementChild.textContent = words[state] }
function say(title, text) { $('#verdict').textContent = title; $('#reason').textContent = text }
const findings = {
  delivery: ['No alert. Nothing arrived.', 'Five events sent, none received. Until something arrives, nobody can judge the time or the fields. I’d check the sender first, then the collector, then the path between them.'],
  time: ['No alert. The clock is wrong.', 'All five events arrived, stamped four hours ahead. Dubai time was read as UTC, so none of them falls inside the rule’s ten seconds. I’d compare one raw timestamp with the stored one and fix the offset in the parser.'],
  fields: ['No alert. The rule can’t read them.', 'All five events arrived on time, but the action is empty. The source now writes “act” and the parser still looks for “action”. I’d map the new key and replay the same events.'],
  rule: ['No alert. Nobody was watching.', 'Five complete events are in the log, and the rule is switched off. I’d find out who disabled it and why, then test it before it goes back on.']
}
let run = 0, count = 0
export async function test() {
  const mine = ++run, target = 'cable test ' + ++count, pause = ms => still.matches ? 0 : wait(ms)
  leds.forEach(led => set(led, 'idle'))
  stage.classList.remove('fired')
  say('Testing…', 'Five events are on their way through the cable.')
  let raw
  for (let n = 0; n < RULE.events; n++) { raw = record('test', target); await pause(130) }
  await pause(900)
  if (mine !== run) return
  const now = Date.now(), ruleOn = !open(3), events = log.events.filter(e => e.target === target)
  const found = diagnose({ sent: RULE.events, events, now, ruleOn })
  for (const [i, pair] of PAIRS.entries()) {
    set(leds[i], found[pair])
    await pause(170)
    if (mine !== run) return
  }
  const faults = PAIRS.filter(pair => found[pair] === 'cut')
  const fired = fires(events, now, ruleOn)
  stage.classList.toggle('fired', fired)
  if (fired) say('The alert fired.', 'Five events arrived on time, with readable fields, and the rule was on. Now cut a pair and run the test again.')
  else {
    const [title, text] = findings[faults[0]]
    say(title, text + (faults.length > 1 ? ' That’s the first of ' + faults.length + ' faults. Fixing only this one would still leave the alert silent.' : ''))
  }
  evidence(raw, events.at(-1), now)
}
// The last test event, as it was sent and as it was stored.
function evidence(raw, event, now) {
  $('#sent').textContent = raw
  if (!event) return $('#stored').replaceChildren(h('mark', { textContent: 'nothing' }))
  const clock = new Date(event.time).toISOString().slice(11, 19) + ' UTC', off = Math.round((event.time - now) / 3600e3)
  $('#stored').replaceChildren(
    'time ', off ? h('mark', { textContent: clock + ' (' + off + ' h ahead)' }) : clock,
    '  action ', event.action || h('mark', { textContent: 'empty' }), '  target ' + event.target)
}
$('#run').onclick = () => test()
$('#again').onclick = async () => {
  PAIRS.forEach((_, i) => { if (open(i)) toggle(i) })
  $('#run').focus({ preventScroll: true })
  await wait(still.matches ? 0 : 420)
  test()
}

export function start() {
  measure()
  new ResizeObserver(measure).observe(stage)
  document.fonts.ready.then(measure)
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', measure)
  document.addEventListener('shift', measure)
  wake()
}

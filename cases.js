// Two of the cases can be run on the page. Both use synthetic records, and the page works without this file.
import { $, $$, onScreen, still, wait } from './dom.js'

const pause = ms => still.matches ? 0 : wait(ms)
const once = (box, fn) => { let done = false; onScreen(box, on => { if (on && !done) { done = true; fn() } }, '-25% 0px') }

// ---------- A record the SIEM can't read ----------
const parser = $('#parser'), fields = $$('dl > div', parser), [plain, mine] = $$('.switch button', parser)
const values = fields.map(field => { const dd = $('dd', field); return [dd.dataset.default, dd.textContent] })
const light = key => $$('[data-field]', parser).forEach(el => el.classList.toggle('lit', el.dataset.field === key))
let read = 0
async function parse(own) {
  const turn = ++read
  plain.setAttribute('aria-pressed', String(!own))
  mine.setAttribute('aria-pressed', String(own))
  for (const [i, field] of fields.entries()) {
    if (own) { light(field.dataset.field); await pause(320) }
    if (turn !== read) return
    $('dd', field).textContent = values[i][+own]
    field.classList.toggle('lost', !own)
  }
  light()
  $('[role=status]', parser).textContent = own ? 'The sign-in rule can count this event.' : 'The sign-in rule sees an unknown event without a user. It stays silent.'
}
plain.onclick = () => parse(false)
mine.onclick = () => parse(true)
parser.onpointerover = e => light(e.target.closest('[data-field]')?.dataset.field)
parser.onpointerleave = () => light()

// ---------- An exercise with the red team ----------
const exercise = $('#exercise'), rows = $$('tbody tr', exercise), again = $('button', exercise)
const first = rows.map(row => $$('td', row).map(cell => cell.textContent))
let repaired = false, round = 0
const sign = (cell, value) => { cell.dataset.sign = cell.textContent = value }
async function play() {
  const turn = ++round
  again.textContent = repaired ? 'Start over' : 'Fix and run again'
  exercise.classList.toggle('repaired', repaired)
  rows.forEach(row => row.classList.add('waiting'))
  for (const [i, row] of rows.entries()) {
    await pause(380)
    if (turn !== round) return
    $$('td', row).forEach((cell, n) => sign(cell, repaired ? 'yes' : first[i][n]))
    row.classList.remove('waiting')
  }
  $('[role=status]', exercise).textContent = repaired ? 'All five alerts fired. The same exercise runs again after every parser change.' : 'Two of five alerts fired. Every miss has its own cause.'
}
again.onclick = () => { repaired = !repaired; play() }

export function start() {
  rows.forEach((row, i) => $$('td', row).forEach((cell, n) => sign(cell, first[i][n])))
  if (still.matches) return
  parse(false)
  once(parser, async () => { await wait(1400); if (read === 1) parse(true) })
  once(exercise, play)
}

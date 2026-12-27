// Plays the public case study inside the SOC Atlas demo: a second pointer presses the buttons that a visitor would press.
import { $, $$, h, onScreen, still, wait } from './dom.js'

const frame = $('#atlas'), screen = $('.screen'), box = $('#tour'), pointer = $('#pointer'), nextStep = $('#next-step')
let at = -1, goal = -1, busy = false, hurry = false, bare
const pause = ms => hurry || still.matches ? 0 : wait(ms)
const view = () => frame.contentDocument
const dialog = () => $('dialog', view())
const row = pattern => $$('main tbody tr', view()).find(tr => pattern.test(tr.textContent))
function button(text, root = view()) {
  const found = $$('button', root).find(b => b.textContent.includes(text))
  if (!found) throw Error('The demo has no button "' + text + '"')
  return found
}

// ---------- What the pointer can do ----------
async function go(hash) { // without a new entry in the browser history, so that Back still leaves this page
  frame.contentWindow.history.replaceState(null, '', hash)
  frame.contentWindow.deepLink(true)
  await pause(400)
}
async function aim(el) { // scrolls inside the frame only: scrollIntoView would move this page as well
  const strip = el.closest('.scroll'), page = el.closest('dialog') ?? view().scrollingElement
  if (strip) strip.scrollLeft += Math.max(0, el.getBoundingClientRect().right - strip.getBoundingClientRect().right + 16)
  let spot = el.getBoundingClientRect()
  if (spot.top < 60 || spot.bottom > frame.clientHeight - 60) page.scrollTop += spot.top - frame.clientHeight / 2
  spot = el.getBoundingClientRect()
  pointer.style.translate = `${spot.left + spot.width / 2}px ${spot.top + spot.height / 2}px`
  await pause(650)
}
async function press(el) {
  await aim(el)
  if (!still.matches) pointer.animate([{ scale: 1 }, { scale: .75 }, { scale: 1 }], 200)
  const y = scrollY, reader = document.activeElement
  el.click()
  // A dialog in the frame takes the focus and may scroll this page. The reader keeps both.
  if (document.activeElement === frame && reader !== frame) { frame.blur(); reader.focus({ preventScroll: true }) }
  if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' })
  await pause(350)
}
async function pick(name, value) {
  const field = $(`[name=${name}]`, dialog())
  await aim(field)
  field.value = value
  await pause(450)
}

// ---------- The case study ----------
async function connect(status) {
  await go('#integrations/2')
  await press(button('Configure', row(/Microsoft Sentinel/)))
  await pick('status', status)
  await press(button('Save integration', dialog()))
}
async function openFeed(platform) {
  await go('#platforms')
  await press(button('Inspect', row(RegExp(platform + '.*Client 02', 's'))))
  await press(button('Entra sign-ins', dialog()))
}
// proof: the part of the demo that shows the result of the step
const steps = [
  { title: 'One client, two SIEMs', text: 'Client 02 sends four feeds to Elastic and two to Microsoft Sentinel. Everything reports.',
    run: () => go('#portal/2/platforms'),
    proof: () => $$('main section', view()).slice(0, 1).flatMap(s => $$('tbody tr', s)) },
  { title: 'Sentinel goes dark', text: 'Two feeds stop. Behind them are 18 assets and 6 detection rules that can’t fire any more.',
    async run() { await connect('Removed'); await go('#portal/2/platforms') },
    proof: () => [row(/^Microsoft Sentinel/)] },
  { title: 'Move the sign-ins to Elastic', text: 'Only this feed moves. Five rules and nine assets depend on it, and the new route starts as “Pending”.',
    async run() {
      await openFeed('Microsoft Sentinel')
      await press(button('Change destination', dialog()))
      await pick('destination', 'Elastic')
      await press(button('Move feed', dialog()))
      await go('#portal/2/platforms')
    },
    proof: () => [row(/Entra sign-ins.*Pending/s)] },
  { title: 'Verify the first event', text: 'Configured isn’t the same as working. The feed counts as healthy after one event has arrived.',
    async run() { await openFeed('Elastic'); await press(button('Verify event', dialog())); await go('#portal/2/platforms') },
    proof: () => [row(/^Elastic/)] },
  { title: 'Keep the evidence', text: 'Incident INC-1201 still names Sentinel as its origin, because that’s where its events were recorded.',
    async run() { await go('#cases'); await press(button('', row(/INC-1201/))) },
    proof: () => $$('dialog dt', view()).filter(dt => dt.textContent === 'Original evidence').map(dt => dt.nextElementSibling) },
  { title: 'Retest what moved', text: 'All six feeds report again, yet covered techniques fall from 15 to 12. The moved rules are unproven until somebody tests them.',
    async run() { await connect('Enabled'); await go('#mitre/2') },
    proof: () => ['Covered', 'Unproven'].map(text => button(text)) }
]
function point(els) {
  if (!els[0]) return
  for (const el of els) Object.assign(el.style, { outline: '3px solid #ffb700', outlineOffset: '-1px' })
  const section = els[0].closest('section'), page = view().scrollingElement
  if (!section) return
  page.scrollTop += section.getBoundingClientRect().top - 12
  page.scrollTop += Math.max(0, els.at(-1).getBoundingClientRect().bottom + 24 - frame.clientHeight)
}

// ---------- Playing ----------
// Only a visitor who uses the demo needs its scrollbars.
function awake(on) {
  screen.classList.toggle('awake', on)
  view().adoptedStyleSheets = on ? [] : [bare]
}
function ready() {
  const w = frame.contentWindow
  bare = new w.CSSStyleSheet()
  bare.replaceSync('*{scrollbar-width:none}')
  awake(false)
  // The demo moves the focus to its new page. That must not pull the reader out of the text next to it.
  const focus = w.HTMLElement.prototype.focus
  w.HTMLElement.prototype.focus = function (options) { if (screen.classList.contains('awake')) focus.call(this, options) }
  w.history.pushState = (...entry) => w.history.replaceState(...entry)
  view().addEventListener('click', e => { const link = e.target.closest('a[href^="../"]'); if (link) link.target = '_top' }, true)
}
async function restart() {
  await new Promise(done => { frame.addEventListener('load', done, { once: true }); frame.contentWindow.location.reload() })
  ready()
  at = -1
}
async function show(next) {
  if (!bare) return // the demo is still loading
  const again = next <= at
  goal = next
  hurry = true
  if (busy) return // the running step hurries up, then the loop below goes on to the new goal
  busy = true
  try {
    if (again) await restart() // a step back starts the exercise again
    while (at !== goal) {
      if (goal < at) await restart()
      awake(false)
      hurry = at + 1 < goal
      at++
      mark()
      screen.classList.toggle('playing', !hurry && at > 0)
      await steps[at].run()
      point(steps[at].proof())
    }
  } catch (error) {
    $('[role=status]', box).textContent = 'This step didn’t work in the frame. The full demo opens with the button below.'
    box.classList.add('failed')
    console.error(error)
  }
  screen.classList.remove('playing')
  busy = false
}
function mark() {
  $$('li', box).forEach((li, i) => {
    li.classList.toggle('done', i < at)
    if (i === at) li.setAttribute('aria-current', 'step')
    else li.removeAttribute('aria-current')
  })
  $('[role=status]', box).textContent = steps[at].title + '. ' + steps[at].text
  nextStep.textContent = at === steps.length - 1 ? 'Start again' : 'Next step'
}
export function start() {
  $('ol', box).replaceChildren(...steps.map((step, i) => h('li', {}, h('button', { type: 'button', textContent: step.title, onclick: () => show(i) }), h('p', { textContent: step.text }))))
  nextStep.onclick = () => show(at === steps.length - 1 ? 0 : at + 1)
  $('#wake').onclick = $('.shield').onclick = () => { if (bare) { awake(true); frame.focus() } }
  onScreen(frame, on => {
    if (!on || frame.src) return
    frame.addEventListener('load', async () => { ready(); await wait(50); show(0) }, { once: true })
    frame.src = frame.dataset.src
  }, '600px')
  // The second step plays by itself once, when the demo is in the middle of the screen.
  let teaser = !still.matches
  onScreen(screen, async on => {
    if (!on || !teaser) return
    teaser = false
    await wait(1500)
    if (at === 0 && !busy && !screen.classList.contains('awake')) show(1)
  }, '-45% 0px')
}

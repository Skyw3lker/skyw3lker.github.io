// Self-check without a browser: node test.js
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { PAIRS, SIGNINS, LANGUAGES, rawLine, parseLine, fires, diagnose, rebuild, correlate } from './rules.js'

const now = Date.UTC(2026, 11, 27, 13, 42, 31)

// Every combination of cuts: the alert fires only on an intact cable, and the diagnosis names what was cut.
for (let mask = 0; mask < 16; mask++) {
  const cut = Object.fromEntries(PAIRS.map((p, i) => [p, !!(mask >> i & 1)]))
  const lines = [4, 3, 2, 1, 0].map(n => rawLine(now - n * 150, 'test', 'cable', cut))
  const events = cut.delivery ? [] : lines.map(line => parseLine(line, cut))
  assert.equal(fires(events, now, !cut.rule), mask === 0, 'alert ' + JSON.stringify(cut))
  const found = diagnose({ sent: 5, events, now, ruleOn: !cut.rule })
  for (const p of PAIRS) {
    const hidden = cut.delivery && ['time', 'fields'].includes(p)
    assert.equal(found[p], hidden ? 'unknown' : cut[p] ? 'cut' : 'ok', p + ' ' + JSON.stringify(cut))
  }
}
assert.equal(parseLine(rawLine(now, 'click', 'say "hi"')).target, "say 'hi'")
assert.equal(parseLine(rawLine(now, 'view', 'lab'), { time: true }).time - now, 4 * 3600e3, 'Dubai time read as UTC is four hours ahead')

// The visit: 20 s on the start, a silent minute, then the lab. A hidden tab is not a fault.
const beat = (s, action, target) => ({ time: now + s * 1000, action, target })
let visit = rebuild([beat(0, 'view', 'top'), ...[5, 10, 15, 20].map(s => beat(s, 'heartbeat', 'top')), ...[80, 85].map(s => beat(s, 'heartbeat', 'lab')), beat(86, 'click', 'CV')], now + 90e3)
assert.deepEqual(visit.bars.map(b => [b.id, (b.from - now) / 1000, (b.to - now) / 1000]), [['top', 0, 20], ['lab', 80, 90]])
assert.deepEqual(visit.gaps.map(g => [(g.from - now) / 1000, (g.to - now) / 1000, g.away]), [[20, 80, false]])
assert.equal(visit.marks.length, 1)
visit = rebuild([beat(0, 'view', 'top'), beat(5, 'hide', 'top'), beat(65, 'show', 'top')], now + 70e3)
assert.deepEqual([visit.bars.length, visit.gaps.length, visit.gaps[0].away], [2, 1, true])
visit = rebuild([beat(0, 'view', 'top'), beat(4 * 3600, 'view', 'lab'), beat(3, '', 'lab')], now + 5e3)
assert.deepEqual([visit.misdated, visit.unreadable, visit.bars.length], [1, 1, 1])
assert.deepEqual(rebuild([], now), { from: now, bars: [], gaps: [], marks: [], misdated: 0, unreadable: 0 })

// The sign-in rule gives the results of lab/test_correlate.py.
const run = options => correlate(SIGNINS, options)
assert.deepEqual(run().alerts.map(a => [a.failures, a.line]), [[[1, 2, 3, 4, 5], 7]])
assert.deepEqual(run().rejected, [8])
assert.equal(run({ minutes: 4 }).alerts.length, 1, 'the window includes its edge')
assert.equal(run({ minutes: 3 }).alerts.length, 0)
assert.equal(run({ threshold: 6 }).alerts.length, 0)
assert.deepEqual(run({ byAddress: false }).alerts.map(a => [a.line, a.foreign]), [[6, 5]], 'grouping by account alone blames the wrong address')
const raw = readFileSync(new URL('lab/sample.log', import.meta.url), 'utf8').trim().split(/\r?\n/).map(l => l.split(' | ').map(f => f.replace(/^\w+=/, '')))
assert.deepEqual(SIGNINS.map(e => [Date.UTC(2026, 0, 15, 10, 0, e.time), e.account, e.source, e.result]), raw.map(([t, ...rest]) => [Date.parse(t), ...rest]), 'same events as lab/sample.log')
for (const { code } of Object.values(LANGUAGES)) {
  const text = code({ minutes: 3, threshold: 4, byAddress: true })
  assert(/\b3\b|3m/.test(text) && /\b4\b/.test(text) && !text.includes('undefined'))
}

// Every local link, script and picture of the page exists, and every #link has its target.
const page = readFileSync(new URL('index.html', import.meta.url), 'utf8')
const ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))
// Keep fragment navigation in place and preserve the current workspace for outbound links.
for (const path of ['index.html', 'soc-atlas/index.html', 'soc-atlas/app.js', 'soc-atlas/assurance.js']) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  for (const [tag, href] of source.matchAll(/<a\s[^>]*?href="([^"]+)"[^>]*>/g)) {
    if (href.startsWith('#')) assert(!tag.includes('target='), tag)
    else if (!href.startsWith('mailto:')) {
      assert(tag.includes('target="_blank"'), tag)
      assert(/rel="[^"]*\bnoopener\b/.test(tag), tag)
    }
  }
}
for (const [, link] of page.matchAll(/\s(?:href|src|data-src)="([^"]+)"/g)) {
  if (/^(https?:|mailto:|data:)/.test(link)) continue
  const [file, hash] = link.split('?')[0].split('#')
  if (file) assert(existsSync(new URL(file, import.meta.url)), 'missing file: ' + link)
  else assert(ids.has(hash), 'missing target: ' + link)
}
for (const id of ['soc-atlas', 'projects', 'practice', 'about', 'experience', 'expertise', 'notes', 'contact']) assert(ids.has(id), 'public address #' + id + ' must stay')

// The tour presses buttons of the demo by their names, so the demo still has to use these words.
const demo = readdirSync(new URL('soc-atlas/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL('soc-atlas/' + f, import.meta.url), 'utf8')).join('\n')
const tour = readFileSync(new URL('tour.js', import.meta.url), 'utf8')
const words = [...tour.matchAll(/(?:button|pick)\('([^']+)'/g)].map(m => m[1]).concat('Covered', 'Unproven', 'Original evidence')
assert(words.length > 9)
for (const word of words) assert(demo.includes(word), 'the demo no longer has "' + word + '"')
console.log('ok · 16 cable states · visit · sign-in rule · links · tour')

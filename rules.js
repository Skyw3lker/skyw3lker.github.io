// Everything on the page that decides something, without any DOM. Check it with: node test.js

// ---------- The log of this page ----------
// Four things an alert needs. The visitor can cut each of them.
export const PAIRS = ['delivery', 'time', 'fields', 'rule']
export const RULE = { events: 5, seconds: 10 }
export const HEARTBEAT = 5000
const SILENT = 12000
const DUBAI = 4 * 3600e3

// The source writes Dubai time with its offset. A cut fields pair renames a key, as a product update can.
export function rawLine(now, action, target, cut = {}) {
  const local = new Date(now + DUBAI).toISOString().slice(0, 23)
  return `${local}+04:00 web ${cut.fields ? 'act' : 'action'}="${action}" target="${target.replaceAll('"', "'")}"`
}

// The parser. A cut time pair ignores the offset, so Dubai time is read as UTC.
export function parseLine(raw, cut = {}) {
  const [, stamp, zone, rest] = raw.match(/^(\S+)([+-]\d\d:\d\d) web (.*)$/)
  const fields = Object.fromEntries([...rest.matchAll(/(\w+)="([^"]*)"/g)].map(m => [m[1], m[2]]))
  return { time: Date.parse(stamp + (cut.time ? 'Z' : zone)), action: fields.action ?? '', target: fields.target ?? '' }
}

// The rule: five test events within ten seconds.
export function fires(events, now, ruleOn = true) {
  const matches = events.filter(e => e.action === 'test' && e.time <= now && e.time > now - RULE.seconds * 1000)
  return ruleOn && matches.length >= RULE.events
}

// Finds what is broken from the evidence alone. It never looks at what the visitor has cut.
// Without events nobody can judge their time or their fields, so those two stay "unknown".
export function diagnose({ sent, events, now, ruleOn }) {
  const arrived = events.length > 0
  return {
    delivery: events.length < sent ? 'cut' : 'ok',
    time: !arrived ? 'unknown' : events.some(e => Math.abs(e.time - now) > 60e3) ? 'cut' : 'ok',
    fields: !arrived ? 'unknown' : events.some(e => !e.action) ? 'cut' : 'ok',
    rule: ruleOn ? 'ok' : 'cut'
  }
}

// Rebuilds a visit from the stored events. Lost, misdated and unreadable events leave a hole in it.
export function rebuild(events, now) {
  const dated = events.filter(e => e.time <= now)
  const good = dated.filter(e => e.action).sort((a, b) => a.time - b.time)
  const from = Math.min(now, ...good.map(e => e.time))
  const bars = [], gaps = []
  let bar = null, last = from, away = false
  const close = at => { if (bar) bars.push({ ...bar, to: at }); bar = null }
  const silence = at => { if (at - last > SILENT) { close(last); gaps.push({ from: last, to: at, away }) } }
  for (const e of good) {
    silence(e.time)
    away = e.action === 'hide'
    if (away) close(e.time)
    else if (['view', 'show', 'heartbeat'].includes(e.action) && bar?.id !== e.target) {
      close(e.time)
      bar = { id: e.target, from: e.time }
    }
    last = e.time
  }
  silence(now)
  close(now)
  return {
    from, bars, gaps,
    marks: good.filter(e => ['click', 'test'].includes(e.action)),
    misdated: events.length - dated.length,
    unreadable: dated.length - good.length
  }
}

// ---------- The sign-in rule ----------
// The same algorithm as lab/correlate.py: event time, one counter for each key, every success clears its counter.
export const SIGNINS = [
  [0, 7, 'DENY'], [45, 7, 'DENY'], [90, 7, 'DENY'], [135, 7, 'DENY'], [180, 7, 'DENY'], [210, 8, 'OK'], [240, 7, 'OK'], [270, 7, 'PENDING']
].map(([time, host, result], i) => ({ line: i + 1, time, account: 'demo07', source: '192.0.2.' + host, result }))

export function correlate(events, { minutes = 5, threshold = 5, byAddress = true } = {}) {
  const alerts = [], rejected = [], successes = [], failures = new Map()
  for (const e of [...events].sort((a, b) => a.time - b.time)) {
    if (!['OK', 'DENY'].includes(e.result)) { rejected.push(e.line); continue }
    const key = byAddress ? e.account + '|' + e.source : e.account
    const recent = (failures.get(key) ?? []).filter(f => f.time >= e.time - minutes * 60)
    if (e.result === 'DENY') { failures.set(key, [...recent, e]); continue }
    const hit = { line: e.line, time: e.time, source: e.source, failures: recent.map(f => f.line), foreign: recent.filter(f => f.source !== e.source).length }
    successes.push(hit)
    if (recent.length >= threshold) alerts.push(hit)
    failures.delete(key)
  }
  return { alerts, rejected, successes }
}

// The same rule for each platform, with the values that the visitor has chosen.
export const LANGUAGES = {
  python: {
    name: 'Python',
    code: ({ minutes, threshold, byAddress }) => `WINDOW = timedelta(minutes=${minutes})
THRESHOLD = ${threshold}

for event, number in sorted(events, key=lambda item: item[0].time):
    key = ${byAddress ? '(event.account, event.source)' : 'event.account'}
    recent = failures[key]
    while recent and recent[0][0] < event.time - WINDOW:
        recent.popleft()
    if event.outcome == "failure":
        recent.append((event.time, number))
        continue
    if len(recent) >= THRESHOLD:
        alerts.append(evidence(event, recent))
    failures.pop(key)`,
    note: 'Shortened from the public lab. It sorts by event time, and every success clears its own counter.'
  },
  qradar: {
    name: 'IBM QRadar',
    code: ({ minutes, threshold, byAddress }) => {
      const same = byAddress ? 'Username, Source IP' : 'Username'
      return `Rule 1: Repeated sign-in failures
  when an event matches any of the following
       BB:CategoryDefinition: Authentication Failures
  and when at least ${threshold} events are seen with the same ${same}
       in ${minutes} minutes

Rule 2: Success after repeated failures
  when BB:CategoryDefinition: Authentication Success
       match at least 1 times in ${minutes} minutes after any of
       Repeated sign-in failures match with the same ${same}`
    },
    note: 'Two rules mean two windows, so the whole sequence can take twice as long as you set. QRadar also counts by arrival time: a delayed batch can miss both.'
  },
  sentinel: {
    name: 'Microsoft Sentinel',
    code: ({ minutes, threshold, byAddress }) => {
      const keys = byAddress ? 'UserPrincipalName, IPAddress' : 'UserPrincipalName'
      return `let lookback = ${minutes}m;
let minFailures = ${threshold};
let failures = SigninLogs
    | where ResultType != "0"
    | project FailedAt = TimeGenerated, ${keys};
SigninLogs
| where ResultType == "0"
| project SignedInAt = TimeGenerated, UserPrincipalName, IPAddress
| join kind=inner failures on ${keys}
| where FailedAt between (SignedInAt - lookback .. SignedInAt)
| summarize Failures = count(), FirstFailure = min(FailedAt)
    by SignedInAt, UserPrincipalName, IPAddress
| where Failures >= minFailures`
    },
    note: 'Nothing resets after a success here. Two successes inside one window give two results, so the analytics rule needs alert grouping.'
  },
  elastic: {
    name: 'Elastic',
    code: ({ minutes, threshold, byAddress }) => `sequence by user.name${byAddress ? ', source.ip' : ''} with maxspan=${minutes}m
  [ authentication where event.outcome == "failure" ] with runs=${threshold}
  [ authentication where event.outcome == "success" ]`,
    note: 'The shortest version, because EQL knows sequences. It depends on ECS field names: if the parser leaves event.outcome empty, the query stays silent without an error.'
  },
  splunk: {
    name: 'Splunk',
    code: ({ minutes, threshold, byAddress }) => {
      const keys = byAddress ? 'user, src' : 'user'
      return `index=auth action IN ("failure", "success")
| sort 0 _time
| streamstats time_window=${minutes}m
    count(eval(action="failure")) AS failures BY ${keys}
| where action="success" AND failures >= ${threshold}`
    },
    note: 'The sort matters. Search results come newest first, and without it the failures after a success would be counted instead of those before it.'
  }
}

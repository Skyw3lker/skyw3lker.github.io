export const $ = (selector, root = document) => root.querySelector(selector)
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
export const wait = ms => new Promise(done => setTimeout(done, ms))
export const still = matchMedia('(prefers-reduced-motion: reduce)')

export function h(tag, props = {}, ...kids) {
  const el = Object.assign(document.createElement(tag), props)
  el.append(...kids)
  return el
}

// Calls fn with true or false when the element enters or leaves the screen.
export function onScreen(el, fn, margin = '0px') {
  new IntersectionObserver(entries => fn(entries.at(-1).isIntersecting), { rootMargin: margin }).observe(el)
}

// One chart for every timeline on this page: rows of bars and marks on a shared time axis.
// rows: [{label, items: [{from, to?, el}]}], zones: [{from, to, el}] lie behind all rows.
export function lanes(box, { from, to, ticks, rows, zones = [] }) {
  const place = item => {
    item.el.style.left = 100 * (item.from - from) / (to - from) + '%'
    if (item.to !== undefined) item.el.style.width = 100 * (item.to - item.from) / (to - from) + '%'
    return item.el
  }
  box.replaceChildren(
    h('div', { className: 'zones' }, ...zones.map(place)),
    ...rows.map(row => h('div', { className: 'lane' }, h('b', { textContent: row.label }), h('div', { className: 'track' }, ...row.items.map(place)))),
    h('div', { className: 'axis', ariaHidden: 'true' }, ...ticks.map(tick => place({ from: tick.at, el: h('span', { textContent: tick.text }) }))))
}

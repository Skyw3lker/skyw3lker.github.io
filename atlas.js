// Standalone teaching examples. No application endpoints or operational data.
const scenarios = [
  {
    expected: 28, missing: 2, extra: 0, disabled: 0,
    check: 'Two expected hosts are silent. Compare their last source timestamps with collector receipts before changing the rule.',
    fix: 'Simulate restoring two sources',
    result: 'Both hosts are reporting again. Check the missing time interval for a backlog and confirm that recent events parse correctly.'
  },
  {
    expected: 45, missing: 0, extra: 0, disabled: 3,
    check: 'All hosts are reporting, but three use cases have only disabled rules. Check the reason for each exception and test approved replacements.',
    fix: 'Simulate three validated rules',
    result: 'Each use case now has an enabled rule in this example. Record both positive and negative test results before closing the review.'
  },
  {
    expected: 16, missing: 1, extra: 1, disabled: 0,
    check: 'The total host count looks right, but one expected host is absent and one is unlisted. Compare stable device IDs to check for a rename.',
    fix: 'Simulate a verified rename',
    result: 'The identifiers match in this scenario. Updating the inventory restores the mapping without adding a second device.'
  }
]
const byId = id => document.getElementById(id)
const tenant = byId('tenant')
const compare = byId('compare')
function review(fixed) {
  const item = scenarios[tenant.selectedIndex]
  const count = item.expected - (fixed ? 0 : item.missing)
  byId('coverage').textContent = count + ' of ' + item.expected + ' expected assets reporting'
  byId('ratio').textContent = Math.round(100 * count / item.expected) + '%'
  byId('bar').max = item.expected
  byId('bar').value = count
  const list = byId('findings')
  list.replaceChildren()
  for (const [label, value] of [['Missing assets',item.missing],['Unlisted hosts',item.extra],['Use cases with disabled rules only',item.disabled]]) {
    const key = document.createElement('dt')
    const number = document.createElement('dd')
    key.textContent = label
    number.textContent = fixed ? 0 : value
    if (!fixed && value) number.className = 'attention'
    list.append(key, number)
  }
  byId('action').textContent = fixed ? item.result : item.check
  compare.textContent = fixed ? 'Reset scenario' : item.fix
  compare.setAttribute('aria-pressed', String(fixed))
}
tenant.onchange = () => review(false)
compare.onclick = () => review(compare.getAttribute('aria-pressed') !== 'true')
review(false)

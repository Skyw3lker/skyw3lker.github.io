(() => {
'use strict';
const tenant = document.getElementById('tenant');
const scope = document.querySelector('.scope-lab');
if (!tenant || !scope) return;
const data = [
[{name:'Branch switch', method:'Syslog', status:'Pending'}, {name:'Windows Security', method:'Agent', status:'Reporting'}],
[{name:'Edge gateway', method:'Syslog', status:'Stale'}],
[]
];
let selected = null;
const panel = document.createElement('section');
panel.className = 'source-lab';
panel.innerHTML = `
<h2>Log source onboarding lab</h2>
<p>Explore a simulated source lifecycle after scope review. Nothing configures a collector or queries a SIEM. Use fictional data only; changes reset on refresh.</p>
<p id="sl-client"></p>
<form id="sl-form"><div class="sl-grid">
<label>Sample source name <input name="name" required maxlength="80" placeholder="e.g. Branch switch"></label>
<label>Proposed method <select name="method"><option>Syslog</option><option>Agent</option><option>API</option><option>Other / unknown</option></select></label>
</div><button type="submit">Add pending source</button></form>
<p>Scope entries and source records are separate in this prototype; adding one does not configure the other.</p>
<div class="sl-grid"><label>Search <input id="sl-query" placeholder="Name or method"></label>
<label>Status <select id="sl-filter"><option>All statuses</option><option>Pending</option><option>Reporting</option><option>Stale</option></select></label></div>
<div id="sl-list" aria-live="polite"></div><div id="sl-detail"></div>
`;
scope.insertAdjacentElement('afterend', panel);
const style = document.createElement('style');
style.textContent = `
.source-lab{grid-column:1/-1;margin:2rem 0;padding:1.4rem;border:1px solid #31566b;border-radius:12px;background:#132332;color:#e7f0f5}
.source-lab h2,.source-lab h3{margin:0 0 .7rem}.source-lab p{line-height:1.55}
.sl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:.8rem}
.source-lab label{display:block;font-size:.9rem}
.source-lab input,.source-lab select{display:block;width:100%;box-sizing:border-box;margin:.3rem 0 .7rem;padding:.6rem;color:#e7f0f5;background:#0d1a25;border:1px solid #496478;border-radius:5px}
.source-lab button{margin:.3rem .5rem .7rem 0;padding:.6rem .85rem;border:1px solid #54cce0;border-radius:5px;background:#17445a;color:#fff;cursor:pointer}
.source-lab button:disabled{opacity:.55;cursor:default}
#sl-detail{border-top:1px solid #31566b;margin-top:1rem;padding-top:1rem}
`;
document.head.append(style);
const $ = id => document.getElementById(id);
const form = $('sl-form'), query = $('sl-query'), filter = $('sl-filter');
const list = $('sl-list'), detail = $('sl-detail');
const summary = document.createElement('div');
summary.id = 'sl-summary'; summary.hidden = true; panel.append(summary);
const idx = () => Math.max(0, tenant.selectedIndex);
function make(tag, value) {
const node = document.createElement(tag); node.textContent = value; return node;
}
function render() {
const records = data[idx()] || [];
$('sl-client').textContent = 'Sample environment: ' + tenant.options[idx()].textContent;
summary.replaceChildren(make('h4', 'Simulated source onboarding'));
summary.append(make('p', 'These examples are separate from the coverage totals and do not represent live ingestion.'));
if (!records.length) summary.append(make('p', 'No sample sources for this environment.'));
records.forEach(r => summary.append(make('p', r.name + ' | ' + r.method + ' | ' + r.status)));
const q = query.value.trim().toLowerCase();
const shown = records.filter(r => (r.name + ' ' + r.method).toLowerCase().includes(q) && (filter.value === 'All statuses' || r.status === filter.value));
if (!shown.includes(selected)) selected = null;
list.replaceChildren(make('h3', 'Source inventory: ' + shown.length + ' of ' + records.length));
if (!shown.length) list.append(make('p', records.length ? 'No matching sample sources.' : 'No sample sources yet. Add one above.'));
shown.forEach(r => {
const row = document.createElement('div');
row.append(make('span', r.name + ' | ' + r.method + ' | ' + r.status));
const button = make('button', 'View details'); button.type = 'button';
button.setAttribute('aria-label', 'View details for ' + r.name);
button.addEventListener('click', () => { selected = r; showDetails(); });
row.append(button); list.append(row);
});
showDetails();
}
function showDetails() {
detail.replaceChildren();
if (!selected) { detail.append(make('p', 'Select a sample source to explore its status.')); return; }
detail.append(make('h3', 'Source details'));
detail.append(make('p', selected.name + ' | Proposed method: ' + selected.method + ' | Simulated status: ' + selected.status));
const guidance = {
Pending: 'Clarify scope and technical details before planning onboarding.',
Reporting: 'This is a simulated healthy state, not evidence of event delivery.',
Stale: 'In a real workflow, investigate last-seen and the collection path.'
};
detail.append(make('p', guidance[selected.status]));
['Pending', 'Reporting', 'Stale'].forEach(status => {
const button = make('button', 'Simulate ' + status.toLowerCase());
button.type = 'button'; button.disabled = selected.status === status;
button.addEventListener('click', () => { selected.status = status; render(); detail.focus(); });
detail.append(button);
});
}
detail.tabIndex = -1; detail.setAttribute('aria-live', 'polite');
style.textContent += '.source-lab span{margin-right:.7rem}';
const nameField = form.elements.namedItem('name');
const methodField = form.elements.namedItem('method');
nameField.addEventListener('input', () => nameField.setCustomValidity(''));
form.addEventListener('submit', event => {
event.preventDefault();
const name = nameField.value.trim();
if (!name) { nameField.setCustomValidity('Enter a non-blank sample name.'); nameField.reportValidity(); return; }
if (!data[idx()]) data[idx()] = [];
selected = { name, method: methodField.value, status: 'Pending' };
data[idx()].push(selected);
form.reset(); query.value = ''; filter.value = 'All statuses'; render(); detail.focus();
});
query.addEventListener('input', render);
filter.addEventListener('change', render);
tenant.addEventListener('change', () => {
selected = null; form.reset(); nameField.setCustomValidity('');
query.value = ''; filter.value = 'All statuses'; render();
});
document.addEventListener('scope-candidate', e => { const c = e.detail; if (!c || c.tenant !== idx()) return; nameField.value = c.name.slice(0, 80); const match = Array.from(methodField.options).find(o => o.value.toLowerCase() === c.method.toLowerCase()); methodField.value = match ? match.value : methodField.options[3].value; nameField.setCustomValidity(''); nameField.focus(); });
render();
})();

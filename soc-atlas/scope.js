(() => {
'use strict';
const tenant = document.getElementById('tenant');
const anchor = document.querySelector('.boundary');
if (!tenant || !anchor) return;
const states = ['Pending', 'Approved', 'Excluded', 'Out of scope'];
const records = [[{vendor:'Cisco', product:'Switch', platform:'', os:'', version:'', deployment:'On-premises', method:'Syslog', status:'Pending'}], [], []];
const changes = [[], [], []];
let editing = null;
const panel = document.createElement('section');
panel.className = 'scope-lab';
panel.innerHTML = `
<h2>Scope validation lab</h2>
<p>Document technologies before onboarding and identify missing technical details. This is a simulated workflow, not a compatibility check or an implemented customer portal. Changes stay in this page until refresh; no data is sent to SOC Atlas.</p>
<p id="scope-client"></p>
<form id="scope-form">
<div class="scope-grid">
<label>Vendor <input name="vendor" required maxlength="100" placeholder="Cisco"></label>
<label>Product <input name="product" required maxlength="100" placeholder="Switch"></label>
<label>Platform / model <input name="platform" maxlength="100" placeholder="e.g. Catalyst"></label>
<label>Operating system <input name="os" maxlength="100" placeholder="e.g. IOS-XE"></label>
<label>Version <input name="version" maxlength="100"></label>
<label>Deployment type <input name="deployment" maxlength="100" placeholder="On-premises, cloud, hybrid"></label>
<label>Integration method <input name="method" maxlength="100" placeholder="Syslog, API, agent"></label>
<label>Scope status <select name="status"><option>Pending</option><option>Approved</option><option>Excluded</option><option>Out of scope</option></select></label>
<label>Compatibility review (simulated)
<select name="support"><option>Not assessed</option><option>Unclear</option>
<option>Unsupported</option><option>Reviewed in demo</option></select></label>
<label>Product module, if applicable <input name="module" maxlength="100"></label>
</div>
<div class="scope-actions">
<button type="submit" id="scope-save">Add technology</button>
<button type="button" id="scope-cancel" hidden>Cancel edit</button></div>
</form>
<h3>Technologies for this sample client</h3>
<div id="scope-list" aria-live="polite"></div>
<button type="button" id="scope-report-button">Generate validation report</button>
<label id="scope-report-label" hidden>Structured report
<textarea id="scope-report" rows="12" readonly></textarea></label>
<p class="scope-note">Status is a demo decision, not proof of support or approval.
Production isolation, persistence, approvals and integration validation require backend controls.</p>`;
anchor.insertAdjacentElement('afterend', panel);
const style = document.createElement('style');
style.textContent = `
.scope-lab{grid-column:1/-1;margin:2rem 0;padding:1.4rem;border:1px solid #31566b;border-radius:12px;background:#132332;color:#e7f0f5}
.scope-lab h2,.scope-lab h3{margin:0 0 .7rem}.scope-lab p{line-height:1.55}
.scope-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:.8rem}
.scope-lab label{display:block;font-size:.9rem}
.scope-lab input,.scope-lab select,.scope-lab textarea{display:block;width:100%;box-sizing:border-box;margin:.3rem 0 .7rem;padding:.6rem;color:#e7f0f5;background:#0d1a25;border:1px solid #496478;border-radius:5px}
.scope-lab button{margin:.3rem .5rem .7rem 0;padding:.6rem .85rem;border:1px solid #54cce0;border-radius:5px;background:#17445a;color:#fff;cursor:pointer}
.scope-item button::after{content:none}
.scope-item button:disabled{opacity:.5;cursor:not-allowed}
.scope-item{border-top:1px solid #31566b;padding:1rem 0}.scope-item h4{margin:0 0 .3rem}.scope-item p{margin:.3rem 0}
.scope-note{font-size:.85rem;color:#b9ced7}.scope-lab textarea{resize:vertical}.scope-lab [hidden]{display:none!important}`;
document.head.append(style);
const $ = id => panel.querySelector('#scope-' + id);
const form = $('form'), list = $('list'), report = $('report'), reportLabel = $('report-label');
const keys = ['vendor','product','platform','os','version','deployment','method','status','support','module'];
const idx = () => tenant.selectedIndex;
const el = (tag, value) => Object.assign(document.createElement(tag), {textContent:value});
const reset = () => { editing = null; form.reset(); $('save').textContent = 'Add technology'; $('cancel').hidden = true; };
const gaps = r => {
const a = ['platform','os','version','deployment','method'].filter(k => !r[k]);
if (/cisco/i.test(r.vendor) && /switch/i.test(r.product) && (!r.platform || /^(cisco\s*)?switch$/i.test(r.platform))) a.push('Clarify Cisco platform (e.g. Catalyst or Nexus)');
if (/^(unknown|switch|cisco)$/i.test(r.os || '')) a.push('Clarify the OS (e.g. IOS-XE or NX-OS)');
if (r.support !== 'Reviewed in demo') a.push('Compatibility: ' + (r.support || 'Not assessed'));
return a;
};
const details = r => keys.slice(2).map(k => k + ': ' + (r[k] || 'Not specified')).join(' | ');
const impact = r => ['Excluded','Out of scope'].includes(r.status) ? 'No onboarding planned; review scope changes.' : (r.status !== 'Approved' || gaps(r).length ? 'Resolve scope and technical gaps before onboarding.' : 'Demo candidate only; verify integration and approvals.');
function render() {
const n = idx();
$('client').textContent = 'Selected sample client: ' + tenant.options[n].textContent;
list.replaceChildren();
if (!records[n].length) list.textContent = 'No technologies for this sample client yet.';
records[n].forEach((r, i) => {
const item = el('article', ''); item.className = 'scope-item';
item.append(el('h4', r.vendor + ' ' + r.product + ' - ' + r.status), el('p', details(r)));
item.append(el('p', 'Gaps: ' + (gaps(r).join('; ') || 'None reported')), el('p', 'Onboarding impact: ' + impact(r)));
const b = el('button', 'Edit'); b.type = 'button';
b.onclick = () => {
editing = i;
keys.forEach(k => { form.elements.namedItem(k).value = r[k] || (k === 'support' ? 'Not assessed' : ''); });
$('save').textContent = 'Save changes'; $('cancel').hidden = false;
form.elements.namedItem('vendor').focus();
};
const candidate = el('button', 'Prepare source candidate');
candidate.type = 'button'; candidate.disabled = r.status !== 'Approved' || gaps(r).length > 0;
candidate.title = candidate.disabled ? 'Approve and resolve gaps first' : 'Prefill a simulated source for review';
candidate.onclick = () => document.dispatchEvent(new CustomEvent('scope-candidate', {
detail: {tenant: n, name: r.vendor + ' ' + r.product, method: r.method}
}));
item.append(b, candidate); list.append(item);
});
}
form.addEventListener('submit', e => {
e.preventDefault();
const n = idx(), r = Object.fromEntries(keys.map(k => [k, form.elements.namedItem(k).value.trim()]));
if (editing === null) {
records[n].push(r);
changes[n].push('Added ' + r.vendor + ' ' + r.product + '; review onboarding requirements.');
} else {
const old = records[n][editing];
const changed = keys.filter(k => (old[k] || '') !== r[k]).map(k => k + ': ' + (old[k] || '-') + ' -> ' + (r[k] || '-'));
records[n][editing] = r;
if (changed.length) changes[n].push('Updated ' + old.vendor + ' ' + old.product + ': ' + changed.join('; ') + '; review collection requirements.');
}
reset(); report.value = ''; reportLabel.hidden = true; render();
});
$('cancel').addEventListener('click', reset);
tenant.addEventListener('change', () => { reset(); report.value = ''; reportLabel.hidden = true; render(); });
$('report-button').addEventListener('click', () => {
const n = idx(), rows = records[n], active = rows.filter(r => !['Excluded','Out of scope'].includes(r.status));
const blockers = active.filter(r => r.status !== 'Approved' || gaps(r).length);
const lines = ['SOC ATLAS - SCOPE VALIDATION (SIMULATED)', 'Sample client: ' + tenant.options[n].textContent];
lines.push(states.map(s => s + ': ' + rows.filter(r => r.status === s).length).join(' | '));
lines.push('Onboarding review: ' + (!active.length ? 'No in-scope technologies' : blockers.length ? blockers.length + ' need review' : 'Candidate only; verify before onboarding'), '', 'TECHNOLOGIES');
rows.forEach((r, i) => { lines.push('', (i + 1) + '. ' + r.vendor + ' / ' + r.product, ...keys.map(k => k + ': ' + (r[k] || 'Not provided')), 'Review: ' + (gaps(r).join('; ') || 'No missing details detected; support must still be verified.')); });
lines.push('', 'CHANGE LOG', ...(changes[n].length ? changes[n] : ['No changes in this session.']), '', 'Simulation only. This report does not confirm integration support or authorize onboarding.');
report.value = lines.join('\n'); reportLabel.hidden = false;
});
render();
})();

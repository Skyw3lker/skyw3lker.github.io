(() => {
'use strict';
const root = document.getElementById('soc-atlas');
const tenant = document.getElementById('tenant');
if (!root || !tenant) return;
const panel = document.createElement('section');
panel.id = 'perspective';
panel.innerHTML = `
<p class="pv-eyebrow">EXPERIENCE PREVIEW / SYNTHETIC DATA</p>
<h2>Two perspectives, one workflow</h2>
<p>Choose a sample client in the MSSP view, then preview what that client could see. This is a concept, not an authenticated customer portal.</p>
<div class="pv-switch" aria-label="Perspective">
<button type="button" id="pv-mssp" aria-pressed="true">MSSP workspace</button>
<button type="button" id="pv-customer" aria-pressed="false">Customer preview</button>
</div>
<p class="pv-note">No real tenant isolation is provided by this static demo. Do not enter customer data.</p>
<div id="pv-body" hidden>
<h3 id="pv-client"></h3>
<nav class="pv-nav" aria-label="Customer preview sections">
<button type="button" data-page="overview">Overview</button>
<button type="button" data-page="scope">Scope</button>
<button type="button" data-page="actions">Actions</button>
<button type="button" data-page="report">Report</button>
</nav>
<div id="pv-content" aria-live="polite"></div>
</div>`;
root.prepend(panel);
const style = document.createElement('style');
style.textContent = `
#perspective{grid-column:1/-1;margin:0 0 1rem;padding:1.4rem;border:1px solid #31566b;border-radius:12px;background:#132332;color:#e7f0f5}
#perspective h2,#perspective h3{margin:.4rem 0;color:#e7f0f5}#perspective p{line-height:1.55}
#perspective .pv-eyebrow{font-size:.75rem;letter-spacing:.12em;color:#71cfe0}
#perspective .pv-note{font-size:.85rem;color:#b9cbd7}
#perspective button{padding:.6rem;margin:.2rem;cursor:pointer}
#perspective button[aria-pressed="true"]{background:#71cfe0;color:#102836}
#perspective [hidden],#soc-atlas.is-customer > :not(#perspective){display:none!important}
#pv-content{margin-top:1rem;padding:1rem;border:1px solid #31566b}
#pv-content pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}
#pv-content dl{display:grid;grid-template-columns:1fr auto}
#pv-content dd{margin:0}
`;
document.head.append(style);
style.textContent += '#perspective .pv-nav{display:flex;flex-wrap:wrap;gap:.25rem;position:static;background:transparent;padding:0;box-shadow:none}';
const $ = id => document.getElementById(id);
const content = $('pv-content');
let page = 'overview';
function add(tag, value) {
const node = document.createElement(tag);
node.textContent = value;
content.append(node);
}
function copy(id) {
const source = $(id);
if (!source) return;
const node = source.cloneNode(true);
node.removeAttribute('id');
node.removeAttribute('aria-live');
node.removeAttribute('hidden');
node.querySelectorAll('button').forEach(button => button.remove());
content.append(node);
}
function render() {
content.replaceChildren();
$('pv-client').textContent = tenant.options[tenant.selectedIndex].textContent;
panel.querySelectorAll('[data-page]').forEach(button => {
button.setAttribute('aria-pressed', String(button.dataset.page === page));
});
if (page === 'overview') {
add('h4', 'Inventory visibility');
add('p', $('coverage').textContent + ' (' + $('ratio').textContent + ')');
copy('findings');
copy('sl-summary');
copy('ops-summary');
add('p', 'Synthetic inventory comparison, not live ingestion health.');
add('p', 'Detailed incident and collector views are not implemented in this preview.');
}
if (page === 'scope') {
add('h4', 'Documented scope');
add('p', 'Read-only simulation. Status and compatibility are not verified.');
copy('scope-list');
}
if (page === 'actions') {
add('h4', 'Suggested follow-up');
add('p', $('action').textContent);
add('p', 'Customer: clarify missing technical details with the provider. These are examples, not assigned tasks.');
copy('scope-list');
}
if (page === 'report') {
add('h4', 'Scope validation report');
const generator = $('scope-report-button');
if (generator) generator.click();
const report = $('scope-report');
add('pre', report && report.value ? report.value : 'No scope report available.');
}
}
function setMode(customer) {
root.classList.toggle('is-customer', customer);
$('pv-body').hidden = !customer;
$('pv-mssp').setAttribute('aria-pressed', String(!customer));
$('pv-customer').setAttribute('aria-pressed', String(customer));
if (customer) render();
}
$('pv-mssp').addEventListener('click', () => setMode(false));
$('pv-customer').addEventListener('click', () => setMode(true));
panel.querySelectorAll('[data-page]').forEach(button => {
button.addEventListener('click', () => { page = button.dataset.page; render(); });
});
tenant.addEventListener('change', () => {
if (root.classList.contains('is-customer')) render();
});
setMode(false);
})();

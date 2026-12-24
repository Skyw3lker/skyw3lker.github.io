(() => {
'use strict';
const root = document.getElementById('soc-atlas');
const tenant = document.getElementById('tenant');
if (!root || !tenant) return;
const panel = document.createElement('section');
panel.id = 'ops-lab';
panel.innerHTML = `
<small>OPERATIONS WALKTHROUGH / SYNTHETIC DATA</small>
<h2>From onboarding to service review</h2>
<p>Explore a lightweight service lifecycle, collector signal and incident workflow for the selected sample client. These are independent simulations, not live operations.</p>
<p id="ops-client"></p>
<div class="ops-grid">
<article><h3>Customer lifecycle</h3><p id="ops-stage"></p><p id="ops-next"></p><button type="button" id="ops-advance">Advance demo stage</button></article>
<article><h3>Collector signal</h3><p id="ops-health"></p><p>Example infrastructure signal only; it is not connected to the source inventory or a real collector.</p><button type="button" id="ops-toggle">Toggle sample signal</button></article>
<article><h3>Incident desk</h3><p id="ops-case"></p><p>Review the example and move it through triage. No alert, ticket or notification is created.</p><button type="button" id="ops-triage">Advance triage</button></article>
</div>
<p><button type="button" id="ops-reset">Reset lifecycle stage</button></p><div id="ops-summary" hidden></div>
<h3>Explore the SOC workflow</h3>
<p>These areas show how the pieces fit together. The public demo is disconnected; a concept is not a production capability.</p>
<details><summary>Customer management and lifecycle</summary><p>Select a sample client, validate scope, prepare sources, monitor and review offboarding. The stage control is a demo checklist; it does not provision, revoke access or delete data.</p></details>
<details><summary>Infrastructure, integrations and administration</summary><p>Collector health, configuration and integrations affect whether telemetry reaches the SOC. The signal above is simulated; credentials, deployment and real integrations are not managed here.</p></details>
<details><summary>Environment and ingestion visibility</summary><p>Compare expected and observed assets in Coverage review, then search and filter simulated log sources in the source lab. Its states do not measure live ingestion.</p></details>
<details><summary>Detection and incident operations</summary><p>Coverage review illustrates detection gaps, while the incident desk illustrates triage. The reference application exposes use-case and rule-health views; this page does not execute rules or manage real incidents.</p></details>
<details><summary>Service delivery, reports and responsibilities</summary><p>Generate a scope validation report in the scope lab and review the customer preview for examples of follow-up. Metrics, reports and actions are synthetic and are not assigned or sent.</p></details>
<h3>Sample service portfolio</h3><p>Use the client selector above to inspect a sample. All states reset on refresh.</p><div id="ops-portfolio"></div>
<p class="ops-note">This browser demo is disconnected. Authentication, isolation, persistence, authorization and operational integrations require backend controls.</p>
`;
root.append(panel);
const style = document.createElement('style');
style.textContent = `
#ops-lab{grid-column:1/-1;margin:1.5rem 0;padding:1.4rem;border:1px solid #31566b;border-radius:12px;background:#123232;color:#e7f0f5}
#ops-lab .ops-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.8rem}
#ops-lab article,#ops-portfolio p{padding:1rem;border:1px solid #31566b;border-radius:8px;background:#0d1a25}
#ops-lab button{margin:.3rem .4rem .3rem 0;padding:.6rem .8rem;border:1px solid #54cce0;border-radius:5px;background:#17445a;color:#fff;cursor:pointer}
#ops-lab details{border-top:1px solid #31566b;padding:.7rem 0}#ops-lab summary{cursor:pointer;font-weight:600}
#ops-lab p{line-height:1.55}#ops-lab small{color:#71cfe0;letter-spacing:.12em}#ops-lab [hidden]{display:none!important}
#ops-lab #ops-stage{min-height:3.2em}#ops-lab #ops-next{min-height:6.5em}
`;
document.head.append(style);
const setup = document.createElement('article');
setup.innerHTML = '<h3>Integration readiness</h3><p id="ops-ready"></p><p>Sample configuration only; no credentials or integrations are changed.</p><button type="button" id="ops-config">Toggle demo readiness</button>';
panel.querySelector('.ops-grid').append(setup);
const $ = id => document.getElementById(id);
const stages = ['Scope review', 'Source preparation', 'Monitoring', 'Offboarding review'];
const cases = ['Repeated sign-in failures', 'Suspicious process alert', 'Unusual network connection'];
const states = ['New', 'Investigating', 'Closed'];
const data = [{stage:2, health:true, ready:true, triage:0}, {stage:1, health:false, ready:false, triage:1}, {stage:0, health:true, ready:false, triage:0}];
const next = ['Resolve scope gaps before onboarding.', 'Prepare an approved scope candidate, then add a pending source.', 'Review coverage and source states against evidence.', 'Review handover; no access revocation or deletion occurs.'];
const selected = () => Math.min(2, Math.max(0, tenant.selectedIndex));
function render() {
const i = selected(), d = data[i];
$('ops-client').textContent = 'Selected sample client: ' + tenant.options[i].textContent;
$('ops-stage').textContent = 'Demo stage: ' + stages[d.stage];
$('ops-next').textContent = next[d.stage];
$('ops-health').textContent = 'Sample collector: ' + (d.health ? 'Healthy signal' : 'Stale signal');
$('ops-ready').textContent = 'Demo readiness: ' + (d.ready ? 'Ready for review' : 'Pending');
$('ops-case').textContent = 'Example: ' + cases[i] + ' | ' + states[d.triage];
$('ops-summary').textContent = 'Simulated service: ' + stages[d.stage] + ' | Collector: ' + (d.health ? 'Healthy' : 'Stale') + ' | Integration: ' + (d.ready ? 'Ready for review' : 'Pending') + ' | Example incident: ' + cases[i] + ' (' + states[d.triage] + '). No live data.';
$('ops-portfolio').replaceChildren(...data.map((x,j) => {
const p = document.createElement('p');
p.textContent = tenant.options[j].textContent + ' | ' + stages[x.stage] + ' | Collector: ' + (x.health ? 'Healthy' : 'Stale') + ' | Incident: ' + states[x.triage];
return p;
}));
}
['ops-stage','ops-health','ops-ready','ops-case'].forEach(id => $(id).setAttribute('aria-live','polite'));
$('ops-advance').onclick = () => { const d = data[selected()]; d.stage = (d.stage + 1) % stages.length; render(); };
$('ops-reset').onclick = () => { data[selected()].stage = 0; render(); };
$('ops-toggle').onclick = () => { const d = data[selected()]; d.health = !d.health; render(); };
$('ops-config').onclick = () => { const d = data[selected()]; d.ready = !d.ready; render(); };
$('ops-triage').onclick = () => { const d = data[selected()]; d.triage = (d.triage + 1) % states.length; render(); };
tenant.addEventListener('change', render);
render();
})();
'use strict'
const A=Atlas, $=s=>document.querySelector(s), modal=$('dialog')
let data=A.init(),cid=1,view='overview',portal=false,daily=false,actions=[],submit,filter={},timer
const client=()=>data.clients.find(x=>x.id===cid)
const active=()=>data.clients.filter(x=>!A.archived(x))
const stats=list=>A.stats(list,data.now)
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pct=(x,y)=>y?Math.round(x/y*100)+'%':'—'
const percent=n=>n===null?'—':n+'%'
const paths={
 scorecard:'M4 18a9 9 0 1 1 16 0M12 14l4-5',sync:'M20 11a8 8 0 0 0-14-4L3 10M3 5v5h5M4 13a8 8 0 0 0 14 4l3-3M21 19v-5h-5',
 telemetry:'M4 14a9 9 0 0 1 16 0M8 14a4.5 4.5 0 0 1 8 0M12 14v7',readiness:'M9 3h6v3H9zM9 5H5v16h14V5h-4M9 13l2 2 4-4',
 engine:'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
 ops:'M20 7H6l3-3M4 17h14l-3 3',compliance:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8.5 12l2.5 2.5 4.5-5',
 platforms:'M2 6l10-4 10 4-10 4z M2 12l10 4 10-4M2 18l10 4 10-4',
 status:'M2 12h5l3-8 4 16 3-8h5',inventory:'M3 4h18v13H3z M12 17v4M8 21h8',integrations:'M3 4h7v7H3z M14 13h7v7h-7z M7 11v6h7',framework:'M3 3h18v18H3zM7 8h10M7 12h7M7 16h9',library:'M5 2h10l4 4v16H5zM9 10h6m-6 4h6m-6 4h4',
 master:'M3 3h18v12H3z M8 21h8M12 15v6M7 11V8m5 3V6m5 5V9',
 mitre:'M2 2h20v20H2zM2 9h20M2 15h20M9 2v20M15 2v20',
 engineering:'M3 6h18M3 12h18M3 18h18M8 4v4m8 2v4m-8 2v4',
 overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 customers:'M3 21V4h11v17M14 10h7v11H2M7 8h3M7 12h3M7 16h3',
 scope:'M4 3h16v18H4z M8 11l3 3 5-6',
 sources:'M3 4h18v6H3z M3 14h18v6H3z M7 7h1M7 17h1',
 assets:'M3 4h18v13H3z M12 17v4M8 21h8',
 cases:'M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M12 8v4M12 16v.1',
 service:'M2 12h5l3-8 4 16 3-8h5',
 reports:'M3 3v18h18 M8 16v-5M13 16V6M18 16V9',
 design:'M9 3h6v6H9z M12 9v3M5 15v-3h14v3 M2 15h6v6H2z M16 15h6v6h-6z',
 right:'M9 6l6 6-6 6',menu:'M3 5h18M3 12h18M3 19h18',add:'M12 4v16M4 12h16',
 export:'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',close:'M5 5l14 14M5 19L19 5',
 reset:'M3 12a9 9 0 1 1 3 7M3 4v8h7',time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2'
}
const icon=k=>`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
const btn=(label,fn,cls='',i='')=>`<button type="button" class="${cls}" data-act="${actions.push(fn)-1}">${i?icon(i):''}${label}</button>`
const link=(label,v,c)=>btn(label,()=>go(v,c),'link')
const options=(arr,val)=>arr.map(x=>`<option ${x===val?'selected':''}>${esc(x)}</option>`).join('')
const select=(name,arr,val,label=name)=>`<label>${label}<select name="${name}">${options(arr,val)}</select></label>`
const input=(name,val='',label=name,required=false)=>`<label>${label}<input name="${name}" value="${esc(val)}" maxlength="64" ${required?'required pattern=".*\\S.*"':''}></label>`
const colors={
 green:['Reporting','Validated','Approved','Resolved','Live','Met','Online','Enabled','Healthy','Complete','On track','OK','Covered','Strong','Easy','Arrives','Found','Tested','Works','Parsed','Passed','Matched','Low complexity'],
 red:['Disconnected','Critical','Stale','Missed','Offline','Unsupported','Insufficient information','Overdue','Failed','Blind','Gap','Missing','Empty','Not parsed','No input','Not yet covered','Not transferable','Cannot fire','High risk','High complexity','Dead','Broken'],
 amber:['High','Review','Pending','Pending confirmation','Partially validated','Escalated','Disabled','At risk','Onboarding','Partial','Incomplete','Trickle','Useless alarms','Complex','Needs attention','Limited','Outdated','Waits for input','Switched off','Planned','Medium complexity','Degraded','Unprofiled']
}
const pill=x=>`<span class="pill ${Object.keys(colors).find(k=>colors[k].includes(x))||'blue'}">${esc(x)}</span>`
const bar=(x,y)=>`<div class="bar"><i style="width:${y?pct(x,y):'0'}"></i></div>`
const panel=(title,body,tools='')=>`<section><div class="row cap"><h2>${title}</h2>${tools}</div>${body}</section>`
const heading=(h,p,tools='')=>`<div class="row lead"><div><h1>${h}</h1><p>${p}</p></div><div class="tools">${tools}</div></div>`
const cards=rows=>`<div class="cards">${rows.map(([i,k,v,n,fn])=>btn(`<span class="metric">${k}<i>${icon(i)}</i></span><strong>${v}</strong><small>${n}</small>`,fn,'card')).join('')}</div>`
const empty=(msg='No records yet')=>`<p class="empty">${msg}</p>`
const table=(heads,rows)=>`<div class="scroll" tabindex="0"><table><thead><tr>${heads.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')}</tbody></table>${rows.length?'':empty('No matching records')}</div>`
function grid(title,heads,rows,extra=''){
  const {q='',state='All statuses',sort='Default'}=filter
  const list=rows.filter(r=>(state==='All statuses'||r.state===state)&&r.text.toLowerCase().includes(q.toLowerCase()))
  const statuses=[...new Set(['All statuses',...rows.map(r=>r.state),state])]
  if(sort!=='Default')list.sort((a,b)=>a.text.localeCompare(b.text)*(sort==='A–Z'?1:-1))
  if(filter.column!==undefined)list.sort((a,b)=>filter.direction*textCell(a.cells[filter.column]).localeCompare(textCell(b.cells[filter.column]),'en',{numeric:true}))
  gridRecords=[heads,...list.map(r=>r.cells.map(textCell))]
  const pages=Math.max(1,Math.ceil(list.length/8)),page=Math.min(filter.page||1,pages)
  return panel(title,`<div class="tools filters"><input id="query" aria-label="Search records" placeholder="Search records…" value="${esc(q)}"><select id="state" aria-label="Filter status">${options(statuses,state)}</select><select id="sort" aria-label="Sort by name">${options(['Default','A–Z','Z–A'],sort)}</select>${extra}</div>`+
    table(heads,list.slice((page-1)*8,page*8).map(r=>r.cells))+`<div class="row foot">${list.length} records <div class="tools">${page>1?btn('Previous',()=>turn(page-1)):''}${page} / ${pages}${page<pages?btn('Next',()=>turn(page+1)):''}</div></div>`)
  function turn(page){filter.page=page;render()}
}
function show(title,html,label,fn){
  submit=fn
  modal.innerHTML=`<div class="row"><h2 id="dialogTitle">${title}</h2>${btn('Close',()=>modal.close(),'link','close')}</div><form autocomplete="off">${html}<p role="alert"></p>${fn?'<button class="primary">'+label+'</button>':''}</form>`
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
modal.onsubmit=e=>{
  e.preventDefault()
  const err=submit?.(Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()])))
  if(typeof err==='string')$('dialog [role=alert]').textContent=err
}
function toast(msg){
  clearTimeout(timer);$('#toast').textContent=msg
  timer=setTimeout(()=>$('#toast').textContent='',3100)
}
function change(c,text,v=view){
  if(text)A.record(c,data.now,text)
  advance(1)
  c.build++;c.built=data.now
  go(v,c)
  toast(text||'Exercise updated')
}
// Every page has its own address: #overview, #mitre/2 for a page of customer 2, #portal/2/mitre in the customer portal.
const globals=['platforms','master','overview','customers','reports','design','cases']
const address=()=>portal?'#portal/'+cid+'/'+view:'#'+view+(globals.includes(view)?'':'/'+cid)
function go(v,c){
  if(portal&&c&&c!==client())return
  view=v;if(c)cid=c.id
  if(location.hash!==address())history.pushState(null,'',address())
  openPage()
}
function openPage(focus=true){
  modal.close();modal.replaceChildren();submit=null;filter={}
  render();if(focus)$('main').focus()
  window.scrollTo(0,0)
}
const plannedPages={
  cases:'The incident queue is on the roadmap of SOC Atlas. This page shows the intended workflow with invented incidents.',
  scope:'Guided onboarding with scope validation is on the roadmap of SOC Atlas. This page shows the intended workflow with invented profiles.',
  service:'Service requests and the service lifecycle are on the roadmap of SOC Atlas. This page shows the intended workflow with invented records.'
}
function download(name,obj){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))
  a.download='atlas-'+name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  toast('Synthetic report generated')
}
function render(){
  if(!modal.open)actions=[] // an open dialog still needs its buttons
  gridRecords=[]
  data.clients.filter(x=>x.id<=A.base.length).forEach(seedRules)
  const c=client(),titles=portal?{overview:'Security overview',platforms:'SIEM coverage',scope:'Onboarding',sources:'Connections',assets:'Coverage',mitre:'MITRE coverage',compliance:'Compliance',cases:'Incidents',service:'Service requests',reports:'My reports',library:'Report library'}:
    {overview:'Executive overview',master:'MSSP master view',platforms:'SIEM operations',customers:'Customers',cases:'Incident queue',
     scorecard:'Scorecard',status:'System status',inventory:'Assets',assets:'Coverage',sources:'Log sources',telemetry:'Telemetry coverage',framework:'Use cases',engineering:'Detection engineering',readiness:'Readiness',mitre:'MITRE coverage',engine:'Engine health',ops:'Rule operations',compliance:'Compliance',integrations:'Integrations',library:'Report library',
     scope:'Scope validation',service:'Service delivery',reports:'Analytics',design:'Architecture'}
  const groups=portal?{overview:'Customer portal'}:{overview:'MSSP operations',scorecard:'Customer workspace',scope:'Customer service',reports:'Insights'}
  const deep=()=>engineeringPage(c)+diagnostics(c)
  const pages={platforms:platformPage,master:()=>masterPage()+benchmarks(),mitre:()=>matrixPage(c)+assuranceSummary(c),engineering:engineeringPage,overview:overviewPage,customers:customerPage,cases:incidentPage,scope:scopePage,sources:()=>portal?sourcePage(c):inventoryPage(c,true),assets:assetPage,service:servicePage,reports:reportPage,design:architecture,framework:frameworkPage,inventory:inventoryPage,library:reportsLibrary,status:connectivity,integrations:connectivity,
    scorecard:scorecardPage,compliance:compliancePage,rules:deep,noise:deep,telemetry:deep,readiness:deep,engine:deep,ops:rulesPage}
  const page=!portal&&['rules','noise'].includes(view)?'engineering':view // two pages without an entry of their own in the menu
  const known=Object.hasOwn(titles,page),global=!portal&&(globals.includes(view)||!known)
  const body=known?pages[view](c):heading('Page not found','This address leads nowhere. A customer that was added during a visit is gone after a refresh.',btn('Open the overview',()=>go('overview'),'primary'))
  const customerPageOpen=known&&!global&&!plannedPages[view]
  document.body.className=portal?'portal':''
  $('#root').innerHTML=`<aside><div class="logo"><svg width="33" height="33" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="18" cy="18" r="16"/><ellipse cx="18" cy="18" rx="7" ry="16" transform="rotate(33 18 18)"/><path d="M5 9Q10 23 31 27M4 24Q22 24 30 8"/></svg>SOC Atlas</div>
    <nav>${Object.entries(titles).map(([k,t])=>(groups[k]?'<b>'+groups[k]+'</b>':'')+btn(t+(plannedPages[k]?plan:''),()=>go(k),page===k?'chosen':'',k)).join('')}</nav>
    <footer><strong>Interactive demo</strong><p>Fictional data only. Changes reset on refresh.</p>${portal?'':btn('Reset exercise',()=>show('Reset exercise?','Discard all edits for all demo customers.','Reset all',()=>{if(job)clearInterval(job.timer);job=null;$('#sync').className='';data=A.init();cid=1;daily=false;go('overview')}),'','reset')+'<a href="../" target="_blank" rel="noopener noreferrer">Back to portfolio ↗</a>'}</footer></aside>
    <header>${btn('Menu',()=>document.body.classList.toggle('open'),'menu','menu')}<span class="crumb"><span>${portal?'Customer portal':global?'Provider console':'Customer workspace'} ${icon('right')}</span><strong>${titles[page]||'Page not found'}</strong></span>
    <div class="tools">${portal?'<strong>'+esc(c.name)+'</strong>':`<span class="workspaceHint">Workspace</span><select title="Switch customer workspace" id="tenant" aria-label="Workspace customer">${data.clients.map(x=>`<option data-name="${esc(x.name)}" value="${x.id}" ${c===x?'selected':''}>${esc(x.name)} · ${A.destinations(x).map(k=>platformInfo[k][0]).join(' + ')}</option>`).join('')}</select>`}
    ${portal?'':btn('Sync',()=>syncNow(global?active():[c].filter(x=>!A.archived(x))),'','sync')+btn('Master',()=>go('master'),view==='master'?'primary':'','master')}${btn(portal?'Exit preview':'Customer portal',()=>{portal=!portal;$('#toast').textContent='';go('overview')},'','assets')}<a class="cta" href="../#contact" target="_blank" rel="noopener noreferrer">Request a demo</a></div></header>
    <main id="main" tabindex="-1"><div class="row context"><b>${portal?'Customer preview · Fictional account':global?'All customers · Fictional accounts':esc(c.name)} · Simulation</b><span>${icon('time')} 14 May 2026 · ${A.stamp(data.now)} UTC</span><div class="tools">${btn('Spreadsheet',spreadsheet,'link','export')}${btn('Print view',()=>window.print(),'link')}</div></div>
    ${customerPageOpen?provenance(c):''}${plannedPages[view]?'<p class="notice"><strong>Planned.</strong> '+plannedPages[view]+'</p>':''}${!global&&A.archived(c)?'<p class="notice">Offboarded · Historical records only</p>':''}${body}</main>`
  if(!portal&&window.innerWidth<=560)for(const o of $('#tenant').options)o.textContent=o.dataset.name
  document.title=(titles[page]||'Page not found')+' | SOC Atlas demo'
  document.querySelectorAll('main th').forEach(th=>{
    th.tabIndex=0
    const paged=th.closest('section')?.querySelector('#query')
    if(paged&&filter.column===th.cellIndex)th.setAttribute('aria-sort',filter.direction===1?'ascending':'descending')
    th.onclick=()=>{
      const col=th.cellIndex,dir=th.getAttribute('aria-sort')==='ascending'?-1:1
      if(paged){filter.column=col;filter.direction=dir;filter.page=1;render();$('#query').closest('section').querySelectorAll('th')[col].focus();return}
      const body=th.closest('table').tBodies[0]
      th.parentElement.querySelectorAll('th').forEach(h=>h.removeAttribute('aria-sort'))
      th.setAttribute('aria-sort',dir===1?'ascending':'descending')
      body.append(...[...body.rows].sort((a,b)=>dir*a.cells[col].innerText.localeCompare(b.cells[col].innerText,'en',{numeric:true})))
    }
    th.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();th.click()}}
  })
}
document.onclick=e=>{
  if(e.target.matches('.skip')){e.preventDefault();return $('main').focus()}
  const b=e.target.closest('[data-act]')
  if(b)actions[b.dataset.act]?.()
  else document.body.classList.remove('open')
}
document.onkeydown=e=>{
  if(e.key==='Escape')document.body.classList.remove('open')
  if(e.target.matches('.chart g')&&['Enter',' '].includes(e.key)){e.preventDefault();actions[e.target.dataset.act]()}
}
document.onchange=e=>{
  const {id,value}=e.target
  if(!portal&&id==='tenant')go(globals.includes(view)?'scorecard':view,data.clients.find(x=>x.id===+value))
  if(id==='tactic'){filter.tactic=value;render();$('#tactic').focus()}
  if(['state','sort'].includes(id)){if(id==='sort')delete filter.column;filter[id]=value;filter.page=1;render();$('#'+id).focus()}
}
document.oninput=e=>{
  if(e.target.id==='techSearch'){
    const pos=e.target.selectionStart
    filter.tech=e.target.value;render();$('#techSearch').focus();$('#techSearch').setSelectionRange(pos,pos);return
  }
  if(e.target.id!=='query')return
  const pos=e.target.selectionStart
  filter.q=e.target.value;filter.page=1;render();$('#query').focus();$('#query').setSelectionRange(pos,pos)
}
const aliases={'':'overview',home:'overview',main:'overview',portfolio:'master','portfolio-v2':'master',executive:'scorecard',assurance:'mitre','internal-health':'engine','rule-health':'rules','rule-ops':'ops',usecases:'framework',logsources:'sources'}
// Opens the page that the address names: once on load, then with an event for Back, Forward and links.
// The first page leaves the focus alone, so that the skip link stays the first stop of the Tab key.
function deepLink(event){
  let [name,id,inner]=location.hash.slice(1).split('/')
  portal=['client','portal'].includes(name)
  if(portal)name=inner||''
  const c=id?data.clients.find(x=>x.id===+id):client()
  view=c?aliases[name]??name:'unknown'
  if(c)cid=c.id
  openPage(!!event)
}
window.onhashchange=deepLink
deepLink()

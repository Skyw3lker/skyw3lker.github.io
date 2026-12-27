'use strict'
const incidentRows=list=>list.flatMap(c=>c.tickets.map(t=>({c,t}))).sort((a,b)=>Number(a.t.status==='Resolved')-Number(b.t.status==='Resolved')||A.sla[a.t.severity]-A.sla[b.t.severity])
const target=t=>A.missed(t,data.now)?'Missed':t.delay===null?'Pending':'Met'
const priority=t=>'P'+(Object.keys(A.sla).indexOf(t.severity)+1)
function incidentPage(c){
  const list=portal?[c]:active(),rows=incidentRows(list),m=stats(list)
  return heading(portal?'Security incidents':'Incident queue',portal?'Follow investigation progress and response commitments.':'Grouped alerts across active customers · Priority follows severity.',!portal?btn('Advance 15 min',()=>{advance(15);render();toast('Exercise clock advanced')},'','time'):'')+
    cards(['New','Investigating','Escalated','Resolved'].map((state,i)=>['cases',state,rows.filter(x=>x.t.status===state).length,['Awaiting response','Assigned to analyst','Lead review','Investigation complete'][i],()=>{filter={state};render()}]))+
    grid('Incident management',['Alert / incident',...(portal?[]:['Customer']),'Severity','Status','Assigned to','Response / target','SLA'],rows.map(({c,t})=>({
      text:[t.title,c.name,t.origin,t.id,t.status,t.severity,t.owner,target(t)].join(' '),state:t.status,
      cells:[btn(esc(t.title),()=>incident(c,t),'link')+'<small>INC-'+t.id+' · '+A.stamp(t.open)+' UTC · '+t.origin+'</small>',...(portal?[]:[esc(c.name)]),pill(t.severity)+' '+priority(t),pill(t.status),t.owner,(t.delay??data.now-t.open)+' / '+A.sla[t.severity]+' min',pill(target(t))]
    })),btn('Clear filters',()=>{filter={};render()}))
}
function incident(c,t){
  const s=c.sources.find(x=>x.id===t.source)
  const html=pill(t.severity)+' '+pill(t.status)+facts([['Customer',c.name],['Original evidence',t.origin+' · '+t.originalFeed],['Current route',s.destination+' · '+A.health(c,s)],['Priority',priority(t)],['Owner',t.owner],['First response',(t.delay===null?'Waiting':t.delay+' min')+' · '+target(t)],['Target',A.sla[t.severity]+' min']])+btn('Alert source · '+esc(s.name),()=>sourceDetail(c,s),'link')+'<h3>Investigation history</h3>'+timeline(t.log)
  if(portal||t.status==='Resolved'||A.archived(c))return show('INC-'+t.id+' · '+t.title,html)
  const stages=t.status==='Escalated'?['Escalated','Resolved']:['Investigating','Escalated','Resolved']
  show('INC-'+t.id+' · '+t.title,html+select('owner',['SOC team','Response lead','Detection team'],t.owner,'Assign to')+select('stage',stages,t.status,'Next status')+input('note','','Investigation note · required for closure'),'Update incident',v=>{
    if(v.stage==='Resolved'&&!v.note)return 'Document the resolution first.'
    if(t.delay===null)t.delay=data.now-t.open
    t.status=v.stage;t.owner=v.stage==='Escalated'?'Response lead':v.owner
    t.log.push({at:data.now,text:t.status+' · '+t.owner,internal:v.note})
    change(c,'INC-'+t.id+' · '+t.status,'cases')
  })
}
const timeline=items=>items.length?items.map(x=>`<div class="event"><time>${A.stamp(x.at)}</time>${esc(x.text)}${!portal&&x.internal?' · '+esc(x.internal):''}</div>`).join(''):empty()
// State of the service. Its words differ from the bands of the assessment score, so that nobody mixes them up.
function healthLabel(c){
  const m=stats([c])
  return A.archived(c)?'Paused':m.critical||c.sources.some(s=>A.health(c,s)==='Disconnected')||m.stale||c.rules.some(x=>!x.enabled)||c.assets.some(a=>!a.expected)||c.requests.some(r=>r.status!=='Complete')?'At risk':c.stage==='Onboarding'||m.approved<m.scope||m.reporting<m.sources||m.approved>m.reporting?'Onboarding':'On track'
}
const identity=c=>`<span class="identity"><i class="c${c.id%5}">${esc(c.id<=A.base.length?String(c.id).padStart(2,'0'):c.name.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase())}</i><span>${link(esc(c.name),'scorecard',c)}<small>${esc(c.sector)} · ${A.destinations(c).map(k=>platformInfo[k][0]).join(' + ')}</small></span></span>`
function customerGrid(list,compact=false){
  const rows=list.map(c=>{
    const m=stats([c]),a=assessment(c)
    return {text:c.name+' '+c.sector+' '+A.destinations(c).join(' ')+' '+healthLabel(c),state:c.stage,cells:[identity(c),link((a.overall??'—')+' / 100','scorecard',c)+'<small>'+a.risk+'</small>',pill(healthLabel(c)),...(compact?[]:[pill(c.stage),link(m.approved+' / '+m.scope,'scope',c)]),
      link(m.seen+' / '+m.assets,'assets',c)+bar(m.seen,m.assets),link(m.reporting+' / '+m.sources,'sources',c),
      btn(m.open+' open',()=>{go('cases',c);filter.q=c.name;render()},'link'),pct(m.met,m.due),btn('Open',()=>go('scorecard',c),'link','right')]}
  })
  const heads=['Customer','Score','Delivery',...(compact?[]:['Service','Approved']),'Coverage','Feeds','Incidents','SLA','Workspace']
  return compact?panel('Customers',table(heads,rows.map(r=>r.cells)),link('Manage customers →','customers')):grid('Customer portfolio',heads,rows)
}
function customerPage(){
  const list=active(),m=stats(list)
  return heading('Customer management','Review delivery, onboarding and operational risk across the portfolio.',btn('Add customer',addCustomer,'primary','add'))+
    cards([['customers','Managed customers',list.length,data.clients.length-list.length+' offboarded',()=>{filter={};render()}],
      ['scope','Onboarding',list.filter(c=>c.stage==='Onboarding').length,'Implementation in progress',()=>{filter={state:'Onboarding'};render()}],
      ['service','At risk',list.filter(c=>healthLabel(c)==='At risk').length,'Delivery exceptions',()=>{filter={q:'At risk'};render()}],
      ['cases','Open incidents',m.open,m.critical+' critical',()=>go('cases')]])+customerGrid(data.clients)+
    panel('Recent service activity',timeline(data.clients.flatMap(c=>c.audit.map(a=>({...a,text:c.name+' · '+a.text}))).sort((a,b)=>b.at-a.at).slice(0,4)))
}
function addCustomer(){
  show('Add customer','<p>Use fictional details only. No data is sent to a server.</p>'+input('name','','Customer',true)+input('sector','','Sector',true)+select('destination',A.platforms,null,'Destination'),'Add customer',v=>{
    if(data.clients.some(c=>c.name.toLowerCase()===v.name.toLowerCase()))return 'Name already in use.'
    const c=A.customer(v.name,v.sector,data.clients.length+1,v.destination)
    data.clients.push(c);change(c,'Customer added','integrations')
  })
}
function servicePage(c){
  const m=stats([c]),paused=A.archived(c)
  const actionable=!paused&&!portal
  function resetStage(){
    const original=A.base[c.id-1]?.[6]||'Onboarding'
    show('Reset lifecycle stage','<p>Return to the initial '+original+' stage of this exercise. Feed, incident and scope records stay unchanged.</p>','Reset stage',()=>{c.stage=original;change(c,'Lifecycle reset')})
  }
  function stage(){
    const next=paused?'Onboarding':c.stage==='Live'?'Offboarded':'Live'
    if(next==='Live'&&(!m.scope||m.approved<m.scope||m.sources!==m.scope||m.reporting<m.sources||c.collectors.some(x=>!x.up)))return show('Readiness check','<p>Approve all in-scope profiles, verify their feeds and bring both collectors online.</p>'+link('Review scope','scope',c))
    if(next==='Offboarded'&&(m.open||c.requests.some(x=>x.status!=='Complete')))return show('Open work','<p>Resolve incidents and complete service requests before offboarding.</p>'+link('Review incidents','cases',c))
    show('Change service','<p>'+esc(c.name)+' · '+c.stage+' → '+next+'. Offboarding pauses monitoring and retains history.</p>','Confirm',()=>{c.stage=next;change(c,'Service · '+next)})
  }
  function request(){
    show('Service request',select('type',['Review monitoring gap','Add technology','Schedule service review','Review incident'],null,'Request type')+input('note','','Fictional details',true),'Create request',v=>{
      c.requests.unshift({...v,status:'New',at:data.now});change(c,'Request created')
    })
  }
  return heading(portal?'Service requests':esc(c.name),esc(c.sector)+' · '+A.destinations(c).join(' + ')+' · '+c.stage,portal?'':btn(paused?'Reopen':c.stage==='Live'?'Offboard':'Activate service',stage))+
    metricCards([c],c)+platformStrip([c])+
    panel('Service requests',table(['Request','Submitted','Status','Details','Action'],c.requests.map(r=>[r.type,A.stamp(r.at),pill(r.status),esc(r.note),actionable&&r.status!=='Complete'?btn(r.status==='New'?'Assign to SOC':'Complete',()=>{r.status=r.status==='New'?'Assigned':'Complete';change(c,r.type+' · '+r.status)}):'—'])),paused?'':btn('New request',request,'primary','add'))+
    panel('Collection network',table(['Collector','Status','Feeds','Action'],c.collectors.map((x,i)=>[x.id,pill(paused?'Paused':x.up?'Online':'Offline'),c.sources.filter(s=>s.relay===i).length,actionable?btn(x.up?'Simulate outage':'Restore',()=>{x.up=!x.up;change(c,x.id+(x.up?' restored':' offline'))}):link('Inspect feeds','sources') ])),link('Review scope →','scope'))+
    (portal?'':panel('Service history',timeline(c.audit),btn('Reset lifecycle stage',resetStage)))
}

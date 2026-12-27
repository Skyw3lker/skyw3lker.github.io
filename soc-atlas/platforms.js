'use strict'
// Display conventions for simulated evidence only. No destinations are contacted.
const platformInfo={
 'IBM QRadar':['QRadar','Domain','DSM','QR'],
 'Microsoft Sentinel':['Sentinel','Workspace','ASIM','MS'],
 'Elastic':['Elastic','Cluster','ECS','EL'],
 'Splunk ES':['Splunk ES','Search head','CIM','SP']
}
function environment(c,k){
 const feeds=c.sources.filter(s=>s.destination===k)
 const rules=c.rules.filter(r=>feeds.some(s=>s.id===r.source))
 const assets=c.assets.filter(a=>feeds.some(s=>s.id===a.source))
 const reporting=feeds.filter(s=>A.health(c,s)==='Reporting').length
 const state=A.archived(c)||(!feeds.length&&!c.connectors[k]&&k!==c.destination)?'Paused':!c.connectors[k]?'Disconnected':!feeds.length?'Pending':reporting===feeds.length?'Healthy':'At risk'
 const [short,type,model,code]=platformInfo[k]
 const label=type+' · '+code+'-'+String(c.id).padStart(3,'0')
 return {c,k,feeds,rules,assets,reporting,state,short,model,label,code}
}
function platformStrip(list){
 const tiles=A.platforms.map((k,i)=>{
   const rows=list.filter(c=>A.destinations(c).includes(k)).map(c=>environment(c,k))
   if(!rows.length)return ''
   const count=rows.reduce((n,x)=>n+x.feeds.length,0),ok=rows.reduce((n,x)=>n+x.reporting,0)
   const online=rows.filter(x=>x.c.connectors[k]&&!A.archived(x.c)).length
   return btn(`<span class="vendor"><i>${platformInfo[k][3]}</i>${k}${icon('right')}</span>
    <span class="vendorData"><b>${ok} / ${count}</b> feeds reporting ${planned.includes(k)?plan:''}</span>
    ${bar(ok,count)}<span>${online} of ${rows.length} environments connected</span>`,
    ()=>{if(portal||view==='service'||view==='scorecard')return platformDetail(rows[0]);go('platforms');filter={platform:k};render()},'siemTile vendor'+i)
 }).join('')
 if(!tiles)return ''
 return `<div class="siemBand"><div class="row"><h2>${portal?'Your SIEM environments':'SIEM operations'}</h2>${link(portal?'View coverage':'All environments','platforms')}</div><div class="siemTiles">${tiles}</div></div>`
}
function platformPage(c){
 const list=portal?[c]:active()
 const rows=list.flatMap(x=>A.destinations(x).map(k=>environment(x,k)))
 const subset=rows.filter(x=>!filter.platform||x.k===filter.platform)
 const matches=x=>(!filter.state||filter.state==='All statuses'||filter.state===x.state)&&searchText(x).toLowerCase().includes((filter.q||'').toLowerCase())
 function searchText({k,c,state,label,feeds}){return [k,c.name,state,label,...feeds.map(s=>s.name)].join(' ')}
 const controls=btn('All platforms',()=>{filter={};render()},filter.platform?'':'primary')+
   [...new Set(rows.map(x=>x.k))].map(k=>btn(platformInfo[k][0],()=>{filter={platform:k};render()},filter.platform===k?'primary':'')).join('')
 return heading(portal?'SIEM coverage':'SIEM operations','Inspect collection paths, reporting gaps and dependent detections. All connections are simulated.',
   btn('Simulation details',simulationDetails))+
   '<p class="notice"><strong>Planned connectors.</strong> SOC Atlas connects to IBM QRadar, Elastic and CrowdStrike Falcon today. Microsoft Sentinel and Splunk ES are on the roadmap and appear here with invented data.</p>'+
   grid('Environments',['Platform','Customer','Health','Feeds reporting','Linked assets','Detection rules','Details'],subset.map(x=>{
     const {k,c,state,label,reporting,feeds,assets,rules}=x
     return {state,text:searchText(x),cells:[
       btn(k,()=>platformDetail(x),'link')+'<small>'+label+(planned.includes(k)?plan:'')+'</small>',portal?esc(c.name):link(esc(c.name),'scorecard',c),
       pill(state),reporting+' / '+feeds.length+bar(reporting,feeds.length),assets.length,rules.length,
       btn('Inspect',()=>platformDetail(x),'','right')]}
   }),controls)+panel('Collection exceptions',table(['Customer','Feed','SIEM','Status','Next action'],subset.filter(matches).flatMap(x=>x.feeds.flatMap(s=>{
     const state=A.health(x.c,s)
     if(state==='Reporting'||state==='Paused')return []
     const action={Stale:'Check collector',Review:'Review scope',Pending:'Verify first event',Disconnected:'Restore SIEM'}[state]
     return [[esc(x.c.name),esc(s.name),x.short,pill(state),btn(portal?'View details':action,()=>sourceDetail(x.c,s),'link')]]
   }))))
}
function simulationDetails(){
 show('Simulation details','<p>All customers, log sources and numbers in this demo are invented. The demo has no server, no login and no connection. A refresh discards all changes.</p><h3>What the product does today</h3>'+
 facts([['IBM QRadar','Full assessment: inventory, telemetry, rules, engine health, reports and migration plans'],['Elastic','Inventory, log sources, telemetry health and Kibana rules'],['CrowdStrike Falcon','Host inventory'],['Sync','Every hour and on request. The product only reads from the SIEM.'],['Access','Administrator login and read-only customer login. The server checks the customer on every request.']])+
 '<h3>What is planned</h3>'+facts([['Connectors','Microsoft Sentinel and Splunk ES'],['Service pages','Incident queue, guided onboarding and service requests'],['Customer portal','The customer login opens the executive view today. The other portal pages of this demo are planned.']]))
}
function platformDetail(x){
 const {c,k,state,label,model,feeds,rules,assets,reporting}=x
 if(portal&&client()!==c)return
 const history=A.history({...c,sources:c.sources.filter(s=>s.baseline===k)})
 const events=history.reduce((a,b)=>a+b,0)
 const peak=Math.max(...history,1)
 const spark='<div class="hourly" role="img" aria-label="Hourly event baseline, peak '+(events?peak:0)+' events">'+history.map((n,i)=>'<i title="'+String((14+i)%24).padStart(2,'0')+':00 UTC · '+n+' events" style="height:'+pct(n,peak)+'"></i>').join('')+'</div>'
 const cases=c.tickets.filter(t=>t.origin===k&&t.status!=='Resolved')
 const open=cases.length?'<h3>Open incidents from this SIEM</h3>'+cases.map(t=>btn('INC-'+t.id+' · '+esc(t.title),()=>incident(c,t),'link')).join(''):''
 const summary=facts([['Environment',label],['Mapping model',model+' · illustrative'],['Feeds reporting',reporting+' / '+feeds.length],
 ['Linked assets',assets.length],['Blind detections',rules.filter(r=>evaluateRule(c,r).state==='Blind').length+' / '+rules.length],
 ['Baseline · 24h',events.toLocaleString('en-US')+' synthetic events'+(k==='IBM QRadar'?' · '+(events/86400).toFixed(2)+' avg EPS':'')]])
 const routes=feeds.length?table(['Source','Collector','Health'],feeds.map(s=>[btn(esc(s.name),()=>sourceDetail(c,s),'link'),c.collectors[s.relay].id,pill(A.health(c,s))])):empty('No feeds assigned. Approve scope and prepare a feed to begin.')
 show(esc(c.name)+' · '+k,pill(state)+summary+spark+routes+open+'<div class="tools">'+link('Review scope','scope',c)+
 link('MITRE coverage','mitre',c)+(portal?link('Service requests','service',c):link('Integrations','integrations',c)+link('Detection engineering','engineering',c))+'</div>')
}
function impactSummary(c,k){
 if(!A.platforms.includes(k))return '<p>Endpoint inventory connection</p>'
 const {feeds,assets,rules}=environment(c,k)
 return '<p class="notice">'+esc(c.name)+' · Removing this connection interrupts '+feeds.length+' feeds linked to '+assets.length+' assets and '+rules.length+' detection rules.</p>'
}
function moveFeed(c,s){
 if(portal||A.archived(c))return
 const targets=A.platforms.filter(k=>k!==s.destination&&c.connectors[k])
 show('Change destination',facts([['Customer',c.name],['Feed',s.name],['From',s.destination],['Linked rules',c.rules.filter(r=>r.source===s.id).length]])+
 select('destination',targets,null,'New SIEM')+'<p>Verify a first event and retest dependent rules after moving. Historical counts stay with the original SIEM.</p>','Move feed',v=>{
  if(!A.reroute(c,s,v.destination,data.now))return 'Review the profile and active connections.'
  change(c,null,'sources')
 })
}
function customerActions(c){
 if(A.archived(c))return ''
 const pending=c.scope.filter(r=>!A.ready(r)&&!A.excluded(r)&&!r.confirmed)
 return pending.length?panel('Your onboarding actions',pending.map(r=>btn('<strong>'+esc(A.title(r))+'</strong> · '+(A.validate(r).status==='Pending confirmation'?'Confirm deployment':'Provide technical details'),()=>scopeDetail(c,r),'link','scope')).join('')):''
}

'use strict'
function mapRule(c,id){
 const available=[...names].filter(([key])=>!c.rules.some(r=>r.tech===key)).map(([key,n])=>key+' · '+n)
 if(!available.length||!c.sources.length)return show('Use case prerequisites','<p>Add a feed and select an unmapped technique.</p>'+link('Log sources','sources',c))
 show('Map use case',select('tech',available,available.find(t=>t.startsWith(id+' ')),'Technique')+input('rule','','Detection name',true)+select('source',c.sources.map(s=>s.name),c.sources.find(s=>A.health(c,s)==='Reporting')?.name,'Required input')+'<p>Mappings begin unproven. Validate the detection against its reporting feed.</p>','Save mapping',v=>{
   if(c.rules.some(r=>r.name.toLowerCase()===v.rule.toLowerCase()))return 'Use a unique name.'
   const s=c.sources.find(s=>s.name===v.source)
   c.rules.push({name:v.rule,tech:v.tech.split(' ')[0],source:s.id,version:s.revision,enabled:true,proof:'Unproven'})
   change(c,'Detection mapped · '+v.rule)
 })
}
function ruleDetail(c,r){
 const x=evaluateRule(c,r)
 const fields=facts([['Technique',r.tech+' · '+names.get(r.tech)],['Required feed',x.s.name],['Health',x.health],['Configuration',r.enabled?'Enabled':'Disabled'],['Assessment',x.state],['Last test',r.version===x.s.revision?r.proof:'Input changed']])
 const update=(text,fn)=>{fn();change(c,r.name+' · '+text)}
 let tools=btn('Inspect feed',()=>sourceDetail(c,x.s))
 if(!portal&&!A.archived(c)){
  tools+=btn(r.enabled?'Disable rule':'Enable rule',()=>update('Configuration changed',()=>{r.enabled=!r.enabled}))
  if(x.health==='Reporting'&&r.enabled){
   tools+=btn('Simulate passed test',()=>update('Test passed',()=>{r.proof='Covered';r.version=x.s.revision}),'primary')
   tools+=btn('Flag field gap',()=>update('Field gap',()=>{r.proof='Partial';r.version=x.s.revision}))
  }
 }
 show(esc(r.name),fields+'<div class="tools">'+tools+'</div>')
}
function tabs(c){
 const pages={engineering:'Use cases',rules:'Rule health',ops:'Rule ops',telemetry:'Telemetry',noise:'Noise',engine:'Engine health',readiness:'Readiness',mitre:'MITRE coverage'}
 return '<div class="tools">'+Object.entries(pages).map(([v,t])=>btn(t,()=>go(v,c),view===v?'primary':'')).join('')+'</div>'
}
function engineeringPage(c){
 const a=assessment(c),w=!A.archived(c)
 const title={engineering:'Use case catalog',rules:'Rule health',ops:'Rule operations',telemetry:'Telemetry coverage',noise:'Signal and noise',engine:'Engine health',readiness:'Assessment readiness'}[view]
 const head=heading(title,esc(c.name)+' · '+c.destination+' · Synthetic assessment',w&&view==='engineering'?btn('Map use case',()=>mapRule(c),'primary','add'):btn('Export assessment',()=>download('assessment',{simulation:true,...assessmentReport(c)}),'','export'))+tabs(c)
 const m=stats([c])
 if(view==='readiness'){
   const checks=[['Scope confirmation',m.approved,m.scope,'scope'],['Reporting inputs',m.reporting,m.sources,'telemetry'],['Observed inventory',m.seen,m.assets,'assets'],['Enabled rules',c.rules.filter(r=>r.enabled).length,c.rules.length,'rules'],['Validated detections',a.covered,c.rules.length,'mitre']]
   return head+panel('Assurance maturity · '+a.maturity+' / 4',table(['Control','Evidence','Progress','Review'],checks.map(([k,n,d,v])=>[k,n+' / '+d,bar(n,d),link('Inspect →',v,c)])),pill(a.risk))+
     panel('Outstanding work',a.tasks.length?table(['Recommendation','Items','Owner','Review'],a.tasks.map(([k,n,v])=>[k,n,v==='scope'?'Customer liaison':'SOC engineering',link('Open',v,c)])):empty('No outstanding checks'))
 }
 if(view==='engine')return head+panel('Collection infrastructure',table(['Component','State','Assigned','Reporting','Capacity check','Action'],c.collectors.map((x,i)=>{
   const feeds=c.sources.filter(s=>s.relay===i)
   const count=feeds.filter(s=>A.health(c,s)==='Reporting').length
   return [x.id,pill(!w?'Paused':x.up?'Online':'Offline'),feeds.length,count,feeds.length+' / 8 feed slots'+bar(Math.min(8,feeds.length),8),w?btn(x.up?'Simulate outage':'Restore',()=>{x.up=!x.up;change(c,x.id+' state changed')}):'—']
 })),link('Service delivery →','service'))+
 panel('Pipeline checks',table(['Check','Result','Basis'],[['Delivery',pct(m.reporting,m.sources),'Verified feeds'],['Collector redundancy',c.collectors.filter(x=>x.up).length+' / 2','Online relays'],['Input gaps',a.count('Blind'),'Blind rules']]))+'<p>Collector simulation only. No host metrics or SIEM diagnostics are collected.</p>'
 if(view==='noise'||view==='telemetry'){
  const noise=view==='noise',volume=s=>A.history({...c,sources:[s]}).reduce((a,b)=>a+b,0)
  const total=volumeAll(c)
  return head+grid(noise?'Event concentration · baseline 24 hours':'Source delivery',noise?['Feed','Events','Mean EPS','Share','Incidents','Review']:['Feed','Format','Assets','Seen','Rules','State','Next check'],c.sources.map(s=>{
    const state=A.health(c,s),n=volume(s),assets=c.assets.filter(x=>x.source===s.id)
    const label=btn(esc(s.name),()=>sourceDetail(c,s),'link')
    const incidents=c.tickets.filter(t=>t.source===s.id).length
    return {text:s.name+' '+profile(c,s).Format,state,cells:noise?[label,n.toLocaleString('en-US'),(n/86400).toFixed(2),pct(n,total)+bar(n,total),incidents,n>total*.25?'Check volume mix':'Monitor']:[label,esc(profile(c,s).Format),assets.length,assets.filter(x=>A.seen(c,x)).length,c.rules.filter(r=>r.source===s.id).length,pill(state),state==='Reporting'?'Verify parsing':state==='Review'?'Reapprove scope':state==='Pending'?'Verify event':'Check relay']}
  }).sort((x,y)=>noise?parseFloat(y.cells[2])-parseFloat(x.cells[2]):0))+
  (noise?'<p>Review feeds above 25% of historical ingestion. High volume alone does not establish a false positive.</p>':'')
 }
 const ops=view==='ops',health=view==='rules'
 return head+grid(ops?'Portability review · sample targets':health?'Detection evidence':'Mapped detections',ops?['Rule','Input','Sentinel','Splunk ES','XSIAM','Google SecOps']:['Rule','Technique','Feed','Configuration','Evidence','Next step'],a.rules.map(({r,s,state})=>{
   const label=btn(esc(r.name),()=>ruleDetail(c,r),'link')
   const next=!r.enabled?'Enable rule':state==='Blind'?'Restore feed':state==='Partial'?'Map fields':state==='Unproven'?'Validate':'Monitor'
   return {state,text:r.name+' '+r.tech+' '+s.name,cells:ops?[label,esc(profile(c,s).Format),...['ASIM','CIM','XDM','UDM'].map(schema=>state==='Covered'?'Check '+schema:'Resolve input first')]:[label,btn(r.tech,()=>technique(c,r.tech),'link'),btn(esc(s.name),()=>sourceDetail(c,s),'link'),pill(r.enabled?'Enabled':'Disabled'),pill(state),next]}
 }).sort((x,y)=>health?levels.indexOf(y.state)-levels.indexOf(x.state):0))+(ops?'<p>Review checklist only. Target field mappings and rule conversions have not been tested.</p>':'')
}
function volumeAll(c){return A.history(c).reduce((a,b)=>a+b,0)}

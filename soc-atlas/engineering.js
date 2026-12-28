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
 const fields=facts([['Technique',r.tech+' · '+names.get(r.tech)],['Configuration',r.enabled?'Enabled':'Disabled'],['Assessment',x.state]])
 const update=(text,fn)=>{fn();change(c,r.name+' · '+text)}
 let tools=btn('Inspect feed',()=>sourceDetail(c,x.s))
 if(!portal&&!A.archived(c)){
  tools+=btn(r.enabled?'Disable rule':'Enable rule',()=>update('Configuration changed',()=>{r.enabled=!r.enabled}))
  if(x.health==='Reporting'&&r.enabled){
   tools+=btn('Simulate passed test',()=>update('Test passed',()=>{r.proof='Covered';r.version=x.s.revision}),'primary')
   tools+=btn('Flag field gap',()=>update('Field gap',()=>{r.proof='Partial';r.version=x.s.revision}))
  }
 }
 show(esc(r.name),fields+'<h3>What this rule needs</h3>'+table(['Input','Name','State'],dependencies(c,r).map(([kind,name,state])=>[kind,esc(name),pill(state)]))+'<div class="tools">'+tools+'</div>')
}
function tabs(c){
 const pages={engineering:'Mapped rules',rules:'Rule health',noise:'Noise'}
 if(!pages[view])return ''
 return '<div class="tools">'+Object.entries(pages).map(([v,t])=>btn(t,()=>go(v,c),view===v?'primary':'')).join('')+'</div>'
}
// The rules to repair first, as in the product: rules that cannot fire, then the few behind most of the useless alarms,
// then rules that match no event. How the alarms of the last 30 days were closed is invented.
const loudest=['T1110','T1046','T1082','T1105','T1531','T1087'],closedAsUseless=[52,21,11,8,5,3]
function fixFirst(c){
 const on=assessment(c).rules.filter(x=>x.r.enabled),fed=on.filter(x=>x.health==='Reporting'),idle=on.filter(x=>x.health!=='Reporting'),rows=[]
 const add=(x,problem,evidence,action)=>rows.push({r:x.r,problem,evidence,action}),waiting=x=>idle.filter(y=>y.s===x.s).length
 idle.sort((x,y)=>waiting(y)-waiting(x)).forEach(x=>add(x,'Cannot fire',x.s.name+': '+x.health.toLowerCase(),'Restore the missing data, or switch the rule off.'))
 const alarms=closedAsUseless.map((n,k)=>({x:fed.find(x=>x.r.tech===loudest[(k+c.id)%loudest.length]&&!x.r.quiet),useless:Math.round(n*(6+c.id)/10),real:2+(5*k+c.id)%4})).filter(y=>y.x)
 const useless=alarms.reduce((n,y)=>n+y.useless,0),closed=alarms.reduce((n,y)=>n+y.useless+y.real,0)
 let explained=0
 for(const y of alarms){
  if(explained>=.8*useless)break
  explained+=y.useless
  add(y.x,'Useless alarms',y.useless+' of '+(y.useless+y.real)+' closed alarms were false positives or non-issues ('+pct(y.useless,useless)+' of all such alarms)','Tune it: exclude the known-good cases, or raise the threshold.')
 }
 fed.filter(x=>x.r.quiet&&x.state==='Unproven').forEach(x=>add(x,'Silent','No event matched in 30 days, although the log source reports.','Send a test event. If the rule stays silent, repair it or switch it off.'))
 return {rows,useless,closed,explained}
}
function fixPanel(c){
 const {rows,useless,closed,explained}=fixFirst(c)
 return panel('Fix first',rows.length?table(['#','Rule','Problem','Evidence','What to do'],rows.map((y,i)=>[i+1,btn(esc(y.r.name),()=>ruleDetail(c,y.r),'link'),pill(y.problem),esc(y.evidence),y.action])):empty(c.rules.length?'No rule needs a fix by these checks':'No rules yet'))+
  (useless?'<p>'+useless+' of '+closed+' alarms closed in 30 days were false positives or non-issues. The rules listed as “Useless alarms” cause '+pct(explained,useless)+' of them.</p>':'')
}
function engineeringPage(c){
 const a=assessment(c),w=!A.archived(c)
 const title={engineering:'Detection engineering',rules:'Rule health',telemetry:'Telemetry coverage',noise:'Signal and noise',engine:'Engine health',readiness:'Detection readiness'}[view]
 const head=heading(title,esc(c.name)+' · '+A.destinations(c).join(' + ')+' · Invented assessment',w&&view==='engineering'?btn('Map use case',()=>mapRule(c),'primary','add'):btn('Export assessment',()=>download('assessment',{simulation:true,...assessmentReport(c)}),'','export'))+tabs(c)
 const m=stats([c])
 if(view==='readiness'){
   const checks=[['Scope confirmation',m.approved,m.scope,'scope'],['Reporting inputs',m.reporting,m.sources,'telemetry'],['Observed inventory',m.seen,m.assets,'assets'],['Enabled rules',c.rules.filter(r=>r.enabled).length,c.rules.length,'rules'],['Validated detections',a.covered,c.rules.length,'mitre']]
   return head+panel('Readiness checks',table(['Control','Evidence','Progress','Review'],checks.map(([k,n,d,v])=>[k,n+' / '+d,bar(n,d),link('Inspect →',v,c)])),pill(a.risk))+
     panel('Outstanding work',a.tasks.length?table(['Recommendation','Items','Owner','Review'],a.tasks.map(([k,n,v])=>[k,n,v==='scope'?'Customer liaison':'SOC engineering',link('Open',v,c)])):empty('No outstanding checks'))
 }
 if(view==='engine')return head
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
 const health=view==='rules'
 return head+(health?fixPanel(c):'')+grid(health?'Detection evidence':'Mapped detections',['Rule','Technique','Feed','Configuration','Evidence','Next step'],a.rules.map(({r,s,state})=>{
   const label=btn(esc(r.name),()=>ruleDetail(c,r),'link')
   const next=!r.enabled?'Enable rule':state==='Blind'?'Restore feed':state==='Partial'?'Map fields':state==='Unproven'?'Validate':'Monitor'
   return {state,text:r.name+' '+r.tech+' '+s.name,cells:[label,btn(r.tech,()=>technique(c,r.tech),'link'),btn(esc(s.name),()=>sourceDetail(c,s),'link'),pill(r.enabled?'Enabled':'Disabled'),pill(state),next]}
 }).sort((x,y)=>health?levels.indexOf(y.state)-levels.indexOf(x.state):0))
}
function volumeAll(c){return A.history(c).reduce((a,b)=>a+b,0)}

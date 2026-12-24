'use strict'
function diagnostics(c){
 const a=assessment(c)
 const hits=s=>c.tickets.filter(t=>t.source===s.id)
 const nodes=c.collectors.map((x,i)=>{
   const feeds=c.sources.filter(s=>s.relay===i)
   const inputs=feeds.filter(s=>A.health(c,s)==='Reporting')
   const eps=inputs.reduce((n,s)=>n+volumeAll({...c,sources:[s]}),0)/86400
   return {x,feeds,inputs,eps,online:x.up&&!A.archived(c),disk:30+feeds.length*6}
 })
 if(view==='engine'){
   function details(n){
    show(n.x.id+' · Diagnostics',facts([['Role','Event collector'],['Delivery',n.inputs.length+' / '+n.feeds.length],['Queue',n.online?'Processing':'Paused'],['Pipeline check','Compare assigned feeds with verified receipts.'],['Storage check',n.disk>80?'Review retention':'Within sample budget'],['Capacity check',n.eps>8?'Review sustained load':'Within sample budget']])+table(['Feed','Status'],n.feeds.map(s=>[btn(esc(s.name),()=>sourceDetail(c,s),'link'),pill(A.health(c,s))])))
   }
   return panel('Deployment and system vitals',table(['Component','Reachability','CPU model','Storage','EPS / budget','Service'],nodes.map(n=>[btn(n.x.id,()=>details(n),'link'),pill(n.online?'Online':'Offline'),n.online?Math.min(100,Math.round(10+n.eps*7))+'%':'—',Math.min(n.disk,100)+'%',n.eps.toFixed(2)+' / 8',n.online?'Running':'Stopped'])))+
    panel('Pipeline and detection loss',table(['Relay','Assigned','Unavailable','Dependent blind rules','Support tools'],nodes.map(n=>[n.x.id,n.feeds.length,n.feeds.length-n.inputs.length,a.rules.filter(x=>n.feeds.includes(x.s)&&x.state==='Blind').length,btn('Diagnostics',()=>details(n))])))+recommendations(c)
 }
 if(view==='telemetry'){
   const samples=[['4624','Logon success',1],['4625','Logon failure',1],['4688','Process creation',1],['4720','Account created',1]]
   const win=c.sources.find(s=>profile(c,s).Product==='Windows Server')
   const linux=c.sources.find(s=>profile(c,s).Platform==='Linux')
   const state=s=>s?A.health(c,s):'Not configured'
   return panel('Windows event verification',table(['ID','Expected event','Input','Test result'],samples.map(([id,name])=>[id,name,state(win),state(win)==='Reporting'&&id!=='4688'?'Sample observed':'Verify collection'])))+
   panel('Linux audit pipeline',table(['Stage','State','Review'],[['Audit service',state(linux),'Confirm audit policy'],['Forwarding',state(linux),'Check receipt at the relay'],['Parser',linux?esc(profile(c,linux).Format):'Missing','Verify field mapping']]))+
   panel('DSM and parser coverage',table(['Technology','Format','Feed','Verification'],c.sources.map(s=>[esc(A.title(profile(c,s))),esc(profile(c,s).Format),btn(esc(s.name),()=>troubleshoot(c,s),'link'),a.rules.some(x=>x.s===s&&x.state==='Covered')?'Sample validated':'Review parser'])))+recommendations(c)
 }
 if(view==='readiness')return panel('Use case effectiveness',table(['Category','Rules'],levels.slice(0,4).map(k=>[k,a.count(k)])))+
   panel('Critical blind spots',table(['Detection','Required input','Action'],a.rules.filter(x=>x.state==='Blind').map(x=>[btn(esc(x.r.name),()=>ruleDetail(c,x.r),'link'),esc(x.s.name),x.r.enabled?'Restore telemetry':'Review disabled state'])))+
   panel('Telemetry dependencies',table(['Source','Delivery','Dependent rules'],c.sources.map(s=>[btn(esc(s.name),()=>sourceDetail(c,s),'link'),pill(A.health(c,s)),'<div class="tools">'+a.rules.filter(x=>x.s===s).map(x=>btn(esc(x.r.name),()=>ruleDetail(c,x.r),'link')).join('')+'</div>'])))
 const metrics=a.rules.map(x=>{
   const linked=a.rules.filter(y=>y.s===x.s)
   const i=linked.indexOf(x)
   const cases=hits(x.s).filter((t,j)=>j%linked.length===i)
   const weight=1+(Number(x.r.tech.slice(1))%8)
   const effort=Math.round(weight*volumeAll({...c,sources:[x.s]})/1000)
   const label=!x.r.enabled?'Deprecated':x.state==='Blind'?'Dead':x.state==='Unproven'?'Unvalidated':x.state==='Partial'?'Degraded':cases.length>=2?'Noisy':'Healthy'
   return {...x,effort,cases,label}
 })
 function evidence(x){
   show(esc(x.r.name),facts([['Dependency',x.s.name+' → '+x.r.tech],['Classification',x.label],['Cost model',x.effort+' relative units'],['Optimization',x.effort>200?'Review expensive conditions':'Monitor input changes'],['Quality check','Sample association only. Confirm disposition before tuning.']])+table(['Incident','Status'],x.cases.map(t=>[btn('INC-'+t.id,()=>incident(c,t),'link'),t.status]))+btn('Inspect rule',()=>ruleDetail(c,x.r)))
 }
 const offenders=metrics.filter(x=>x.cases.length).sort((x,y)=>y.cases.length-x.cases.length)
 const noisy=panel('Top incident generators',table(['Detection','Source','Incidents','Open'],offenders.map(x=>[btn(esc(x.r.name),()=>evidence(x),'link'),esc(x.s.name),x.cases.length,x.cases.filter(t=>t.status!=='Resolved').length])))
 if(view==='noise')return noisy+panel('Filtering opportunities · hypothetical 10% reduction',table(['Source','Priority','Rule dependencies','Estimated EPS saved','Review'],c.sources.map(s=>{
   const n=a.rules.filter(x=>x.s===s).length
   return [esc(s.name),n?'Protected':'Review',n,n?'0':(volumeAll({...c,sources:[s]})/864000).toFixed(3),btn('Inspect',()=>troubleshoot(c,s))]
 })))
 const order=['Highest cost','Most incidents','Health class','Rule name']
 metrics.sort((x,y)=>filter.order===order[1]?y.cases.length-x.cases.length:filter.order===order[2]?x.label.localeCompare(y.label):filter.order===order[3]?x.r.name.localeCompare(y.r.name):y.effort-x.effort)
 return switcher(order,'order')+panel('Rule explorer · simulated cost',table(['Detection','Class','Input','Cost units','Incidents'],metrics.map(x=>[btn(esc(x.r.name),()=>evidence(x),'link'),pill(x.label),esc(x.s.name),x.effort,x.cases.length])))+noisy
}

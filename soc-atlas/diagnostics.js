'use strict'
function diagnostics(c){
 const a=assessment(c)
 const hits=s=>c.tickets.filter(t=>t.source===s.id)
 if(view==='engine')return engineBody(c)
 if(view==='telemetry')return telemetryChecks(c)
 if(view==='readiness')return panel('Use case effectiveness',table(['Category','Rules'],levels.slice(0,4).map(k=>[k,a.count(k)])))+
   panel('Rules with a missing input',table(['Detection','State','What is missing','Action'],a.rules.filter(x=>['Blind','Partial'].includes(x.state)).map(x=>[btn(esc(x.r.name),()=>ruleDetail(c,x.r),'link'),pill(x.state),esc(!x.r.enabled?'The rule is switched off':x.state==='Partial'?gapOf(c,x.r):x.s.name+' · '+x.health),!x.r.enabled?'Enable the rule or retire it':x.state==='Partial'?'Add the missing input':'Restore the log source'])))+
   panel('Log sources and the rules that need them',table(['Source','Delivery','Dependent rules'],c.sources.map(s=>[btn(esc(s.name),()=>sourceDetail(c,s),'link'),pill(A.health(c,s)),'<div class="tools">'+a.rules.filter(x=>x.s===s).map(x=>btn(esc(x.r.name),()=>ruleDetail(c,x.r),'link')).join('')+'</div>'])))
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

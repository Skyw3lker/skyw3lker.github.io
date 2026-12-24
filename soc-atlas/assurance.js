'use strict'
// Illustrative rule mappings, independent of private assessment records.
const patterns=[
 ['Privileged sign-in',3,'T1078'],['New service',1,'T1543'],['Policy change',3,'T1098'],
 ['Unusual process',5,'T1059'],['Access failure',3,'T1110'],['Unusual web request',4,'T1190'],
 ['New local account',1,'T1136'],['Unexpected scheduled job',5,'T1053'],['Service inventory query',1,'T1047'],
 ['Registry startup change',1,'T1547'],['Unexpected account enumeration',3,'T1087'],
 ['Remote session anomaly',2,'T1021'],['Abnormal outbound transfer',2,'T1041'],
 ['Suspicious application traffic',2,'T1071'],['Archive creation burst',5,'T1560'],
 ['Host inventory anomaly',5,'T1082'],['Network discovery burst',2,'T1046'],
 ['Unexpected file rewrite burst',5,'T1486'],['Unusual download volume',2,'T1105'],
 ['Unexpected account lockout',3,'T1531'],['Unexpected mail access',6,'T1114'],
 ['Unusual shared folder discovery',1,'T1135'],['Unexpected remote host discovery',7,'T1018']
]
const names=new Map(enterprise.flatMap(t=>t[2]))
const levels=['Covered','Partial','Unproven','Blind','No content']
const explanations=['Reporting input and simulated validation passed','Reporting input with incomplete field mapping','Validation evidence is missing or outdated','Rule disabled or required feed unavailable','No mapped detection in this exercise']
function seedRules(c){
 if(!c.sources.length||c.rules[0]?.tech)return
 c.rules=patterns.filter(([,source])=>c.sources.some(s=>s.id===source)).map(([name,source,tech],i)=>{
   const enabled=c.rules[i]?.enabled??true
   const n=(i+3*c.id)%11
   return {name,source,tech,enabled,proof:n===0?'Partial':n===1||i===5?'Unproven':'Covered',version:1}
 })
}
function evaluateRule(c,r){
 const s=c.sources.find(x=>x.id===r.source)
 const health=A.health(c,s)
 const state=!r.enabled||['Stale','Disconnected','Paused'].includes(health)?'Blind':health!=='Reporting'||r.version!==s.revision?'Unproven':r.proof
 return {r,s,health,state}
}
function assessment(c){
 const rules=c.rules.map(r=>evaluateRule(c,r))
 const mapped=new Map(rules.map(x=>[x.r.tech,x]))
 const count=k=>rules.filter(x=>x.state===k).length
 const covered=count('Covered'),m=stats([c])
 const ratio=(x,y)=>y?Math.round(x*100/y):0
 const telemetry=ratio(m.reporting,m.sources),assurance=ratio(covered,rules.length),enabled=ratio(rules.filter(x=>x.r.enabled).length,rules.length)
 const readiness=ratio(m.approved,m.scope)
 const stages=[m.approved>0,m.reporting>0,covered>0,covered===rules.length&&readiness===100&&telemetry===100]
 const maturity=stages.includes(false)?stages.indexOf(false):4
 const overall=Math.round((telemetry+assurance+enabled+readiness+maturity*25)/5)
 const risk=overall>=75?'Healthy':overall>=60?'Needs attention':overall>=45?'High risk':'Critical'
 const tasks=[]
 if(m.reporting<m.sources)tasks.push(['Restore collection',m.sources-m.reporting,'sources'])
 if(m.scope>m.approved||!m.scope)tasks.push(['Confirm scope',m.scope-m.approved||1,'scope'])
 if(count('Blind'))tasks.push(['Review blind detections',count('Blind'),'mitre'])
 if(rules.length>covered+count('Blind'))tasks.push(['Validate rule evidence',rules.length-covered-count('Blind'),'engineering'])
 if(!rules.length)tasks.push(['Map first use case',1,'engineering'])
 return {c,mapped,rules,count,covered,telemetry,assurance,enabled,readiness,maturity,overall,risk,tasks}
}
function assessmentReport(c){
 const a=assessment(c)
 return {customer:c.name,platforms:A.destinations(c).map(k=>({name:k,health:environment(c,k).state})),overall:a.overall,risk:a.risk,telemetry:a.telemetry,assurance:a.assurance,enabled:a.enabled,maturity:a.maturity,covered:a.covered,total:names.size,actions:a.tasks.map(([task,count])=>({task,count})),techniques:[...names].map(([id,name])=>{
   const x=a.mapped.get(id)
   return {id,name,state:x?.state||'No content',rule:x?.r.name,source:x?.s.name,destination:x?.s.destination,feed:x?.health}
 })}
}
function masterPage(){
 const rows=active().map(assessment).sort((a,b)=>a.overall-b.overall)
 const avg=k=>rows.length?Math.round(rows.reduce((s,a)=>s+a[k],0)/rows.length):'—'
 const tasks=rows.flatMap(a=>a.tasks.map(([task,n,v])=>({state:task,text:a.c.name+' '+task,cells:[identity(a.c),task,n,pill(a.risk),link('Review →',v,a.c)]})))
 function scoring(){
  show('Assessment method',facts([['Overall','Equal weight for reporting feeds, validated rules, enabled rules, approved scope and maturity. Missing evidence scores zero.'],['Risk','Healthy ≥75 · Needs attention 60–74 · High risk 45–59 · Critical below 45'],['Maturity','Cumulative stages from 0 to 4. Approved scope, reporting feed, validated rule, then all mapped rules validated with full scope and feed readiness.'],['MITRE','Unique covered parent techniques / '+names.size+' in the Enterprise index. Mapping alone gives no credit.'],['Service health','The Customers page separately highlights current delivery issues, including open requests and incidents.']]))
 }
 return heading('MSSP master view','Assessment ranking · Active customers · Lowest score first',btn('Scoring',scoring)+btn('Export portfolio',()=>download('master',{simulation:true,customers:active().map(assessmentReport)}),'primary','export'))+
 cards([['customers','Customers',rows.length,rows.filter(a=>a.overall<75).length+' below 75',()=>go('customers')],['service','Mean score',avg('overall'),'Out of 100',scoring],['cases','Mean assurance',avg('assurance')+'%','Validated rules',scoring],['sources','Mean telemetry',avg('telemetry')+'%','Reporting feeds',scoring]])+
 panel('Customer ranking',table(['Customer','SIEM','Score','Risk','Assurance','Telemetry','MITRE','Enabled','Maturity','Open'],rows.map(a=>{
   const c=a.c
   return [identity(c),A.destinations(c).join(" + "),'<strong>'+a.overall+'</strong>'+bar(a.overall,100),pill(a.risk),link(a.assurance+'%','engineering',c),link(a.telemetry+'%','telemetry',c),link(a.covered+' / '+names.size,'mitre',c),link(a.enabled+'%','assets',c),link(a.maturity+' / 4','readiness',c),stats([c]).open]
 })),link('Manage customers →','customers'))+
 grid('Recommended engagements',['Customer','Next action','Items','Account risk','Workspace'],tasks)
}
function technique(c,id){
 const a=assessment(c),x=a.mapped.get(id),level=x?.state||'No content'
 const details=[['Assessment',level],['Tactics',enterprise.filter(t=>t[2].some(z=>z[0]===id)).map(t=>t[1]).join(', ')],['Detection',x?.r.name||'None']]
 if(x)details.push(['Rule',x.r.enabled?'Enabled':'Disabled'],['Required input',x.s.name],['Collection',x.health],['Evidence',x.r.version===x.s.revision?x.r.proof:'Revalidation required'])
 let tools=x?btn('Inspect feed',()=>sourceDetail(c,x.s)):''
 if(!portal&&!A.archived(c)){
  if(!x&&c.sources.length)tools+=btn('Map use case',()=>mapRule(c,id),'primary')
  if(x)tools+=btn('Review rule',()=>ruleDetail(c,x.r),'primary')
 }
 show(id+' · '+esc(names.get(id)),'<p>'+explanations[levels.indexOf(level)]+'.</p>'+facts(details)+'<div class="tools">'+tools+'</div>')
}
function matrixPage(c){
 const a=assessment(c),status=filter.level||'',tactic=filter.tactic||'',q=filter.tech||''
 const state=id=>a.mapped.get(id)?.state||'No content'
 let visible=0
 const cols=enterprise.map(([tid,title,items])=>{
   const selected=items.filter(([id,n])=>(!tactic||tactic===title)&&(!status||state(id)===status)&&(id+' '+n).toLowerCase().includes(q.toLowerCase())).sort(([i],[j])=>levels.indexOf(state(i))-levels.indexOf(state(j)))
   visible+=selected.length
   if(!selected.length)return ''
   return `<div><div class="tactic"><strong>${esc(title)}</strong><small>${tid} · ${items.filter(([id])=>state(id)==='Covered').length}/${items.length} covered</small></div>${selected.map(([id,name])=>btn(`<small>${id} · ${state(id)}</small>${esc(name)}`,()=>technique(c,id),'cell s'+levels.indexOf(state(id)))).join('')}</div>`
 }).join('')
 return heading('MITRE ATT&CK® coverage',esc(c.name)+' · Enterprise parent techniques · Simulated detection evidence',btn('Export matrix',()=>download('coverage',{simulation:true,...assessmentReport(c)}),'','export'))+
 panel(a.covered+' / '+names.size+' techniques covered',
 '<div class="tools filters">'+levels.map((k,i)=>btn(k+' · '+(i===4?names.size-a.mapped.size:a.count(k)),()=>{filter.level=status===k?'':k;render()},'s'+i+(status===k?' marked':''))).join('')+'</div>'+
 `<div class="tools filters"><input id="techSearch" aria-label="Find technique" placeholder="Technique name or ID…" value="${esc(q)}"><select id="tactic" aria-label="Tactic"><option value="">All tactics</option>${options(enterprise.map(t=>t[1]),tactic)}</select>${btn('Clear filters',()=>{filter={};render()})}<small>${visible} placements · Repeated techniques count once</small></div>`+
 (visible?'<div class="matrix" tabindex="0" aria-label="Scrollable tactic matrix">'+cols+'</div>':empty('No techniques match these filters')),
 btn('Evidence key',()=>show('Coverage evidence',facts(levels.map((k,i)=>[k,explanations[i]])))))+
 '<small>MITRE ATT&CK® is a registered trademark of The MITRE Corporation. <a href="enterprise.js">Index and license</a> · Illustrative mappings only. Covered does not imply complete detection of a technique.</small>'
}

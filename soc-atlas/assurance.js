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
// What a rule needs besides its feed: Windows event IDs, building block, reference set, parsed field.
const needs={
 T1078:[[],'Successful sign-in','Privileged accounts','User name'],T1543:[[4688],'Process start','Approved software','Process name'],
 T1098:[[],'Directory change','Change windows','Changed object'],T1059:[[],'Process start','Approved software','Command line'],
 T1110:[[],'Failed sign-in','','User name'],T1190:[[],'Web request','Public servers','Request path'],
 T1136:[[4720],'Directory change','Service accounts','Account name'],T1053:[[],'Process start','Approved jobs','Command line'],
 T1047:[[4688],'Process start','Admin workstations','Command line'],T1547:[[4657],'Registry change','','Registry key'],
 T1087:[[],'Directory query','Admin workstations','User name'],T1021:[[],'Remote session','Admin workstations','Source address'],
 T1041:[[],'Outbound traffic','Backup targets','Bytes sent'],T1071:[[],'Outbound traffic','','Application'],
 T1560:[[],'File change','','File name'],T1082:[[],'Process start','','Command line'],
 T1046:[[],'Connection burst','Scanners','Destination port'],T1486:[[],'File change','','File name'],
 T1105:[[],'Outbound traffic','Approved software','Bytes received'],T1531:[[],'Failed sign-in','Service accounts','Account name'],
 T1114:[[],'Mail access','Privileged accounts','Mailbox'],T1135:[[4663],'Share access','','Share name'],
 T1018:[[],'Connection burst','Scanners','Destination address']
}
const needOf=r=>needs[r.tech]||[[],'','','User name']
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
// The one input a partial rule still misses. A passed rule proves that everything it shares works.
function gapOf(c,r){
 if(evaluateRule(c,r).state!=='Partial')return null
 const [ids,,set,field]=needOf(r)
 const proven=c.rules.filter(o=>evaluateRule(c,o).state==='Covered').flatMap(o=>needOf(o).flat())
 return set&&!proven.includes(set)?set:ids.find(id=>!proven.includes(id))||field
}
const gaps=c=>new Set(c.rules.map(r=>gapOf(c,r)).filter(Boolean))
const setSize=(c,set)=>gaps(c).has(set)?0:8+(set.length*7+c.id*31)%160
function dependencies(c,r){
 const x=evaluateRule(c,r),[ids,block,set,field]=needOf(r),fed=x.health==='Reporting'
 const tested=!r.enabled?'Switched off':x.state==='Blind'?'Waits for input':r.version!==x.s.revision?'Outdated':{Covered:'Passed',Partial:'Failed',Unproven:'Not tested'}[r.proof]
 return [['Log source',x.s.name,x.health],
  ...ids.map(id=>['Windows event ID',id+' '+windowsName(id),windowsState(c,id)]),
  ...(block?[['Building block',block,fed?'Works':'No input']]:[]),
  ...(set?[['Reference set',set,setSize(c,set)?setSize(c,set)+' entries':'Empty']]:[]),
  ['Parsed field',field,gapOf(c,r)===field?'Not parsed':'Parsed'],['Last test',r.name,tested]]
}
const TARGET=85
const stages=['Blind','Reactive','Established','Proactive','Adaptive']
const bandOf=n=>n===null?'Not assessed':n>=75?'Healthy':n>=60?'Needs attention':n>=45?'High risk':'Critical'
const mean=list=>{const known=list.filter(n=>n!==null);return known.length?known.reduce((a,b)=>a+b,0)/known.length:null}
function assessment(c){
 const rules=c.rules.map(r=>evaluateRule(c,r))
 const mapped=new Map(rules.map(x=>[x.r.tech,x]))
 const count=k=>rules.filter(x=>x.state===k).length
 const covered=count('Covered'),m=stats([c])
 const ratio=(x,y)=>y?Math.round(x*100/y):null
 const telemetry=ratio(m.reporting,m.sources),assurance=ratio(covered,rules.length),enabled=ratio(rules.filter(x=>x.r.enabled).length,rules.length)
 const readiness=ratio(m.approved,m.scope),ruleHealth=ratio(rules.filter(x=>x.r.enabled&&x.health==='Reporting').length,rules.length)
 const mitre=rules.length?ratio(keyTechniques.filter(id=>mapped.get(id)?.state==='Covered').length,keyTechniques.length):null
 const breadth=rules.length?ratio(keyTechniques.filter(id=>mapped.has(id)).length,keyTechniques.length):null
 const engine=engineHealth(c)?.score??null
 // Levels from 0 to 4. Two domains need interviews, so the exercise leaves them unmeasured.
 const domains=[['Visibility',2.5,'High','Reporting feeds and observed assets',mean([telemetry,ratio(m.seen,m.assets)])],
  ['Detection engineering',3,'High','Rules that can fire and priority techniques with a rule',mean([ruleHealth,breadth])],
  ['Detection assurance',2.5,'Medium','Rules that passed their test',assurance],
  ['Triage and investigation',3,'Low','First response within target',ratio(m.met,m.due)],
  ['Response and automation',2.5,'—','Needs an interview',null],
  ['Platform operations',3,'High','Health of the SIEM itself',engine],
  ['Continuous improvement',2.5,'—','Needs an interview',null]
 ].map(([name,goal,confidence,basis,n])=>({name,goal,confidence:n===null?'—':confidence,basis,level:n===null?null:Math.round(n/2.5)/10}))
 const level=mean(domains.map(d=>d.level)),maturity=level===null?null:Math.round(level*10)/10
 const parts=[['Detection assurance',28,assurance,'Medium','Rules that passed their test','engineering'],
  ['Telemetry',20,telemetry,'High','Feeds that report','telemetry'],
  ['MITRE coverage',16,mitre,'Medium','Covered techniques of '+keyTechniques.length+' priority techniques','mitre'],
  ['Rule health',16,ruleHealth,'High','Rules that are switched on and receive their input','rules'],
  ['Engine health',10,engine,'High','Seven checks of the SIEM itself','engine'],
  ['Maturity',10,maturity===null?null:Math.round(maturity*25),'Low','Mean of the measured domains','scorecard']]
 // What was not measured leaves the calculation. It never counts as good or as zero.
 const known=parts.filter(p=>p[2]!==null),weight=known.reduce((n,p)=>n+p[1],0)
 const overall=weight?Math.round(known.reduce((n,p)=>n+p[1]*p[2],0)/weight):null
 const risk=bandOf(overall)
 const tasks=[]
 if(m.reporting<m.sources)tasks.push(['Restore collection',m.sources-m.reporting,'sources'])
 if(m.scope>m.approved||!m.scope)tasks.push(['Confirm scope',m.scope-m.approved||1,'scope'])
 if(count('Blind'))tasks.push(['Review blind detections',count('Blind'),'mitre'])
 if(rules.length>covered+count('Blind'))tasks.push(['Validate rule evidence',rules.length-covered-count('Blind'),'engineering'])
 if(!rules.length)tasks.push(['Map first use case',1,'engineering'])
 return {c,mapped,rules,count,covered,telemetry,assurance,enabled,readiness,ruleHealth,mitre,engine,domains,maturity,parts,overall,risk,tasks}
}
function assessmentReport(c){
 const a=assessment(c)
 return {customer:c.name,assessment:assessmentId(c),built:A.when(c.built),platforms:A.destinations(c).map(k=>({name:k,health:environment(c,k).state})),overall:a.overall,target:TARGET,risk:a.risk,
  parts:a.parts.map(([part,weight,score,confidence,basis])=>({part,weight,score,confidence,basis})),findings:findings(c).map(({id,severity,title,evidence,impact,fix})=>({id,severity,title,evidence,impact,fix})),
  telemetry:a.telemetry,assurance:a.assurance,enabled:a.enabled,maturity:a.maturity,covered:a.covered,total:names.size,actions:a.tasks.map(([task,count])=>({task,count})),techniques:[...names].map(([id,name])=>{
   const x=a.mapped.get(id)
   return {id,name,state:x?.state||'No content',rule:x?.r.name,source:x?.s.name,destination:x?.s.destination,feed:x?.health}
 })}
}
function masterPage(){
 const rows=active().map(assessment).sort((a,b)=>(a.overall??101)-(b.overall??101))
 const avg=k=>{const n=mean(rows.map(a=>a[k]));return n===null?'—':Math.round(n)}
 const tasks=rows.flatMap(a=>a.tasks.map(([task,n,v])=>({state:task,text:a.c.name+' '+task,cells:[identity(a.c),task,n,pill(a.risk),link('Review →',v,a.c)]})))
 function scoring(){
  show('Assessment method',facts([...assessment(client()).parts.map(([part,weight,,confidence,basis])=>[part+' · '+weight+'%',basis+'. Confidence '+confidence.toLowerCase()+'.']),['Not measured','Such a part leaves the calculation. It never counts as good or as zero.'],['Bands','Healthy ≥75 · Needs attention 60–74 · High risk 45–59 · Critical below 45 · Target '+TARGET],['Maturity','Mean of the measured domains, 0 to 4: '+stages.join(', ')+'.'],['MITRE','The score counts covered priority techniques. The matrix shows all '+names.size+' parent techniques. A rule without a passed test gives no credit.'],['Delivery','The Customers page shows the state of the service. It is not part of the score.']]))
 }
 return heading('MSSP master view','Assessment ranking · Active customers · Lowest score first',btn('Sync all customers',()=>syncNow(active()),'','sync')+btn('Scoring',scoring)+btn('Export portfolio',()=>download('master',{simulation:true,customers:active().map(assessmentReport)}),'primary','export'))+
 cards([['customers','Customers',rows.length,rows.filter(a=>a.overall!==null&&a.overall<75).length+' below 75',()=>go('customers')],['scorecard','Mean score',avg('overall'),'Out of 100 · target '+TARGET,scoring],['cases','Mean assurance',avg('assurance')+'%','Validated rules',scoring],['sources','Mean telemetry',avg('telemetry')+'%','Reporting feeds',scoring]])+
 panel('Customer ranking',table(['Customer','Score','Risk','Assurance','Telemetry','MITRE','Rule health','Engine','Maturity','Findings','Last sync'],rows.map(a=>{
   const c=a.c
   return [identity(c),link('<strong>'+(a.overall??'—')+'</strong>','scorecard',c)+bar(a.overall??0,100),pill(a.risk),link(percent(a.assurance),'engineering',c),link(percent(a.telemetry),'telemetry',c),link(percent(a.mitre),'mitre',c),link(percent(a.ruleHealth),'rules',c),link(percent(a.engine),'engine',c),link((a.maturity??'—')+' / 4','scorecard',c),link(findings(c).length,'library',c),pill(c.sync?.state||'No sync')]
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
// File for the ATT&CK Navigator of MITRE, layer format 4.5.
const layerStyle={Covered:[100,'#1f7a33'],Partial:[50,'#b8860b'],Unproven:[25,'#6b6b6b'],Blind:[10,'#9b2226'],'No content':[0,'#cfd3d6']}
function navigatorLayer(c){
 const a=assessment(c)
 return {name:'SOC Atlas demo · '+c.name,versions:{navigator:'4.9.0',layer:'4.5'},domain:'enterprise-attack',description:'Invented data. '+a.covered+' of '+names.size+' parent techniques have a proven rule.',sorting:3,
  techniques:[...names.keys()].map(id=>{
   const x=a.mapped.get(id),state=x?.state||'No content',[score,color]=layerStyle[state]
   return {techniqueID:id,score,color,comment:state+(x?' · '+x.r.name:''),enabled:true,metadata:x?[{name:'Log source',value:x.s.name},{name:'Collection',value:x.health}]:[]}
  }),gradient:{colors:['#9b2226','#b8860b','#1f7a33'],minValue:0,maxValue:100},legendItems:levels.map(k=>({label:k,color:layerStyle[k][1]}))}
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
 return heading('MITRE ATT&CK® coverage',esc(c.name)+' · Enterprise parent techniques · Simulated detection evidence',btn('Export matrix',()=>download('coverage',{simulation:true,...assessmentReport(c)}),'','export')+btn('ATT&CK Navigator layer',()=>download('navigator-layer',navigatorLayer(c)),'','mitre'))+
 panel(a.covered+' / '+names.size+' techniques covered',
 '<div class="tools filters">'+levels.map((k,i)=>btn(k+' · '+(i===4?names.size-a.mapped.size:a.count(k)),()=>{filter.level=status===k?'':k;render()},'s'+i+(status===k?' marked':''))).join('')+'</div>'+
 `<div class="tools filters"><input id="techSearch" aria-label="Find technique" placeholder="Technique name or ID…" value="${esc(q)}"><select id="tactic" aria-label="Tactic"><option value="">All tactics</option>${options(enterprise.map(t=>t[1]),tactic)}</select>${btn('Clear filters',()=>{filter={};render()})}<small>${visible} placements · Repeated techniques count once</small></div>`+
 (visible?'<div class="matrix" tabindex="0" aria-label="Scrollable tactic matrix">'+cols+'</div>':empty('No techniques match these filters')),
 btn('Evidence key',()=>show('Coverage evidence',facts(levels.map((k,i)=>[k,explanations[i]])))))+
 '<small>MITRE ATT&CK® is a registered trademark of The MITRE Corporation. <a href="enterprise.js">Index and license</a> · Illustrative mappings only. Covered does not imply complete detection of a technique.</small>'
}

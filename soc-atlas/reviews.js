'use strict'
function dimensions(c){
 const a=assessment(c),m=stats([c])
 return [['Detection assurance',a.assurance],['Telemetry',a.telemetry],['MITRE coverage',Math.round(100*a.covered/names.size)],['Rule enablement',a.enabled],['Maturity',a.maturity*25],['Approved scope',a.readiness],['Asset visibility',m.assets?Math.round(100*m.seen/m.assets):0]]
}
function benchmarks(){
 const labels=dimensions(client()).map(x=>x[0]),idx=Math.max(0,labels.indexOf(filter.dimension))
 const rows=active().map(c=>[c,dimensions(c)[idx][1]]).sort((a,b)=>b[1]-a[1])
 return switcher(labels,'dimension')+panel('Cross-customer benchmarking · '+labels[idx],table(['Customer','Score','Relative coverage','Service opportunities'],rows.map(([c,n])=>[identity(c),n+'%',bar(n,100),link(assessment(c).tasks.length+' actions','readiness',c)])))
}
function posture(c){
 const a=assessment(c)
 const caps=dimensions(c)
 return panel('Security capability maturity',table(['Capability','Score','Evidence'],caps.map(([k,n])=>[k,n+'%',bar(n,100)])))+
 panel('What we can detect',table(['Technique','Use case','Validation'],a.rules.filter(x=>x.state==='Covered').map(x=>[btn(x.r.tech,()=>technique(c,x.r.tech),'link'),esc(x.r.name),pill(x.state)])),link('Attack coverage','mitre'))+
 panel('Improvement roadmap',table(['Priority','Action','Items','Next step'],a.tasks.map(([k,n,v],i)=>[i+1,k,n,link('Inspect',portal?({engineering:'mitre'}[v]||v):v,c)])))+
 panel('Quick wins','<div class="measure">'+(a.tasks.length?esc(a.tasks.slice().sort((x,y)=>x[1]-y[1])[0][0])+' · Review the smallest open work item first.':'Maintain validation evidence.')+'</div>')
}
function assuranceSummary(c){
 const a=assessment(c)
 return panel('Assurance dimensions · '+a.assurance+'% validated',table(['Dimension','Result','Progress'],dimensions(c).map(([k,n])=>[k,n+'%',bar(n,100)])))+
 panel('Coverage by tactic',table(['Tactic','Covered','Partial','Blind','Unproven','Unmapped'],enterprise.map(([,name,items])=>{
   const n=k=>items.filter(([id])=>(a.mapped.get(id)?.state||'No content')===k).length
   return [btn(esc(name),()=>{filter={tactic:name};render();window.scrollTo(0,0)},'link'),n('Covered'),n('Partial'),n('Blind'),n('Unproven'),n('No content')]
 })))
}
function reportsLibrary(c){
 const groups=['Key findings','Security posture','Inventory','Telemetry','Detection assurance','Incident review']
 const which=filter.document||groups[0],a=assessment(c),m=stats([c])
 const docs=[
 [['Action','Affected records'],a.tasks.map(([name,n])=>[name,n])],
 [['Dimension','Percentage'],dimensions(c)],
 [['Machine','Expected','Observed'],c.assets.map(x=>[x.name,x.expected?'Yes':'No',A.seen(c,x)?'Yes':'No'])],
 [['Feed','State','Last event'],c.sources.map(s=>[s.name,A.health(c,s),lastEvent(s)])],
 [['Use case','Technique','Evidence'],a.rules.map(x=>[x.r.name,x.r.tech,x.state])],
 [['Incident','Priority','State','Response'],c.tickets.map(t=>[t.title,t.severity,t.status,target(t)])]
 ]
 const [cols,rows]=docs[groups.indexOf(which)]
 return heading('Reports and findings',esc(c.name)+' · '+A.stamp(data.now)+' UTC · Synthetic snapshots',btn('Export CSV',()=>sheet('report',[cols,...rows]),'','export')+btn('Print / PDF',()=>window.print()))+
 switcher(groups,'document')+panel(esc(c.name)+' · '+which,table(cols,rows.map(row=>row.map(esc))),'<b>'+rows.length+' records</b>')+
 (portal?'':recommendations(c))
}
function frameworkPage(c){
 const choices=['All rules','Deduplicated','Framework check','Catalog check','Building blocks','By category','Coverage gaps']
 const k=filter.section||choices[0]
 const list=filter.range==='All customers'?active():[c]
 const rules=list.flatMap(o=>assessment(o).rules.map(x=>({...x,c:o})))
 const group=id=>rules.filter(x=>x.r.tech===id)
 const techs=[...new Set(rules.map(x=>x.r.tech))]
 const compare=id=>show(id+' · '+esc(names.get(id)),table(['Customer','Detection','Evidence'],group(id).map(x=>[esc(x.c.name),btn(esc(x.r.name),()=>{go('engineering',x.c);ruleDetail(x.c,x.r)},'link'),pill(x.state)])))
 const lead=heading('Use case assurance',list.length+' environments · Grouped by parent technique',btn('Export CSV',()=>sheet('use-cases',[['Customer','Rule','ID','Assessment'],...rules.map(x=>[x.c.name,x.r.name,x.r.tech,x.state])]),'','export'))+switcher(['Selected customer','All customers'],'range')+switcher(choices)
 if(k==='Building blocks'){
   const groups=list.flatMap(o=>o.sources.map(s=>{
    const deps=o.rules.filter(r=>r.source===s.id)
    const key=profile(o,s).Module
    return {text:o.name+' '+s.name+' '+key,state:A.health(o,s),cells:[esc(o.name),btn(esc(key),()=>show('Input dependencies',table(['Rule','Technique'],deps.map(r=>[btn(esc(r.name),()=>{go('engineering',o);ruleDetail(o,r)},'link'),r.tech]))),'link'),esc(s.name),pill(A.health(o,s)),deps.length]}
   }))
   return lead+grid('Shared input conditions',['Customer','Building block','Required feed','State','Consumers'],groups)
 }
 if(k==='By category'){
   return lead+panel('Tactic coverage',table(['Category','Mapped','Available','Coverage'],enterprise.map(([,category,items])=>{
    const found=items.filter(([id])=>techs.includes(id))
    return [btn(esc(category),()=>show(esc(category),table(['Technique','Customers'],found.map(([id,name])=>[btn(id+' · '+esc(name),()=>compare(id),'link'),group(id).length]))),'link'),found.length,items.length,bar(found.length,items.length)]
   })))
 }
 if(k==='Catalog check'||k==='Coverage gaps'){
   return lead+grid('Enterprise catalog',['Technique','Coverage','Customers','Review'],[...names].filter(([id])=>k==='Catalog check'||group(id).length<list.length).map(([id,name])=>{
     const rows=group(id),state=!rows.length?'No mapping':rows.length<list.length?'Partial':'Mapped'
     return {text:id+' '+name,state,cells:[btn(id+' · '+esc(name),()=>rows.length?compare(id):technique(c,id),'link'),pill(state),rows.length+' / '+list.length,btn('Gaps',()=>show('Coverage gaps · '+id,table(['Customer','Review'],list.filter(o=>!rows.some(x=>x.c===o)).map(o=>[esc(o.name),btn('Inspect',()=>{go('mitre',o);technique(o,id)},'link')]))))]}
   }))
 }
 if(k==='Deduplicated')return lead+grid('Shared and unique rules',['Technique','Customers','Overlap','Details'],techs.map(id=>{
   const n=group(id).length,state=n>1?'Shared':'Unique'
   return {text:id+' '+names.get(id),state,cells:[id+' · '+esc(names.get(id)),n,pill(state),btn('Compare',()=>compare(id))]}
 }))
 return lead+grid(k,['Rule','Customer','Technique','Evidence','Score','Review'],rules.map(x=>{
   const {r,s,state}=x,tests=[['Mapped technique',names.has(r.tech)],['Enabled',r.enabled],['Input reporting',x.health==='Reporting'],['Validation passed',state==='Covered']]
   const score=25*tests.filter(t=>t[1]).length
   const detail=()=>show('Rule scorecard · '+esc(r.name),facts(tests.map(([t,v])=>[t,v?'Pass':'Review']))+'<h3>Why this rule matters</h3><p>Provides evidence for '+esc(names.get(r.tech))+' using '+esc(s.name)+'.</p><h3>When to enable it</h3><p>Confirm the input profile, validate required fields and review false positives.</p>'+btn('Inspect rule',()=>{go('engineering',x.c);ruleDetail(x.c,r)}))
   return {text:[r.name,r.tech,x.c.name,s.name].join(' '),state,cells:[btn(esc(r.name),detail,'link'),esc(x.c.name),r.tech,pill(state),score+' / 100',btn(k==='Framework check'?'Scorecard':'Justification',detail)]}
 }))
}
function rulePair(c){
 if(c.rules.length<2)return empty('Map two rules to compare their signals.')
 const choose=(key,fallback)=>`<select data-side="${key}" aria-label="${key} rule">${c.rules.map((r,i)=>`<option value="${i}" ${i===(filter[key]??fallback)?'selected':''}>${esc(r.name)}</option>`).join('')}</select>`
 const one=c.rules[filter.firstRule??0],two=c.rules[filter.secondRule??1]
 const signals=r=>{
   const {s}=evaluateRule(c,r),p=profile(c,s)
   return [r.tech,p.Product,p.Module,p.Format,...enterprise.filter(t=>t[2].some(([id])=>id===r.tech)).map(t=>t[1])]
 }
 const left=signals(one),right=signals(two),shared=left.filter(v=>right.includes(v)),union=[...new Set([...left,...right])]
 const score=shared.length/union.length
 const verdict=one===two?'Choose different rules':score>=0.6&&shared.length>=2?'Review possible overlap':shared.length?'Some shared inputs':'Distinct signals'
 return panel('Compare two rules · '+esc(c.name),'<div class="tools filters">'+choose('firstRule',0)+choose('secondRule',1)+'</div>'+
 table(['Signal overlap','Verdict','Shared','First only','Second only'],[[pct(shared.length,union.length),verdict,esc(shared.join(', ')),esc(left.filter(v=>!shared.includes(v)).join(', ')),esc(right.filter(v=>!shared.includes(v)).join(', '))]]))+
 '<small>Overlap uses the sample technique, tactics and collection metadata. Validate rule logic before any merge.</small>'
}
function comparison(c){
 const list=active(),first=list.find(x=>x.id===filter.left)||list.find(x=>x===c)||list[0],other=list.find(x=>x.id===filter.right)||list.find(x=>x!==first)
 if(!first||!other)return rulePair(c)+empty('Two active customers are needed for portfolio comparison.')
 const pick=(k,o)=>`<select aria-label="${k} customer" data-side="${k}">${list.map(x=>`<option value="${x.id}" ${o===x?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`
 const left=assessment(first),right=assessment(other)
 const ids=[...new Set([...left.mapped.keys(),...right.mapped.keys()])]
 const shared=ids.filter(id=>left.mapped.has(id)&&right.mapped.has(id))
 const tabs=['Comparison','Merge recommendations','Transfer readiness']
 const tab=filter.compare||tabs[0]
 const lead=switcher(tabs,'compare')+(tab==='Comparison'?rulePair(c):'')+'<div class="tools">'+pick('left',first)+' versus '+pick('right',other)+'</div>'
 if(first===other)return lead+empty('Choose different customers.')
 if(tab==='Transfer readiness'){
   const cost=x=>x.state==='Blind'?'Not transferable':x.state!=='Covered'?'Complex':profile(first,x.s).Format==='JSON'?'Easy':'Medium'
   const types=['Easy','Medium','Complex','Not transferable']
   return lead+panel('Migration work breakdown',table(['Complexity','Rules'],types.map(k=>[k,left.rules.filter(x=>cost(x)===k).length])))+
   grid('Transfer assessment · '+esc(first.name)+' → '+esc(other.name),['Rule','Complexity','Target mapping','Friction'],left.rules.map(x=>({text:x.r.name,state:cost(x),cells:[btn(esc(x.r.name),()=>technique(first,x.r.tech),'link'),cost(x),right.mapped.has(x.r.tech)?'Already mapped':'Gap',cost(x)==='Easy'?'Verify schema':'Validate prerequisites']})))
 }
 const cell=(o,id)=>o.mapped.has(id)?btn(o.mapped.get(id).state,()=>ruleDetail(o.c,o.mapped.get(id).r),'link'):'Absent'
 return lead+panel(shared.length+' shared · '+(ids.length-shared.length)+' unique',table(['Technique',esc(first.name),esc(other.name),'Recommendation'],ids.filter(id=>tab==='Comparison'||shared.includes(id)).map(id=>[id+' · '+esc(names.get(id)),cell(left,id),cell(right,id),shared.includes(id)?left.mapped.get(id).state===right.mapped.get(id).state?'Compare logic before consolidation':'Resolve evidence mismatch':'Assess missing mapping'])))
}
document.addEventListener('change',e=>{
 const side=e.target.dataset.side
 if(['left','right','firstRule','secondRule'].includes(side)){filter[side]=+e.target.value;filter.page=1;render()}
})

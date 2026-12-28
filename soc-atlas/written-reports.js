'use strict'
// Written reports. Every number comes from the same functions as the pages, so a report never contradicts a page.
const P=(...x)=>x.map(t=>'<p>'+esc(t)+'</p>').join(''),H=x=>'<h3>'+esc(x)+'</h3>',L=list=>'<ul>'+list.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'
const T=(heads,rows)=>table(heads,rows.map(r=>r.map(v=>esc(v))))
const score=n=>n===null?'Not measured':n+' / 100'
const scoreTable=a=>T(['Part','Weight','Score','Confidence','Basis'],a.parts.map(([k,w,n,conf,basis])=>[k,w+'%',score(n),n===null?'—':conf,basis]))
const findingTable=list=>T(['ID','Severity','Finding','Impact','Fix'],list.map(f=>[f.id,f.severity,f.title,f.impact,f.fix]))
const onlyQRadar=c=>engineHealth(c)!==null
const reports=[
 ['Executive','Executive summary','The result on one page',c=>{
  const a=assessment(c),m=stats([c]),list=findings(c),urgent=list.filter(f=>['Critical','High'].includes(f.severity))
  return P(c.name+' reaches '+score(a.overall)+'. The target is '+TARGET+'. The result is in the band "'+a.risk+'".',
   m.reporting+' of '+m.sources+' log sources report and '+m.seen+' of '+m.assets+' declared assets are observed. '+a.covered+' of '+c.rules.length+' detection rules passed their last test.')+
   H('What needs a decision')+(urgent.length?L(urgent.map(f=>f.title+'. '+f.fix)):P('No critical or high finding is open.'))+
   H('What the company can detect today')+T(['Capability','Status','Proven techniques'],capabilities.map(([name,,,ids])=>{const r=reach(a,ids);return [name,r.state,r.ok+' of '+ids.length]}))+
   H('How the score is built')+scoreTable(a)
 }],
 ['Executive','Risk register','Open findings by severity',c=>{
  const list=findings(c)
  return P(list.length+' findings are open. A finding marked as inference is a conclusion from the data. All others were counted.')+
   T(['ID','Severity','Finding','Evidence','Impact','Kind','Confidence'],list.map(f=>[f.id,f.severity,f.title,f.evidence,f.impact,f.kind,f.confidence]))
 }],
 ['Executive','Improvement roadmap','What to do first, next and later',c=>horizons.map((h,i)=>H(h)+T(['Step','Result','Theme','Effort','Finding'],findings(c).filter(f=>f.when===i).map(f=>[f.fix,f.gain,f.theme,f.effort,f.id]))).join('')+P('Effort is a size class. Durations need figures from earlier projects and are not stated.')],
 ['Executive','Compliance control coverage','ISO/IEC 27001:2022 Annex A',c=>P('This report infers control coverage from monitoring data. It is not a certification and does not replace an audit.')+T(['Control','Title','Status','Score','Evidence','Next step'],controls(c).map(x=>[x.id,x.title,x.state,x.n===null?'—':x.n,x.evidence,x.next]))],
 ['Assessment','Detection assurance summary','How far the detections can be trusted',c=>{
  const a=assessment(c)
  return P('Detection assurance is '+score(a.assurance)+'. It counts the rules that passed a test with the current log source profile.')+
   T(['State','Rules','Meaning'],levels.slice(0,4).map((k,i)=>[k,a.count(k),explanations[i]]))+H('Rules without a valid proof')+
   T(['Rule','Technique','State','Log source'],a.rules.filter(x=>x.state!=='Covered').map(x=>[x.r.name,x.r.tech,x.state,x.s.name]))
 }],
 ['Assessment','Maturity assessment','Seven domains, level 0 to 4',c=>{
  const a=assessment(c)
  return P('The mean of the measured domains is '+(a.maturity??'—')+' of 4'+(a.maturity===null?'.':', stage "'+stages[Math.floor(a.maturity)]+'".'),'A domain without data is marked as not measured. It is left out of the mean and never counts as zero.')+
   T(['Domain','Now','Target','Gap','Confidence','Basis'],a.domains.map(d=>[d.name,d.level??'Not measured',d.goal,d.level===null?'—':Math.max(0,Math.round(10*(d.goal-d.level))/10),d.confidence,d.basis]))+
   H('Stages')+T(['Level','Stage','Meaning'],[['0','Blind','No reliable view of attacks'],['1','Reactive','Alerts exist, gaps are unknown'],['2','Established','Collection and rules follow a plan'],['3','Proactive','Rules are tested and gaps are managed'],['4','Adaptive','Tests and improvements run all the time']])
 }],
 ['Assessment','Engine health check','Condition of the QRadar console',c=>{
  const e=engineHealth(c)
  return P('The console scores '+e.score+' of 100 ('+strength(e.score).toLowerCase()+').')+T(['Check','Weight','Reading','Score'],e.parts.map(([k,w,n,text])=>[k,w+'%',text,n]))+H('Findings')+findingTable(findings(c).filter(f=>f.theme==='Platform'))+
   P('The sum of the collector peaks is '+(e.peaks[0]+e.peaks[1])+' events per second against a licence of '+licence+'. This is an upper bound, because the peaks may fall in different minutes. The '+e.held.toLocaleString('en-US')+' held-back events were counted.')
 },onlyQRadar],
 ['Telemetry','Telemetry coverage','Which events arrive and which are missing',c=>{
  const win=windowsCoverage(c),m=stats([c]),machines=windowsMachines(c)
  return P(m.reporting+' of '+m.sources+' log sources report.')+T(['Log source','State','Events in 24 h','Last event'],c.sources.map(s=>[s.name,A.health(c,s),A.volume(c,24,[s]).toLocaleString('en-US'),lastEvent(s)]))+H('Windows events')+
   (win?P(win.present.length+' of '+win.rows.length+' key events arrive. Weighted by their use for detection this is '+win.score+' of 100.')+T(['ID','Event','Weight','Events in 24 h','State'],win.rows.map(x=>[x.id,x.name,x.weight,x.count.toLocaleString('en-US'),x.state])):P('No Windows log source has sent events yet, so these events are not measured.'))+
   (machines.rows.length?H('Windows log sources with missing events')+P(machines.rows.length+' of '+machines.checked+' Windows log sources do not send everything that rules need.')+T(['Log source','What is missing','What to do'],machines.rows):'')
 }],
 ['Telemetry','Log source assessment','Technology, path and dependent rules',c=>T(['Log source','Technology','Path','SIEM','State','Rules','Assets'],c.sources.map(s=>{const p=profile(c,s);return [s.name,A.title(p),p.Method+' '+p.Protocol+' '+p.Format,s.destination,A.health(c,s),c.rules.filter(r=>r.source===s.id).length,c.assets.filter(x=>x.source===s.id).length]}))+H('Findings')+findingTable(findings(c).filter(f=>f.theme==='Visibility'))],
 ['Detection','Detection coverage','ATT&CK coverage by tactic',c=>{
  const a=assessment(c)
  return P(a.covered+' of '+names.size+' parent techniques have a proven rule. '+keyTechniques.filter(id=>a.mapped.get(id)?.state==='Covered').length+' of '+keyTechniques.length+' priority techniques are proven. A rule without a passed test gives no credit.')+
   T(['Tactic','Proven','With a rule','Techniques'],enterprise.map(([,name,items])=>[name,items.filter(([id])=>a.mapped.get(id)?.state==='Covered').length,items.filter(([id])=>a.mapped.has(id)).length,items.length]))+
   H('Priority techniques without a rule')+T(['Capability','Techniques'],capabilities.map(([name,,,ids])=>[name,ids.filter(id=>!a.mapped.has(id)).map(id=>id+' '+names.get(id)).join(', ')]).filter(x=>x[1]))
 }],
 ['Detection','Rule health','Rules that work and rules that cannot',c=>{
  const a=assessment(c),lists=[...new Set(c.rules.map(r=>needOf(r)[2]).filter(Boolean))]
  return P(a.rules.filter(x=>x.r.enabled&&x.health==='Reporting').length+' of '+a.rules.length+' rules are switched on and receive their input.')+
   H('Fix first')+T(['Rule','Problem','Evidence','What to do'],fixFirst(c).rows.map(y=>[y.r.name,y.problem,y.evidence,y.action]))+H('All rules')+
   T(['Rule','State','Log source','Missing input'],a.rules.map(x=>[x.r.name,x.state,x.s.name,!x.r.enabled?'Rule is switched off':x.health!=='Reporting'?'Log source '+x.health.toLowerCase():gapOf(c,x.r)||'—']))+
   H('Reference sets')+T(['Reference set','Entries','Rules that use it'],lists.map(k=>[k,setSize(c,k)||'Empty',c.rules.filter(r=>needOf(r)[2]===k).length]))
 }],
 ['Migration','SIEM migration readiness','Which target fits the current rules',c=>P('The table rates how the '+c.rules.length+' rules of '+c.name+' move to each target. The rating covers the rules only. Parsers, sizing and operations also decide which target fits.')+
   T(['Target','Readiness','Easy','Review','Rewrite','New design','Complexity','Effort'],compareTargets(c).map(x=>[x.name,x.ready+'%',...[0,1,2,3].map(x.count),x.complexity,x.effort])),onlyQRadar],
 ['Migration','SIEM migration export plans','How the content leaves QRadar and where it goes',c=>H('Before the export')+T(['Gate','Reason'],exportGates(c))+H('Content on QRadar')+T(['Content','Count'],inventoryOf(c))+
   compareTargets(c).map(x=>H(x.name+' · '+x.ready+'% ready')+T(['Content on QRadar','Becomes'],inventoryOf(c).map(([k],i)=>[k,x.t.becomes[i]]))+P('Import: '+x.t.load,'Sizing: '+x.t.size)).join('')+H('Phases')+T(['Phase','Effort','Work','Done when'],phases),onlyQRadar],
 ['Method','Assurance methodology','How SOC Atlas measures',c=>H('Rules for every number')+L(['Each score names its source, its time window and its confidence.','What was not measured is shown as not measured. It never counts as healthy and never as zero.','A rule gives credit only after a passed test. A mapping alone gives none.','When a sync fails, the last good data stays and the page says how old it is.','Conclusions are marked as inference. Counted values are not.'])+
   H('Weights of the overall score')+scoreTable(assessment(c))+H('Bands')+T(['Score','Band'],[['75 to 100','Healthy'],['60 to 74','Needs attention'],['45 to 59','High risk'],['0 to 44','Critical']])]
]
function reportList(c){
 const open=reports.filter(r=>!r[4]||r[4](c)),chosen=open.find(r=>r[1]===filter.report)
 const choose=name=>{filter.report=name;render();$('main').focus();window.scrollTo(0,0)}
 if(chosen)return '<div class="tools">'+btn('← All reports',()=>choose(''))+btn('Print or save as PDF',()=>window.print(),'primary')+`</div><section class="paper"><b>${esc(c.name)} · ${assessmentId(c)} · ${A.when(c.built)}</b><h2>${chosen[1]}</h2><p>${chosen[2]}</p>${chosen[3](c)}<p><small>Invented data of the SOC Atlas demo.</small></p></section>`
 return [...new Set(open.map(r=>r[0]))].map(group=>panel(group,'<div class="shelf">'+open.filter(r=>r[0]===group).map(r=>btn(`<span class="square">${icon('library')}</span><span><strong>${r[1]}</strong><small>${r[2]}</small></span>${icon('right')}`,()=>choose(r[1]),'task')).join('')+'</div>')).join('')+
  (open.length<reports.length?'<p class="notice">'+esc(c.name)+' has no QRadar console. The engine and migration reports exist for QRadar customers only.</p>':'')
}

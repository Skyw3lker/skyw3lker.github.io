'use strict'
// Invented capability list in business language. Its techniques are the priority set of the MITRE score.
const capabilities=[
 ['Stolen or misused accounts','Attackers sign in as employees and nobody notices.',true,['T1078','T1110','T1098','T1531','T1087','T1136']],
 ['Password and ticket theft','One stolen password opens many systems.',true,['T1003','T1558']],
 ['Malicious programs','Harmful programs run on computers and survive a restart.',false,['T1059','T1053','T1047','T1543','T1547','T1055']],
 ['Attacks on public services','A website or a remote access point becomes the way in.',true,['T1190','T1133','T1505']],
 ['Movement between systems','One infected computer becomes many.',false,['T1021','T1046','T1018','T1135','T1082','T1550','T1570']],
 ['Hidden remote control','Attackers keep control of infected computers from outside.',false,['T1071','T1105','T1219','T1572']],
 ['Data theft','Business data leaves the company.',true,['T1041','T1560','T1114','T1567']],
 ['Ransomware and destruction','Files are encrypted or deleted and work stops.',true,['T1486','T1490','T1489','T1485']],
 ['Phishing','Employees open harmful messages.',false,['T1566','T1204']],
 ['Switched-off security tools','Attackers disable the tools that would report them.',false,['T1685','T1070']]
]
const keyTechniques=[...new Set(capabilities.flatMap(x=>x[3]))]
const tone=n=>n===null?'none':n>=75?'good':n>=60?'fair':'poor'
function dial(n,label,goal){
 const point=(value,r)=>{const t=Math.PI*(1-value/100);return (60+r*Math.cos(t)).toFixed(1)+' '+(60-r*Math.sin(t)).toFixed(1)}
 return `<svg class="dial ${tone(n)}" viewBox="0 0 120 76" role="img" aria-label="${label}: ${n===null?'not measured':n+' of 100'}${goal?', target '+goal:''}"><path pathLength="100" d="M10 60a50 50 0 0 1 100 0"/><path pathLength="100" stroke-dasharray="${n||0} 100" d="M10 60a50 50 0 0 1 100 0"/>${goal?`<path class="goal" d="M${point(goal,42)}L${point(goal,58)}"/>`:''}<text x="60" y="58">${n??'—'}</text><text x="60" y="73" class="unit">${goal?'Target '+goal:'of 100'}</text></svg>`
}
const severities=['Critical','High','Medium','Low']
const horizons=['Now · 0 to 30 days','Next · 30 to 90 days','Later · 90 to 180 days']
const plural=(n,one,many)=>n+' '+(n===1?one:many)
// Every gap that the data of this customer shows. The key findings, the roadmap, the risk register and the reports all read this list.
function findings(c){
 const a=assessment(c),m=stats([c]),win=windowsCoverage(c),e=engineHealth(c),list=[]
 const add=(id,severity,when,theme,effort,view,title,evidence,impact,fix,gain,extra)=>list.push({id,severity,when,theme,effort,view,title,evidence,impact,fix,gain,confidence:'High',kind:'Fact',window:'24 h',...extra})
 const inState=(...states)=>c.sources.filter(s=>states.includes(A.health(c,s)))
 const depends=feeds=>plural(c.rules.filter(r=>feeds.some(s=>s.id===r.source)).length,'rule','rules')+' and '+plural(c.assets.filter(x=>x.expected&&feeds.some(s=>s.id===x.source)).length,'declared asset depends','declared assets depend')
 const silent=inState('Stale','Disconnected'),pending=inState('Pending'),review=inState('Review')
 const down=c.collectors.filter(x=>!x.up)
 if(down.length)add('T1','Critical',0,'Visibility','Small','service',plural(down.length,'collector is offline','collectors are offline'),down.map(x=>x.id).join(', ')+' does not answer.','Every feed behind this collector is silent.','Bring the collector back and confirm a new event on each feed.','The feeds behind it report again')
 if(silent.length)add('T2',c.rules.filter(r=>silent.some(s=>s.id===r.source)).length>4?'Critical':'High',0,'Visibility','Small','sources',plural(silent.length,'log source stopped','log sources stopped')+' sending',silent.map(s=>s.name+', last event '+(s.last===null?'unknown':A.when(s.last))).join('; '),depends(silent)+' on them.','Check the collector, the sender and the network path of the silent log source. Then confirm a new event.','Rules on these feeds can fire again')
 if(pending.length)add('T3','Medium',0,'Visibility','Small','sources',plural(pending.length,'log source waits','log sources wait')+' for a first event',pending.map(s=>s.name).join(', '),depends(pending)+' on them.','Send a test event from the new log source and confirm that it arrives with the right fields.','New log sources count as monitored')
 if(review.length)add('T4','Medium',0,'Visibility','Small','scope',plural(review.length,'log source has','log sources have')+' a changed profile',review.map(s=>s.name).join(', '),'The events may no longer match their parser.','Confirm the new product version and approve the profile again.','Parsing matches the product again')
 if(win?.missing.length)add('T5',win.missing.some(x=>x.weight>3)?'High':'Medium',1,'Visibility','Medium','telemetry',plural(win.missing.length,'key Windows event','key Windows events')+' do'+(win.missing.length===1?'es':'')+' not arrive',win.missing.map(x=>x.id+' '+x.name).join(', '),'Attacks that show only in these events stay invisible.','Switch on the audit policy for the missing Windows events. Then count them again.','Windows attacks leave a trace in the SIEM')
 const lost=m.assets-m.seen
 if(lost)add('A1','High',0,'Visibility','Small','assets',plural(lost,'declared asset sends','declared assets send')+' no events',m.seen+' of '+m.assets+' declared assets are observed.','Activity on these hosts cannot raise an alert.','Compare the silent hosts with the collector receipts. Repair the agent or remove the old entry.','The declared inventory is monitored')
 const extra=c.assets.filter(x=>!x.expected)
 if(extra.length)add('A2','Low',1,'Visibility','Small','assets',plural(extra.length,'host is','hosts are')+' not in the declared inventory',extra.map(x=>x.name).join(', '),'Nobody owns the alerts of an unknown host.','Accept the unknown host or find out why it sends events.','Every host has an owner')
 const idle=a.rules.filter(x=>x.r.enabled&&x.health!=='Reporting'),off=a.rules.filter(x=>!x.r.enabled)
 if(idle.length)add('D1','High',0,'Detection','Small','readiness',plural(idle.length,'enabled rule','enabled rules')+' cannot fire',idle.map(x=>x.r.name).join(', '),'The rules look like coverage, but the data they need is missing.','Restore the log sources of the rules that cannot fire. Retire a rule whose source will not return.','Coverage on paper becomes real coverage',{kind:'Inference'})
 if(off.length)add('D2','Medium',0,'Detection','Small','rules',plural(off.length,'rule is','rules are')+' switched off',off.map(x=>x.r.name).join(', '),'Their techniques raise no alert.','Enable the switched-off rules again or write down why they stay off.','Existing content is used',{window:'Rule set'})
 const gap=a.rules.filter(x=>x.state==='Partial')
 if(gap.length)add('D3','Medium',1,'Detection','Small','engineering',plural(gap.length,'rule misses','rules miss')+' an input',gap.map(x=>x.r.name+': '+gapOf(c,x.r)).join('; '),'The rules run but do not match every case.','Give each rule its missing input: fill the reference set, audit the event or map the field.','The rules match all cases',{kind:'Inference'})
 const open=a.rules.filter(x=>x.state==='Unproven')
 if(open.length)add('D4','Medium',1,'Detection','Medium','engineering',plural(open.length,'rule has','rules have')+' no valid test',open.map(x=>x.r.name).join(', '),'Nobody knows whether these rules work after the last change.','Replay a test event for each unproven rule and record the result.','Every active rule is proven',{window:'Rule set'})
 const blank=capabilities.filter(x=>!x[3].some(id=>a.mapped.has(id))),free=keyTechniques.filter(id=>!a.mapped.has(id))
 if(free.length&&c.rules.length)add('D5','Medium',2,'Detection','Large','mitre',free.length+' of '+keyTechniques.length+' priority techniques have no rule','No rule at all for: '+(blank.map(x=>x[0]).join(', ')||'none of the capabilities')+'.','These attacks can pass without an alert.','Add rules for the uncovered capabilities first, starting with the ones marked High.','Detection covers the main ways to attack the company',{window:'Rule set'})
 const full=e&&e.disk[1]>=80
 if(full)add('E1',e.disk[1]>=88?'High':'Medium',0,'Platform','Small','engine',e.disk[0]+' is '+e.disk[1]+'% full','Console reading of 14 May 2026','A full disk stops searches and event storage.','Free space on '+e?.disk[0]+': remove old files or extend the disk. Then watch the growth for a week.','The console keeps room for busy days',{window:'Console reading'})
 if(e?.held)add('E2',e.held<1000?'Medium':'High',2,'Platform','Medium','engine',e.held.toLocaleString('en-US')+' events were held back above the licence','Counted in the console log. Licence '+licence+' events per second.','Events arrive late or get lost at busy times.','Filter events that no rule needs, or raise the licence to the measured peak.','No events are lost at busy times',{window:'Console reading'})
 if(e?.restarts||e?.behind)add('E3','High',0,'Platform','Medium','engine','The console restarted '+plural(e.restarts,'service','services')+' in 24 h','Replication is '+e.behind+' h behind.','Rules and searches pause during each restart.','Find the cause of the restarts in the service log and open a case with the vendor.','The console runs without interruption',{window:'Console reading'})
 const unknown=a.domains.filter(d=>d.basis==='Needs an interview')
 if(c.rules.length)add('G1','Low',2,'Process','Medium','scorecard',plural(unknown.length,'maturity domain is','maturity domains are')+' not measured',unknown.map(d=>d.name).join(', '),'Decisions about people and process rest on assumptions.','Hold one interview for each unmeasured domain and record the result.','The maturity score covers all seven domains',{window:'—'})
 return list.sort((x,y)=>severities.indexOf(x.severity)-severities.indexOf(y.severity))
}
// Customers have no access to some provider pages; their links go to the nearest page of the portal.
const pageFor=v=>portal?{engineering:'mitre',rules:'mitre',readiness:'mitre',telemetry:'sources',engine:'overview',scorecard:'overview'}[v]||v:v
const openFinding=(c,f)=>link('Open →',pageFor(f.view),c)
const keyFindings=(c,themes)=>{
 const list=findings(c).filter(f=>!themes||themes.includes(f.theme))
 return panel('Key findings',table(['Severity','Finding','Fix','Review'],list.map(f=>[pill(f.severity),esc(f.title),esc(f.fix),openFinding(c,f)])),link('All findings →','library',c))
}
const findingCards=(c,list)=>'<div class="findings">'+list.map(f=>`<article class="${f.severity.toLowerCase()}"><div class="row"><b>${f.id} · ${f.theme}</b><span>${f.kind==='Fact'?'':pill(f.kind)+' '}${pill(f.severity)}</span></div><h3>${esc(f.title)}</h3>${facts([['Evidence',f.evidence],['Impact',f.impact],['Fix',f.fix],['Confidence',f.confidence+(f.window==='—'?'':' · '+f.window)]])}${openFinding(c,f)}</article>`).join('')+'</div>'
const reach=(a,ids)=>{const ok=ids.filter(id=>a.mapped.get(id)?.state==='Covered').length,n=Math.round(100*ok/ids.length);return {ok,n,state:n>=70?'Strong':n>=40?'Partial':n?'Limited':'Not yet covered'}}
function capabilityPanel(c){
 const a=assessment(c)
 return panel('What we can detect',table(['Capability','Status','Proven techniques','If we miss it','Priority'],capabilities.map(([name,impact,vital,ids])=>{
  const {ok,n,state}=reach(a,ids)
  return [btn(name,()=>show(name,'<p>'+impact+'</p>'+table(['Technique','Evidence'],ids.map(id=>[btn(id+' · '+esc(names.get(id)),()=>technique(c,id),'link'),pill(a.mapped.get(id)?.state||'No content')]))),'link'),pill(state),ok+' of '+ids.length+bar(n,100),impact,n>=70?'Maintain':vital||!n?'High':'Medium']
 })),link('ATT&CK matrix →','mitre',c))
}
function maturityPanel(c){
 const a=assessment(c),goal=Math.round(10*mean(a.domains.map(d=>d.goal)))/10
 return panel('Maturity · '+(a.maturity??'—')+' of 4'+(a.maturity===null?'':' · '+stages[Math.floor(a.maturity)]),table(['Domain','Now','Target','Progress','Confidence','Basis'],a.domains.map(d=>[d.name,d.level??pill('Not measured'),d.goal,`<div class="bar goal"><i style="width:${(d.level||0)*25}%"></i><u style="left:${d.goal*25}%"></u></div>`,d.confidence,d.basis])),'<b>Target '+goal+'</b>')
}
function roadmap(c){
 const list=findings(c)
 return panel('Improvement roadmap','<div class="road">'+horizons.map((name,i)=>'<div><h3>'+name+'</h3>'+(list.filter(f=>f.when===i).map(f=>`<div class="step"><strong>${esc(f.fix.split('. ')[0].replace(/\.$/,''))}</strong><small>${esc(f.gain)}</small><small>${f.theme} · Effort ${f.effort.toLowerCase()} · ${f.id}</small></div>`).join('')||empty('Nothing planned'))+'</div>').join('')+'</div>',link('Findings →','library',c))
}
function scorecard(c){
 const a=assessment(c),list=findings(c),rated=capabilities.map(x=>[x[0],reach(a,x[3]).n]).sort((x,y)=>y[1]-x[1])
 const quick=list.filter(f=>f.when===0&&f.effort==='Small').slice(0,3)
 const words=a.overall===null?'Nothing is measured yet. Approve the scope, connect a log source and run a sync.':
  (a.overall>=TARGET?'The target is reached.':TARGET-a.overall+' points below the target of '+TARGET+'.')+' Strongest area: '+rated[0][0].toLowerCase()+'. Weakest area: '+rated.at(-1)[0].toLowerCase()+'.'
 return `<section class="score">${dial(a.overall,'Security score',TARGET)}<div><h2>${a.risk}</h2><p>${words}</p>${list.length?'<p><strong>First step:</strong> '+esc(list[0].fix)+'</p>':''}</div></section>`+
 panel('How the score is built',table(['Part','Weight','Score','Confidence','Basis'],a.parts.map(([part,weight,n,confidence,basis,v])=>[link(part,pageFor(v),c),weight+'%',n===null?pill('Not measured'):n+' / 100'+bar(n,100),n===null?'—':confidence,basis])),'<b>Not measured is not a zero</b>')+
 capabilityPanel(c)+maturityPanel(c)+roadmap(c)+
 (quick.length?panel('Quick wins','<div class="measure"><ul>'+quick.map(f=>'<li><strong>'+esc(f.fix)+'</strong> '+esc(f.gain)+'.</li>').join('')+'</ul></div>'):'')
}
const scorecardPage=c=>heading('Scorecard',esc(c.name)+' · The view for the management of the customer',btn('Assessment as JSON',()=>download('assessment',{simulation:true,...assessmentReport(c)}),'','export')+btn('Written reports',()=>go('library',c),'primary','library'))+scorecard(c)
// ISO/IEC 27001:2022 Annex A controls that monitoring data can support. Control numbers and titles are public references.
function controls(c){
 const a=assessment(c),m=stats([c]),win=windowsCoverage(c),of=name=>reach(a,capabilities.find(x=>x[0]===name)[3]).n
 const owned=c.tickets.filter(t=>t.delay!==null).length,ratio=(x,y)=>y?Math.round(100*x/y):null,seen=ratio(m.seen,m.assets)
 const both=(...list)=>{const n=mean(list);return n===null?null:Math.round(n)}
 return [['A.5.7','Threat intelligence',null,'—','The exercise has no threat feed.','Connect a threat feed.'],
  ['A.5.24','Information security incident management planning and preparation',ratio(owned,c.tickets.length),'Low',owned+' of '+c.tickets.length+' incidents have an owner.','Name an owner for each incident.'],
  ['A.5.25','Assessment and decision on information security events',ratio(m.met,m.due),'Low',m.met+' of '+m.due+' first responses were on time.','Review the late responses.'],
  ['A.8.6','Capacity management',a.engine,'Medium',a.engine===null?'No engine reading for this SIEM.':'Engine health '+a.engine+' of 100.','Watch disk space and event rate.'],
  ['A.8.7','Protection against malware',c.rules.length?both(of('Malicious programs'),of('Ransomware and destruction')):null,'Medium','Proven rules against malicious programs and ransomware.','Add rules for the open techniques.'],
  ['A.8.15','Logging',both(a.telemetry,win?.score??null),'High',m.reporting+' of '+m.sources+' feeds report'+(win?'. '+win.present.length+' of '+win.rows.length+' Windows events arrive.':'.'),'Restore silent feeds and audit the missing events.'],
  ['A.8.16','Monitoring activities',both(seen,a.assurance),'Medium',m.seen+' of '+m.assets+' assets observed. '+a.covered+' of '+c.rules.length+' rules proven.','Test the unproven rules.'],
  ['A.8.17','Clock synchronization',null,'—','Event data does not show it.','Check the time source on the devices.']
 ].map(([id,title,n,confidence,evidence,next])=>({id,title,n,confidence:n===null?'—':confidence,evidence,next,state:n===null?'Not assessed':n>=70?'Covered':n>=40?'Partial':'Gap'}))
}
function compliancePage(c){
 const list=controls(c),count=k=>list.filter(x=>x.state===k).length
 return heading('Compliance coverage',esc(c.name)+' · ISO/IEC 27001:2022 Annex A · Controls that monitoring data can support',btn('Export CSV',()=>sheet('compliance',[['Control','Title','Status','Score','Evidence','Next step'],...list.map(x=>[x.id,x.title,x.state,x.n??'',x.evidence,x.next])]),'','export'))+
 '<p class="notice"><strong>An inference, not a certification.</strong> The status is calculated from the monitoring data of this exercise. An audit needs the full control text and its own evidence.</p>'+
 cards(['Covered','Partial','Gap','Not assessed'].map((k,i)=>['compliance',k,count(k),['70 points or more','40 to 69 points','Below 40 points','No usable evidence'][i],()=>{filter.level=filter.level===k?'':k;render()}]))+
 panel('Control coverage'+(filter.level?' · '+filter.level:''),table(['Control','Status','Score','Confidence','Evidence used','Next step'],list.filter(x=>!filter.level||x.state===filter.level).map(x=>[x.id+'<small>'+x.title+'</small>',pill(x.state),x.n===null?'—':x.n+' / 100'+bar(x.n,100),x.confidence,esc(x.evidence),x.next])))+
 panel('Further frameworks',table(['Framework','Status','Reason'],[['NCA Essential Cybersecurity Controls',pill('Planned'),'Waits for the licensed control catalog'],['CBUAE cyber security requirements',pill('Planned'),'Waits for the licensed control catalog']]))
}

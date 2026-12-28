'use strict'
// Invented console readings of the two QRadar customers. The other platforms have no engine reading.
const licence=100
const consoles={
 1:{services:11,running:11,restarts:0,cpu:41,memory:66,disk:['/store',82],held:310,peaks:[71,47],behind:0},
 4:{services:11,running:10,restarts:2,cpu:72,memory:84,disk:['/opt',89],held:1240,peaks:[96,68],behind:6}
}
function engineHealth(c){
 const r=consoles[c.id]
 if(!r||c.destination!=='IBM QRadar')return null
 const up=r.running+c.collectors.filter(x=>x.up).length,all=r.services+c.collectors.length
 const room=used=>Math.round(Math.min(100,(100-used)*2.5)) // full marks up to 60% used
 const parts=[['Services',18,Math.round(100*up/all),up+' of '+all+' services run'],
  ['Stability',22,Math.max(0,100-20*r.restarts),r.restarts?r.restarts+' unplanned restarts in 24 h':'No unplanned restart in 24 h'],
  ['Processor',10,room(r.cpu),r.cpu+'% used'],['Memory',10,room(r.memory),r.memory+'% used'],
  ['Storage',13,room(r.disk[1]),r.disk[0]+' is '+r.disk[1]+'% full'],
  ['Event pipeline',17,r.held?r.held<1000?70:50:100,r.held.toLocaleString('en-US')+' events held back above the licence'],
  ['Database',10,r.behind?60:100,r.behind?'Replication is '+r.behind+' h behind':'Replication is up to date']]
 return {...r,parts,score:Math.round(parts.reduce((n,p)=>n+p[1]*p[2],0)/100)}
}
const strength=n=>n>=80?'Strong':n>=60?'Moderate':n>=40?'Weak':'Critical'
function engineBody(c){
 const e=engineHealth(c),a=assessment(c),w=!A.archived(c)
 const nodes=c.collectors.map((x,i)=>{
  const feeds=c.sources.filter(s=>s.relay===i),inputs=feeds.filter(s=>A.health(c,s)==='Reporting')
  return {x,feeds,inputs,online:x.up&&w,eps:A.volume(c,24,inputs)/86400,blind:a.rules.filter(y=>feeds.includes(y.s)&&y.state==='Blind').length}
 })
 const details=n=>show(n.x.id+' · Diagnostics',facts([['Role','Event collector'],['Delivery',n.inputs.length+' of '+n.feeds.length+' feeds'],['Queue',n.online?'Processing':'Stopped'],['Rules without input',n.blind]])+table(['Feed','Status'],n.feeds.map(s=>[btn(esc(s.name),()=>sourceDetail(c,s),'link'),pill(A.health(c,s))])))
 const reading=e?`<section class="score">${dial(e.score,'Engine health')}<div><h2>${strength(e.score)} · ${e.score} of 100</h2><p>Seven checks of the QRadar console itself. A SIEM that struggles loses events without an alarm.</p></div></section>`+
  panel('Seven checks',table(['Check','Weight','Reading','Score'],e.parts.map(([k,weight,n,text])=>[k,weight+'%',esc(text),n+' / 100'+bar(n,100)])))+
  panel('Events held back above the licence',facts([['Licence',licence+' events per second'],['Average rate',(A.volume(c,24)/86400).toFixed(1)+' events per second'],['Highest minute',c.collectors.map((x,i)=>x.id+' '+e.peaks[i]).join(' · ')],['Sum of the peaks',e.peaks[0]+e.peaks[1]+' events per second. This is an upper bound: the two peaks may fall in different minutes.'],['Held back',e.held.toLocaleString('en-US')+' events in 24 h. This number was counted.']]))
 :`<section class="notice"><div><strong>Engine health · not measured</strong><p>The check reads the IBM QRadar console. ${esc(c.name)} uses ${esc(A.destinations(c).join(' and '))}, so this part leaves the overall score. It counts neither as good nor as bad.</p></div>${portal?'':btn('Open a QRadar customer',()=>go('engine',data.clients[0]))}</section>`
 return reading+panel('Collectors',table(['Component','State','Feeds reporting','Events per second','Rules without input','Actions'],nodes.map(n=>[btn(n.x.id,()=>details(n),'link'),pill(n.online?'Online':w?'Offline':'Paused'),n.inputs.length+' / '+n.feeds.length+bar(n.inputs.length,n.feeds.length),n.eps.toFixed(2),n.blind,
  w?btn(n.x.up?'Simulate outage':'Restore',()=>{n.x.up=!n.x.up;change(c,n.x.id+(n.x.up?' restored':' offline'))}):'—'])))+keyFindings(c,['Platform','Visibility'])
}
// ID, event, weight, share of the Windows feed. A share of 0 marks an event that is rare in normal operation.
const windowsEvents=[[1102,'Audit log cleared',4,0],[4104,'PowerShell script',4,.03],[4624,'Logon',3,.24],[4625,'Failed logon',3,.02],[4648,'Logon with other credentials',1,.01],
 [4657,'Registry change',1,.02],[4663,'Object access',3,.08],[4672,'Special privileges',2,.06],[4688,'Process start',3,.16],[4689,'Process end',1,.12],[4720,'User created',3,0],
 [4722,'User enabled',1,0],[4725,'User disabled',2,0],[4726,'User deleted',3,0],[4732,'Added to group',2,0],[4733,'Removed from group',2,0],[4740,'Account locked',2,0],
 [4768,'Kerberos ticket request',4,.05],[4769,'Kerberos service ticket',5,.09],[4771,'Kerberos sign-in failed',4,.01],[4776,'NTLM sign-in',2,.03]]
const windowsName=id=>windowsEvents.find(e=>e[0]===id)[1]
const notAudited={1:[4104,4648,4776],2:[4689],3:[4648,4740,4776],4:[4104],5:[4648,4689],6:[4104,4732,4740]}
function windowsCoverage(c){
 const s=c.sources.find(s=>profile(c,s).Product==='Windows Server')
 if(!s?.seeded)return null
 const lost=[...gaps(c),...notAudited[c.id]||[]],volume=A.volume(c,24,[s])
 const rows=windowsEvents.map(([id,name,weight,share])=>{
  const count=lost.includes(id)?0:share?Math.round(volume*share*(.8+(id+c.id*7)%9/20)):1+(id+c.id)%6
  return {id,name,weight,rare:!share,count,state:!count?'Missing':share&&count<50?'Trickle':'Arrives',rules:c.rules.filter(r=>needOf(r)[0].includes(id))}
 })
 const sum=list=>list.reduce((n,x)=>n+x.weight,0),present=rows.filter(x=>x.count)
 return {s,rows,present,missing:rows.filter(x=>!x.count),score:Math.round(100*sum(present)/sum(rows))}
}
// Invented Windows machines with gaps. The product counts the events of each machine and reads the text of its process start events.
const machineGaps=[['APP','no process start (4688) events','Switch on “Audit Process Creation” on this machine.'],
 ['HR','no logon (4624), special privileges (4672), process start (4688) events','Collect the Security log. Only other logs of this machine arrive.'],
 ['FILE','command line always empty on process start (4688)','Switch on “Include command line in process creation events”.'],
 ['WEB','command line is in the text of process start (4688), but the SIEM reads it in only 4%','Correct the field mapping for the command line.']]
const windowsMachines=c=>({checked:Math.round(c.assets.length*.6),rows:windowsState(c,4688)==='Arrives'?machineGaps.filter((_,k)=>(k+c.id)%3).map(([role,gap,fix])=>['WIN-'+role+'-0'+(1+c.id),gap,fix]):[]})
const windowsState=(c,id)=>windowsCoverage(c)?.rows.find(x=>x.id===id).state||'Not measured'
function telemetryChecks(c){
 const a=assessment(c),win=windowsCoverage(c),linux=c.sources.find(s=>profile(c,s).Platform==='Linux')
 const state=id=>win?.rows.find(x=>x.id===id).state||'Not measured',ask='Verification required'
 const collector=c.destination==='IBM QRadar'?'WinCollect alone (port 514) or managed by the console (port 8413)':'One managed agent policy for all Windows hosts'
 const quiet=win&&A.health(c,win.s)!=='Reporting',machines=windowsMachines(c)
 return (quiet?`<p class="notice"><strong>${esc(win.s.name)} · ${A.health(c,win.s)}.</strong> Last event: ${lastEvent(win.s)}. The table counts what arrived in the last 24 hours.</p>`:'')+
  (win?panel('Windows event IDs · '+win.present.length+' of '+win.rows.length+' arrive',table(['ID','Event','Weight','Events in 24 h','State','Rules that need it'],win.rows.map(x=>[x.id,x.name,x.weight,x.count.toLocaleString('en-US'),pill(x.state)+(x.rare?'<small>Rare in normal operation</small>':''),x.rules.map(r=>btn(esc(r.name),()=>ruleDetail(c,r),'link')).join('')||'—'])),'<b>Weighted '+win.score+'%</b>')
  :`<section class="notice"><strong>Windows event IDs · not measured</strong><p>No Windows feed has sent events yet.</p></section>`)+
 (machines.rows.length?panel('Windows log sources with missing events · '+machines.rows.length+' of '+machines.checked,table(['Log source','What is missing','What to do'],machines.rows)):'')+
 panel('Windows collection checks',table(['Check','Expected','Result','Basis'],[
  ['Agent mode and port',collector,ask,'Set on the agent. The events do not show it.'],
  ['Log source type','Microsoft Windows Security Event Log',win?'Found':'Missing','Log source inventory'],
  ['Security channel','Logon and process events: 4624, 4625, 4688',[4624,4625,4688].every(id=>state(id)==='Arrives')?'Arrives':'Missing','Event count in 24 h'],
  ['PowerShell channel','Script events: 4104',state(4104),'Event count in 24 h'],
  ['Agent version','A release the vendor supports',ask,'Check on the host.']].map(([k,v,r,b])=>[k,v,pill(r),b])))+
 panel('Linux audit pipeline',table(['Stage','Expected','Result','Basis'],[
  ['Audit service','auditd runs with the agreed rules',ask,'Check on the host.'],
  ['Syslog plugin','Audit events go to facility local6',ask,'Check on the host.'],
  ['Forwarding','local6 and authpriv reach the collector',linux?A.health(c,linux):'Missing','State of the feed'],
  ['Parser','A parser for this product, not a generic one',linux&&A.health(c,linux)==='Reporting'?'Found':ask,'Log source inventory']].map(([k,v,r,b])=>[k,v,pill(r),b])))+
 panel('DSM and parser coverage',table(['Technology','Format','Feed','Verification'],c.sources.map(s=>[esc(A.title(profile(c,s))),esc(profile(c,s).Format),btn(esc(s.name),()=>troubleshoot(c,s),'link'),pill(a.rules.some(x=>x.s===s&&x.state==='Covered')?'Tested':'Review')])))+keyFindings(c,['Visibility'])
}

'use strict'
const assetTabs=['Overview','Machines','Users','Applications','Network','DC Arch','Lost signals','Coverage','Comparison','Monitoring']
function switcher(items,key='section',initial=items[0]){
 return '<div class="tools strip">'+items.map(name=>btn(name,()=>{filter={...filter,[key]:name,state:'All statuses',page:1,q:'',sort:'Default',column:undefined};render()},(filter[key]||initial)===name?'primary':'')).join('')+'</div>'
}
function sheet(name,rows){
 const csv=rows.map(row=>row.map(value=>{
   let s=String(value??'')
   if(/^\s*[+=@-]/.test(s))s="'"+s
   return '"'+s.replaceAll('"','""')+'"'
 }).join(',')).join('\r\n')
 const anchor=document.createElement('a')
 anchor.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
 anchor.download='atlas-'+name+'.csv';anchor.click()
 setTimeout(()=>URL.revokeObjectURL(anchor.href),5000)
}
// All hosts of the customer, also the ones that have left the inventory since.
function rowData(c){
 const list=[...c.assets,...c.former]
 return list.map((a,i)=>{
   const s=c.sources.find(s=>s.id===a.source),gone=c.former.includes(a),live=!gone&&A.seen(c,a)
   const role=i%8===0?'Domain controller':i%3===0?'Server':'Workstation'
   const os=role==='Domain controller'?'Windows Server':i%3===0?'Linux':'Windows'
   const edr=!gone&&i%5!==0&&c.connectors?.Falcon!==false
   const age=live?0:Math.max(1,Math.round((data.now-((gone?a:s).last??data.now))/60))
   const user=['Account','Machine','Service','Email alias'][i%4]+' '+(i+1)
   return {a,s,gone,live,role,os,edr,age,user,part:3+i%5,last:gone?A.when(a.last):lastEvent(s),dc:list[i-i%8].name,
     app:['Identity console','Document service','Inventory agent','Update manager'][i%4],
     zone:['Internal','External','Asset'][i%3],ip:'192.0.2.'+(i%254+1),
     status:gone?'Left the inventory':live?edr?'Both':s.destination+' only':edr?'Falcon only':'Neither',
     check:gone?'Left the inventory':!a.expected?'Extra':!live?'Missing':'Matched'}
 })
}
function machine(c,x){
 const {a,s,gone,live,role,os,edr,user,dc,app,zone,ip}=x
 show(esc(a.name),pill(gone?'No longer seen':live?'Reporting':'Silent')+' '+pill(x.check)+facts([['Asset model',s.destination+' · '+role],['Operating system',os],['Assigned IP',ip+' · '+zone],['Falcon EDR',edr?'Observed':'No observation'],['Application',app],['Domain controller',dc],['Identity',user],['Last event',x.last],['Log source',s.name]])+
 '<div class="tools">'+btn('Inspect log source',()=>sourceDetail(c,s))+btn('Telemetry findings',()=>troubleshoot(c,s))+'</div>')
}
function troubleshoot(c,s){
 const r=profile(c,s),state=A.health(c,s)
 const summary=state==='Reporting'?'Check parsed fields and confirm event completeness.':state==='Stale'?'Check relay status and compare the last receipt with the upstream sender.':state==='Review'?'Review and reapprove the changed scope.':'Confirm configuration and verify a first event.'
 show('Telemetry · '+esc(s.name),pill(state)+'<h3>Findings and fixes</h3><p>'+summary+'</p>'+facts([['Product',A.title(r)],['Path',r.Method+' / '+r.Protocol+' / '+r.Format],['Last receipt',lastEvent(s)],['Dependent rules',c.rules.filter(x=>x.source===s.id).length]])+
 '<h3>General troubleshooting</h3><p>Compare the collection interval, parser and timestamps before closing the finding. Verify that dependent rules receive their required fields.</p>'+btn('Inspect feed',()=>sourceDetail(c,s)))
}
function inventoryPage(c,logs=false){
 const list=logs?['Sources','Machines','Telemetry health']:assetTabs,tab=filter.section||list[0]
 const interval=filter.interval||'24h',hours={'24h':24,'72h':72,'7d':168,'30d':720}[interval]
 const all=rowData(c),rows=all.filter(x=>x.live||x.age<=hours),period={'24h':'24 hours','72h':'72 hours','7d':'7 days','30d':'30 days'}[interval]
 // The events of a log source, shared out over its hosts in the window.
 const events=new Map(c.sources.map(s=>[s,A.volume(c,hours,[s])])),shares=new Map(c.sources.map(s=>[s,rows.filter(x=>x.s===s).reduce((n,x)=>n+x.part,0)]))
 const eventsOf=x=>Math.round(events.get(x.s)*x.part/shares.get(x.s))
 const tools=switcher(list)+'<div class="row">'+switcher(['24h','72h','7d','30d'],'interval')+(A.archived(c)?'':btn('Refresh from SIEM',()=>syncNow([c]),'','sync'))+'</div>'
 const gone=rows.filter(x=>x.gone).length
 const note='<small>Hosts and events of the last '+period+(gone?', with '+gone+' hosts that have left the inventory since':'')+'. The state of a log source is always the current one.</small>'
 if(logs&&tab==='Sources')return tools+sourcePage(c)+panel('Collection in the last '+period,table(['Vendor','Category','Feed','Events','Hosts','Verification'],c.sources.map(s=>[esc(profile(c,s).Vendor),esc(profile(c,s).Module),esc(s.name),events.get(s).toLocaleString('en-US'),rows.filter(x=>x.s===s).length,btn('Findings',()=>troubleshoot(c,s),'link')])),'<b>'+[...events.values()].reduce((a,b)=>a+b,0).toLocaleString('en-US')+' events</b>')
 const lead=heading(logs?'Log source analysis':'Asset inventory',esc(c.name)+' · '+A.destinations(c).join(' + ')+' · '+rows.length+' hosts in the last '+period)+tools+note
 const open=x=>btn(esc(x.a.name),()=>machine(c,x),'link')
 const feed=x=>btn(esc(x.s.name),()=>sourceDetail(c,x.s),'link')
 const group=(label,condition)=>[label,rows.filter(condition).length]
 if(tab==='Overview'){
   return lead+cards([['assets','Hosts',rows.length,'Open inventory',()=>jump('Machines')],['cases','Falcon',rows.filter(x=>x.edr).length,'EDR observations',()=>jump('Comparison')],['service','Lost signals',rows.filter(x=>!x.live).length,'Investigate silence',()=>jump('Lost signals')],['scope','Unmatched',rows.filter(x=>['Extra','Missing'].includes(x.check)).length,'Compare scope',()=>jump('Coverage')]])+
   panel('Inventory by source',table(['Evidence','Hosts'],[...A.destinations(c).map(k=>group(k,x=>x.live&&x.s.destination===k)),group('Falcon',x=>x.edr),group('Both',x=>x.edr&&x.live),group('Neither',x=>!x.edr&&!x.live&&!x.gone),group('Left the inventory',x=>x.gone)]))+
   panel('Inventory by operating system',table(['Platform','Hosts'],['Windows Server','Linux','Windows'].map(os=>group(os,x=>x.os===os))))
 }
 function jump(section){filter={interval,section};render()}
 let heads,items=[]
 const add=(state,cells)=>items.push({state,cells,text:cells.map(plain).join(' ')+' '+state})
 function plain(v){const t=document.createElement('template');t.innerHTML=String(v);return t.content.textContent}
 let prefix=''
 if(tab==='Applications')prefix=panel('Installed monitoring applications',table(['Application','Status','Evidence'],c.sources.map(s=>[btn(esc(s.name),()=>sourceDetail(c,s),'link'),pill(A.health(c,s)),esc(profile(c,s).Module)])))
 for(const x of rows){
   const {s,a,gone,live,role,os,age,user,app,ip,zone,dc,status,check,last}=x
   if(tab==='Machines'){
     heads=['Machine','Class','OS','Importance','Source match','Events','Feed','Last event']
     add(status,[open(x),role,os,role==='Domain controller'?'Critical':role==='Server'?'High':'Standard',status,eventsOf(x).toLocaleString('en-US'),feed(x),last])
   }else if(tab==='Users'){
     heads=['Identity','Device','Source','Last feed event'];add(user.split(' ')[0],[btn(user,()=>machine(c,x),'link'),open(x),feed(x),last])
   }else if(tab==='Applications'){
     heads=['Network application','Device','Scope','Evidence'];add(app,[btn(app,()=>machine(c,x),'link'),open(x),zone,feed(x)])
   }else if(tab==='Network'){
     heads=['Address','Network scope','Device','Application','Protocol','Direction','Port'];add(zone,[ip,zone,open(x),app,'TCP',zone==='External'?'Outbound':'Internal',443])
   }else if(tab==='DC Arch'){
     heads=['Controller','Linked machine','Role','Identity'];add(role,[btn(esc(dc),()=>machine(c,all.find(y=>y.a.name===dc)),'link'),open(x),role,user])
   }else if(tab==='Lost signals'){
     heads=['Machine','Role','Interruption','Source','State'];if(!live)add(role,[open(x),role,!gone&&s.last===null?'Never observed':age+' h',feed(x),pill(gone?check:A.health(c,s))])
   }else if(tab==='Coverage'){
     heads=['Asset','Expected','Observed','Difference'];add(check,[open(x),a.expected?'Yes':'No',live?'Yes':'No',pill(check)])
   }else if(tab==='Comparison'){
     heads=['Machine','SIEM','Falcon','Source match'];add(status,[open(x),live?s.destination:'No',x.edr?'Yes':'No',status])
   }else if(tab==='Monitoring'){
     heads=['Machine','Monitoring','Rule inputs','Feed','EDR','Last checked'];const k=gone?check:live?'Monitored':'Unmonitored';add(k,[open(x),k,c.rules.filter(r=>r.source===s.id&&r.enabled).length,feed(x),x.edr?'Yes':'No',A.stamp(data.now)])
   }else{
     const rules=c.rules.filter(r=>r.source===s.id)
     const k=gone?check:!live?'Broken':!rules.length?'Unprofiled':rules.some(r=>evaluateRule(c,r).state!=='Covered')?'Degraded':'Healthy'
     heads=['Machine','Source','Telemetry','Core rules','Evidence']
     if(filter.issues!=='Issues only'||k!=='Healthy')add(k,[open(x),feed(x),pill(k),rules.length,btn('Findings',()=>troubleshoot(c,s),'link')])
   }
 }
 return lead+prefix+(tab==='Telemetry health'?switcher(['All hosts','Issues only'],'issues'):'')+grid(tab,heads||['No devices'],items,btn('Export CSV',()=>sheet('inventory',[heads||['No devices'],...items.filter(r=>(!filter.state||filter.state==='All statuses'||filter.state===r.state)&&r.text.toLowerCase().includes((filter.q||'').toLowerCase())).map(r=>r.cells.map(plain))]),'','export'))
}
function connectivity(c){
 const integrations=view==='integrations'
 const state=c.connectors??={}
 const list=['IBM QRadar','Elastic','Falcon',...planned]
 const enabled=k=>state[k]??(k==='Falcon')
 const edit=k=>show(esc(k)+' profile',impactSummary(c,k)+'<p>Fictional configuration. No external authentication or network traffic. Historical records are retained.</p>'+select('mode',k==='IBM QRadar'?['Token profile','Service account profile']:['Managed profile'],state[k+'Mode'],'Simulated access method')+select('status',['Enabled','Removed'],enabled(k)?'Enabled':'Removed','Connection'),'Save integration',v=>{
   state[k]=v.status==='Enabled';state[k+'Mode']=v.mode;change(c,k+' · '+v.status)
 })
 const age=k=>k==='Falcon'?c.sync&&enabled(k)?A.when(c.sync.at):'—':c.data[k]===undefined?'—':A.when(c.data[k])
 const check=k=>show(esc(k)+' connection check',facts([['Profile',enabled(k)?'Configured':'Missing'],['Transport','Simulated only'],['Data from',age(k)],['Result',enabled(k)?'Ready for a sync':'Restore the profile first']]))
 const w=!A.archived(c)
 const optional=['VPN tunnel','Access gateway session'].map(k=>[k,state[k]?'Simulated online':'Disconnected',w?btn(state[k]?'Disconnect':'Simulate connection',()=>{state[k]=!state[k];change(c,k+' simulation updated')}):'Paused'])
 return heading(integrations?'Integrations':'System status',esc(c.name)+' · Local simulation only',w?btn('Sync now',()=>syncNow([c]),'primary','sync'):'')+
 panel('Data connections',table(['Integration','Profile','State','Data from','Connection','Settings'],list.map(k=>[(k==='Falcon'?'CrowdStrike Falcon':k)+(planned.includes(k)?plan:''),state[k+'Mode']||'Demo profile',pill(enabled(k)?'Enabled':'Disabled'),age(k),btn('Test',()=>check(k)),w?btn('Configure',()=>edit(k)):'—'])),link(integrations?'System status':'Integrations',integrations?'status':'integrations'))+
 (integrations?panel('Optional access',table(['Service','Current state','Action'],optional),'<b>Off by default</b>')+
 '<p class="notice"><strong>Planned connectors.</strong> Microsoft Sentinel and Splunk ES are on the roadmap of SOC Atlas. The exercise shows them with invented data.</p>':syncStatus(c)+keyFindings(c))
}

'use strict'
// Simulated sync: the same steps as a real one, on invented data and without any connection.
const sections={
 'IBM QRadar':['Assets','Offenses','Machines','Applications','Network','Log sources','Telemetry health','Users','Lost signals','Detection rules','Reference sets'],
 'Elastic':['Machines','Operating systems','Applications','Network','Log sources','Telemetry health','Users','Lost signals','Kibana rules'],
 'Microsoft Sentinel':['Machines','Log sources','Telemetry health','Users','Analytics rules'],
 'Splunk ES':['Machines','Log sources','Telemetry health','Users','Correlation searches']
}
const planned=['Microsoft Sentinel','Splunk ES']
const plan='<em class="plan">Planned</em>'
let job=null
const usedPlatforms=c=>A.platforms.filter(k=>c.connectors[k]||c.sources.some(s=>s.destination===k))
const downPlatforms=c=>usedPlatforms(c).filter(k=>!c.connectors[k])
const nextSync=()=>(Math.floor(data.now/60)+1)*60
const assessmentId=c=>'C'+String(c.id).padStart(2,'0')+'-20260514-'+c.build
// Complete new data or the last good data: a platform that does not answer keeps what it had.
function finishSync(c,at,kind){
 const used=usedPlatforms(c),down=downPlatforms(c),state=!used.length||down.length===used.length?'Failed':down.length?'Incomplete':'OK'
 for(const k of used)if(!down.includes(k))c.data[k]=at
 c.sync={state,at,kind,error:!used.length?'No SIEM is connected':down.join(' and ')+' did not answer'}
 if(state!=='Failed'){c.build++;c.built=at}
 A.record(c,at,kind+' sync · '+state)
}
// Moves the clock of the exercise. Every full hour starts the scheduled sync of all customers.
function advance(minutes){
 const hour=nextSync()
 for(const c of active())for(const s of c.sources)if(A.health(c,s)==='Reporting')s.last+=minutes // a working feed keeps sending
 data.now+=minutes
 if(data.now>=hour)active().forEach(c=>finishSync(c,Math.floor(data.now/60)*60,'Scheduled'))
}
function syncNow(list){
 if(job||!list.length)return
 const steps=list.flatMap(c=>[...usedPlatforms(c).flatMap(k=>sections[k].map(name=>({c,k,name}))),...(c.connectors.Falcon===false?[]:[{c,k:'Falcon',name:'CrowdStrike hosts'}]),{c,k:'',name:'Assessment'}])
 job={list,steps,done:0}
 drawSync()
 job.timer=setInterval(()=>{
  if(++job.done<steps.length)return drawSync()
  clearInterval(job.timer)
  list.forEach(c=>finishSync(c,data.now,'Manual'))
  const bad=list.filter(c=>c.sync.state!=='OK')
  drawSync(bad)
  job=null
  const {id,selectionStart}=document.activeElement||{}
  render()
  const field=id&&$('#'+id)
  if(field){field.focus();if(selectionStart!=null)field.setSelectionRange(selectionStart,selectionStart)}
 },Math.max(40,3200/steps.length))
}
// The box lies outside the page, so that the progress stays while the visitor moves on.
function drawSync(bad){
 const {list,steps,done}=job,box=$('#sync'),step=steps[done],who=list.length>1?list.length+' customers':list[0].name
 const title=!bad?'Syncing '+who:!bad.length?'Synced '+who:bad.every(c=>c.sync.state==='Failed')?'Sync failed: '+who:'Partly synced: '+who
 const text=!bad?(list.length>1?step.c.name+' · ':'')+(step.k&&step.k!=='Falcon'?platformInfo[step.k][0]+' · ':'')+step.name:bad.map(c=>c.name+': '+c.sync.error+'. The last good data stays.').join(' ')||'All sections are up to date. The assessment was built again.'
 if(!box.firstChild)box.innerHTML='<div class="row"><strong role="status"></strong><button type="button" class="link" aria-label="Close sync progress">Close</button></div><p></p><div class="bar"><i></i></div><small></small>'
 const set=(q,value)=>{const n=box.querySelector(q);if(n.textContent!==value)n.textContent=value}
 set('strong',title);set('p',text);set('small',Math.min(done,steps.length)+' of '+steps.length+' steps')
 box.querySelector('i').style.width=pct(done,steps.length)
 box.className=!bad?'on':bad.length?'on bad':'on good'
 if(!done)box.querySelector('button').onclick=()=>{box.className=''}
}
// Where the numbers of a page come from: window, source and confidence.
const basisOf={scorecard:['24 h','Six score parts','Medium'],inventory:[null,'Events and CrowdStrike hosts','High'],sources:[null,'Log source inventory','High'],telemetry:['24 h','Event counts','High'],
 framework:['Rule set','Rules and test results','Medium'],engineering:['Rule set','Rules and test results','Medium'],rules:['24 h','Rules and feed state','High'],noise:['24 h','Event counts','High'],readiness:['24 h','Rules compared with the data','Medium'],
 mitre:['24 h','Rules mapped to techniques','Medium'],engine:['Console reading','QRadar console','High'],ops:['Rule set','Rule logic','Medium'],compliance:['24 h','Scores of this assessment','Medium'],library:['24 h','All parts of this assessment','Medium'],assets:['24 h','Declared inventory and events','High']}
function provenance(c){
 const [span,source,confidence]=basisOf[view]||[],known=Object.values(c.data)
 const items=[...(portal?[]:[['Assessment',c.sync?assessmentId(c):'None yet']]),['Built',c.sync?A.when(c.built):'Not yet'],['Data from',known.length?A.when(Math.min(...known)):'No sync yet'],
  ...(source&&!portal?[['Window',span||(filter.interval||'24h').replace(/(\d)([hd])/,'$1 $2')],['Source',source],['Confidence',view==='engine'&&!engineHealth(c)?'Not measured':confidence]]:[])]
 const warning=!c.sync?'No sync is recorded yet. Press Sync to build the first assessment.':c.sync.state==='OK'?'':'Last sync '+c.sync.state.toLowerCase()+' at '+A.when(c.sync.at)+': '+c.sync.error+'. The last good data stays on the page.'
 return '<div class="origin">'+items.map(([k,v])=>`<span><small>${k}</small>${esc(v)}</span>`).join('')+(warning?'<p>'+esc(warning)+'</p>':'')+'</div>'
}
function syncStatus(c){
 return panel('Last sync of every customer',table(['Customer','Result','Started by','Finished','Data from','Details'],active().map(x=>[link(esc(x.name),'status',x),pill(x.sync?.state||'None recorded'),x.sync?.kind||'—',x.sync?A.when(x.sync.at):'—',Object.keys(x.data).length?A.when(Math.min(...Object.values(x.data))):'—',x.sync&&x.sync.state!=='OK'?esc(x.sync.error):'—'])),btn('Sync all customers',()=>syncNow(active()),'','sync'))+
 panel('Schedule','<div class="measure">Every customer is synced on the hour. The next run starts at '+A.when(nextSync())+'. A run that fails keeps the last good data.</div>',btn('Advance to the next run',()=>{advance(nextSync()-data.now);render();toast('Scheduled sync finished')},'','time'))
}

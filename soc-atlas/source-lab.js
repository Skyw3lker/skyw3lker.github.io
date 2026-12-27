'use strict'
function queueSource(c,r){
  const valid=c.scope.filter(x=>A.ready(x)&&!c.sources.some(s=>s.scope===x.id&&s.revision===x.revision))
  if(!valid.length)return show('Prepare integration','<p>Approve a new or revised technology first. Each demo profile maps to one feed.</p>'+link('Review scope','scope',c))
  const available=A.platforms.filter(k=>c.connectors[k])
  if(!available.length)return show('No active SIEM',link('Edit integrations','integrations',c))
  const labels=valid.map(x=>'#'+x.id+' '+A.title(x))
  const relays=c.collectors.map(x=>x.id)
  show('Prepare integration',select('profile',labels,labels[valid.indexOf(r)],'Approved technology')+input('name',r?.Product,'Feed name',true)+select('relay',relays,null,'Collector')+select('destination',available,c.sources.find(s=>s.scope===r?.id)?.destination||c.destination,'SIEM destination')+'<p>Revised profiles replace the prior configuration. Verify the first event to start monitoring.</p>','Queue feed',v=>{
    const x=valid[labels.indexOf(v.profile)]
    if(c.sources.some(s=>s.scope!==x.id&&s.name.toLowerCase()===v.name.toLowerCase()))return 'Choose a unique feed name.'
    if(A.candidate(c,x.id,v.name,relays.indexOf(v.relay),data.now,v.destination))change(c,null,'sources')
  })
}
const profile=(c,s)=>s.profile||c.scope.find(x=>x.id===s.scope)
const lastEvent=s=>s.last===null?'No events':A.stamp(s.last)+' UTC'
function sourcePage(c){
  const w=!portal&&!A.archived(c)
  return heading(portal?'Connections':'Log sources',esc(c.name)+' · '+A.destinations(c).join(' + ')+' · Select a feed to inspect its collection path.',w?btn('Add integration',()=>queueSource(c),'primary','add'):'')+
    cards(['Reporting','Stale','Pending','Review'].map((k,i)=>['sources',k,c.sources.filter(s=>A.health(c,s)===k).length,['Verified feeds','Check collection','Awaiting first event','Scope changed'][i],()=>{filter={state:k};render()}]))+
    grid('Integration inventory',['Feed / collector','Product / release','Collection','Destination','Last event','Health'],c.sources.map(s=>{
      const r=profile(c,s),state=A.health(c,s)
      return {state,text:[s.name,state,...Object.values(r),s.destination,c.collectors[s.relay].id].join(' '),cells:[
        btn(esc(s.name),()=>sourceDetail(c,s),'link')+'<small>'+c.collectors[s.relay].id+'</small>',
        esc(r.Vendor+' '+r.Product)+'<small>'+esc(r.Platform+' · '+r.Version)+'</small>',
        esc(r.Method)+'<small>'+esc(r.Protocol+' · '+r.Format)+'</small>',s.destination,lastEvent(s),pill(state)]}
    }),btn('Clear filters',()=>{filter={};render()}))
}
function sourceDetail(c,s){
  const r=profile(c,s),state=A.health(c,s),relay=c.collectors[s.relay]
  let html=pill(state)+facts([['Customer',c.name],['Technology',A.title(r)],['Deployment',r.Deployment+' · '+r.Platform+' '+r.Version],['Transport',r.Method+' · '+r.Protocol+' · '+r.Format],['Collector',relay.id+' · '+(relay.up?'Online':'Offline')],['Destination',s.destination],['Last event',lastEvent(s)],['Linked assets',c.assets.filter(a=>a.source===s.id).length]])
  if(portal||A.archived(c))return show(esc(s.name),html)
  const verify=()=>{s.state='Reporting';s.last=data.now;change(c,s.name+' verified','sources')}
  html+='<div class="tools">'+(state==='Review'?link('Review scope','scope',c):state==='Disconnected'?link('Restore SIEM','integrations',c):!relay.up?link('Restore collector','service',c):state==='Reporting'?btn('Simulate silence',()=>{s.state='Stale';change(c,s.name+' silent','sources')}):btn('Verify event',verify,'primary'))+link('Coverage','assets',c)+'</div>'
  if(state!=='Review'&&A.platforms.some(k=>k!==s.destination&&c.connectors[k]))html+=btn('Change destination',()=>moveFeed(c,s))
  show(esc(s.name),html+input('note',s.note,'Troubleshooting note · fictional only'),'Save note',v=>{s.note=v.note;change(c,'Feed note updated','sources')})
}
function assetPage(c){
  const m=stats([c])
  const extra=c.assets.filter(a=>!a.expected)
  const off=c.rules.filter(x=>!x.enabled)
  const writable=!portal&&!A.archived(c)
  const rename=c.id===3&&extra.length===1&&A.seen(c,extra[0])&&!A.seen(c,c.assets[0])
  function verifyRename(){
    show('Reconcile device identity','<p>In this exercise the inventory IDs match. Map Host-001 to '+extra[0].name+' and its reporting feed. The old feed still requires a separate health check.</p>','Confirm verified rename',()=>{
      c.assets[0]={...extra[0],expected:true}
      c.assets.splice(c.assets.indexOf(extra[0]),1)
      change(c,'Device identity reconciled')
    })
  }
  const next=rename?'Check whether the silent host and undeclared observation represent a renamed device.':m.seen<m.assets?'Inspect missing hosts and collector receipts before adjusting rules.':off.length?'Hosts are reporting. Check disabled rules and verify approved replacements.':'Check for a backlog and confirm that recent events parse correctly.'
  function fix(){
    c.sources.filter(s=>A.health(c,s)==='Stale'&&c.collectors[s.relay].up).forEach(s=>{s.state='Reporting';s.last=data.now})
    change(c,'Silent feeds recovered')
  }
  return heading('Monitoring coverage',esc(c.name)+' · Declared inventory compared with reporting feeds.',
    writable&&c.sources.some(s=>A.health(c,s)==='Stale'&&c.collectors[s.relay].up)?btn('Recover silent feeds',fix,'primary'):'')+
    `<section class="split"><div><b>Observed assets</b><h2>${m.seen} / ${m.assets}</h2>${bar(m.seen,m.assets)}</div><div><b>Undeclared assets</b><h2>${extra.length}</h2>${extra.length&&writable?btn('Accept discovery',()=>{extra.forEach(a=>a.expected=true);change(c,'Discovery accepted')}):''}</div><div><b>Enabled rules</b><h2>${c.rules.length-off.length} / ${c.rules.length}</h2>${writable&&off.length?btn('Enable missing rules',()=>{off.forEach(x=>x.enabled=true);change(c,'Rules enabled')}):''}</div></section>`+
    panel('Next verification',`<div class="measure">${next}</div>`,writable&&rename?btn('Verify rename',verifyRename):link('Inspect feeds','sources'))+
    panel('Detection readiness',table(['Detection','Configuration','Input feed','Health'],c.rules.map(r=>{
      const s=c.sources.find(x=>x.id===r.source)
      return [btn(esc(r.name),()=>technique(c,r.tech),'link'),pill(r.enabled?'Enabled':'Disabled'),btn(esc(s.name),()=>sourceDetail(c,s),'link'),pill(A.health(c,s))]
    })))+
    grid('Asset reconciliation',['Asset','Feed','Declared','Observation'],c.assets.map(a=>{
      const s=c.sources.find(x=>x.id===a.source),state=A.seen(c,a)?'Reporting':'Silent'
      return {state,text:a.name+' '+s.name,cells:[esc(a.name),btn(esc(s.name),()=>sourceDetail(c,s),'link'),a.expected?'Yes':'No',pill(state)]}
    }))
}

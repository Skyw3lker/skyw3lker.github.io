'use strict'
function metricCards(list,c){
  const m=stats(list)
  return cards([
    c?['scope','Approved scope',pct(m.approved,m.scope),m.approved+' of '+m.scope+' profiles',()=>go('scope',c)]:
      ['customers','Managed customers',list.length,list.filter(x=>x.stage==='Live').length+' live · '+list.filter(x=>x.stage==='Onboarding').length+' onboarding',()=>go('customers')],
    ['assets','Monitored assets',m.seen,pct(m.seen,m.assets)+' of '+m.assets+' declared',()=>go(c?'assets':'customers',c)],
    ['cases','Open incidents',m.open,'<em>'+m.critical+' critical</em> · '+list.flatMap(x=>x.tickets).filter(t=>t.status==='New').length+' new',()=>{go('cases',c);if(c&&!portal){filter.q=c.name;render()}}],
    ['service','Response SLA',pct(m.met,m.due),m.met+' of '+m.due+' within target',()=>definitions(list)]
  ])
}
function definitions(list){
  const m=stats(list)
  show('Metric definitions',facts([['Monitored',m.seen+' declared assets linked to reporting feeds'],['Open',m.open+' unresolved grouped alerts'],['Reporting',m.reporting+' verified feeds with active collectors and approved profiles'],['SLA',m.met+' on time out of '+m.due+' acknowledged or overdue incidents. Pending within target excluded.'],['Targets','P1 15 min · P2 30 min · P3 60 min · P4 120 min'],['Volume','Completed synthetic intervals before the exercise. Historical values stay fixed during simulation.']]))
}
function chart(list){
  const n=daily?7:24
  const series=list.map(c=>A.history(c,daily))
  const totals=Array.from({length:n},(_,i)=>series.reduce((s,x)=>s+x[i],0))
  const max=Math.ceil(Math.max(1,...totals)/4000)*4000
  const label=i=>daily?8+i+' May':String((14+i)%24).padStart(2,'0')+':00'
  const fmt=x=>x.toLocaleString('en-US')
  const x=i=>48+i*608/(n-1), y=v=>180-v/max*160
  const points=totals.map((v,i)=>x(i)+','+y(v)).join(' ')
  const ticks=Array.from({length:5},(_,i)=>`<path d="M48 ${20+i*40}H656" stroke="#e4eaf1" stroke-dasharray="4 3"/><text x="38" y="${24+i*40}" text-anchor="end">${max*(4-i)/4000}k</text>`).join('')
  const labels=totals.map((v,i)=>daily||i%4===0||i===23?`<text x="${x(i)}" y="204" text-anchor="middle">${label(i)}</text>`:'').join('')
  const pointsUI=totals.map((v,i)=>{
    const name=label(i)+' · '+fmt(v)+' events'
    const id=actions.push(()=>show(name,table(['Customer','Events'],list.map((c,j)=>[esc(c.name),fmt(series[j][i])]))))-1
    return `<g tabindex="0" role="button" aria-label="${name}" data-act="${id}"><rect x="${x(i)-300/(n-1)}" width="${608/(n-1)}" y="10" height="172" fill="transparent"/><circle cx="${x(i)}" cy="${y(v)}" r="4"/><title>${name}</title></g>`
  }).join('')
  return panel('Event volume',`<div class="volume"><strong>${fmt(totals.reduce((a,b)=>a+b,0))}</strong> simulated events · select a point</div>
    <svg class="chart" viewBox="0 0 690 216" aria-label="Historical event volume by ${daily?'day':'hour'}"><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".25"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/></linearGradient></defs>
    ${ticks}${labels}<polygon fill="url(#fill)" points="48,180 ${points} 656,180"/><polyline fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" points="${points}"/>${pointsUI}</svg>`,
    '<div class="range">'+[false,true].map(d=>btn(d?'7 days':'24 hours',()=>{daily=d;render()},d===daily?'on':'')).join('')+'</div>')
}
function attention(list){
  const items=[]
  for(const {c,t} of incidentRows(list))if(t.status==='New')items.push(['cases',t.severity,t.title,c,()=>incident(c,t)])
  for(const c of list){
    const s=c.sources.find(s=>A.health(c,s)!=='Reporting')
    if(s)items.push(['sources',A.health(c,s),s.name,c,()=>sourceDetail(c,s)])
    const r=c.scope.find(r=>!A.ready(r)&&!A.excluded(r))
    if(r)items.push(['scope','Review',A.title(r),c,()=>scopeDetail(c,r)])
  }
  return panel('Needs attention',items.length?items.slice(0,4).map(([i,k,t,c,fn])=>btn(`<span class="square">${icon(i)}</span><span>${esc(t)}<small>${portal?i==='cases'?'Incident':i==='scope'?'Onboarding':'Collection':esc(c.name)}</small></span>${pill(k)}${icon('right')}`,fn,'task')).join(''):empty('No new alerts or collection gaps'),'<b>'+items.slice(0,4).length+' highlights</b>')
}
function overviewPage(c){
  const list=portal?[c]:active(),m=stats(list)
  const a=assessment(c)
  return heading(portal?esc(c.name):'Executive overview',portal?'Security coverage and service updates · '+c.stage:'Monitor service delivery across fictional customer environments.',
    portal?btn('Written reports',()=>go('library'),'primary','library'):btn('MSSP master view',()=>go('master'),'','master')+btn('View analytics',()=>go('reports'),'primary','reports'))+
    (portal?scorecard(c):'')+metricCards(list,portal?c:null)+platformStrip(list)+(portal?customerActions(c):'')+
    (portal?panel('Detection assurance · '+percent(a.assurance),`<div class="measure">Maturity ${a.maturity??'—'} / 4 · ${a.covered} of ${names.size} Enterprise techniques covered in this simulation.</div>`,link('Explore MITRE coverage →','mitre')):'')+
    '<div class="pair">'+chart(list)+attention(list)+'</div>'+
    (portal?panel('Connected products',table(['Technology','Feed','Last event','Health'],c.sources.map(s=>[esc(A.title(profile(c,s))),btn(esc(s.name),()=>sourceDetail(c,s),'link'),lastEvent(s),pill(A.health(c,s))])),link(m.reporting+' / '+m.sources+' reporting →','sources')):customerGrid(list,true))
}
function reportPage(c){
  const list=portal?[c]:active(),m=stats(list)
  function exportReport(){
    download('service',{simulation:true,asOf:A.stamp(data.now)+' UTC',summary:m,customers:list.map(x=>({
      name:x.name,stage:x.stage,metrics:stats([x]),assessment:assessmentReport(x),hourlyEvents:A.history(x),dailyEvents:A.history(x,true),scope:scopeReport(x),
      feeds:x.sources.map(s=>({name:s.name,health:A.health(x,s),last:lastEvent(s),destination:s.destination})),
      incidents:x.tickets.map(t=>({id:t.id,origin:t.origin,originalFeed:t.originalFeed,title:t.title,status:t.status,severity:t.severity,responseMinutes:t.delay,sla:target(t)}))
    }))})
  }
  const measures=[['Asset coverage',m.seen,m.assets],['Feeds reporting',m.reporting,m.sources],['Scope approved',m.approved,m.scope],['Response SLA',m.met,m.due]]
  return heading('Service analytics',portal?esc(c.name):'Current service levels and historical ingestion across active customers.',btn('Definitions',()=>definitions(list))+btn('Export JSON',exportReport,'primary','export'))+
    '<div class="pair">'+chart(list)+panel('Delivery indicators',measures.map(([k,x,y])=>`<div class="measure"><div class="row"><strong>${k}</strong>${x} / ${y} · ${pct(x,y)}</div>${bar(x,y)}</div>`).join(''))+'</div>'+
    panel('First response by priority',table(['Priority','Target','Open','On time','Missed','Awaiting response','SLA'],Object.keys(A.sla).map((k,i)=>{
      const ts=list.flatMap(x=>x.tickets.filter(t=>t.severity===k)),count=x=>ts.filter(t=>target(t)===x).length
      return [pill(k)+' P'+(i+1),A.sla[k]+' min',ts.filter(t=>t.status!=='Resolved').length,count('Met'),count('Missed'),count('Pending'),pct(count('Met'),count('Met')+count('Missed'))]
    })),link('View incidents →','cases'))+(portal?'':customerGrid(list,true))
}
function architecture(){
  const m=stats(active())
  const flows=[['scope','01','Technical scope',m.approved+' approved profiles','Exact technology, release and module','scope'],['sources','02','Collection',m.reporting+' reporting feeds','Simulated relays and event verification','sources'],['assets','03','Assurance',m.seen+' observed assets','Declared inventory and rule readiness','assets'],['cases','04','Response',m.open+' open incidents','Assignment, escalation and closure','cases']]
  return heading('Platform architecture','How the exercise connects onboarding, monitoring and service delivery.',btn('Simulation details',simulationDetails))+
    panel('Operational data flow',`<div class="flow">${flows.map(([i,n,t,k,p,v])=>btn(`<span>${icon(i)} ${n} →</span><h3>${t}</h3><strong>${k}</strong><p>${p}</p>`,()=>go(v),'node')).join('')}</div>
    <div class="spine">Shared exercise state · Customer → Profile revision → Feed → SIEM → Detection / incident</div>
    <div class="dual">${btn('Provider console · portfolio and operations',()=>go('overview'))}${btn('Customer preview · scoped service records',()=>{portal=true;go('overview')})}</div>`,pill('Browser simulation'))+
    panel('Demo and product',table(['Part','This demo','SOC Atlas on the server of the provider'],[
      ['Access','No login','Administrator login and read-only customer login. Each request is checked against the customer'],
      ['Data','Invented records in the memory of the browser','One store per customer. A failed sync keeps the last good data'],
      ['Collection','Generated history and a simulated sync','Read-only connections to IBM QRadar, Elastic and CrowdStrike Falcon, every hour'],
      ['Assessment','Scores and reports from the invented records','Rebuilt after each sync and published only when all checks pass'],
      ['Planned','Marked with the word "Planned"','Microsoft Sentinel, Splunk ES, incident queue, guided onboarding, service requests']
    ]))+
    panel('Technology','<div class="measure">SOC Atlas runs on Node.js and Express in the network of the provider. This demo is a separate simulation in the browser and shares no data with it.</div>')
}

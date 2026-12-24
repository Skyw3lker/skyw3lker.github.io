'use strict'
function scopeReport(c){
  return c.scope.map(r=>{
    const s=c.sources.find(s=>s.scope===r.id)
    return {...r,validation:A.validate(r),ready:A.ready(r),integration:s?.name||null,destination:s?.destination||null,
      health:s?A.health(c,s):null,feedRevision:s?.revision,linkedAssets:c.assets.filter(a=>a.source===s?.id).length,
      linkedRules:c.rules.filter(x=>x.source===s?.id).length}
  })
}
function scopePage(c){
  const writable=!portal&&!A.archived(c), m=stats([c])
  const pending=c.scope.filter(r=>!A.ready(r)&&!A.excluded(r))
  const first=pending[0]
  const rows=[...pending,...c.scope.filter(r=>!pending.includes(r))].map(r=>{
    const v=A.validate(r)
    const s=c.sources.find(x=>x.scope===r.id)
    return {text:A.title(r)+' '+Object.values(r).join(' ')+' '+v.status,state:v.status,cells:[
      btn(esc(r.Vendor+' '+r.Product),()=>scopeDetail(c,r),'link')+'<small>'+esc(r.Module||'Module needed')+'</small>',
      esc([r.Platform,r.Version].filter(Boolean).join(' ')||'Unknown')+'<small>'+esc(r.Deployment||'Unconfirmed')+'</small>',
      esc(r.Method||'—')+'<small>'+esc([r.Protocol,r.Format].filter(Boolean).join(' · '))+'</small>',pill(v.status),pill(r.status),
      s?btn(A.health(c,s),()=>sourceDetail(c,s),'link'):A.ready(r)&&writable?btn('Prepare',()=>queueSource(c,r)):'—']}
  })
  return heading(portal?'Onboarding':'Scope validation','Confirm each technology and collection path before enabling monitoring.',
    btn('Scope report',()=>download('scope',{customer:c.name,simulation:true,inventory:scopeReport(c)}),'','export')+(writable?btn('Add technology',()=>editScope(c),'primary','add'):''))+
    `<section class="split"><div><b>01 / Technical scope</b><h2>${m.approved} of ${m.scope} approved</h2>${bar(m.approved,m.scope)}</div><div><b>02 / Collection</b><h2>${m.reporting} of ${m.sources} reporting</h2>${bar(m.reporting,m.sources)}</div><div><b>03 / Service</b><h2>${pill(c.stage)}</h2>${link('View service', 'service')}</div></section>`+
    (first?`<section class="notice row"><div><strong>${esc(A.title(first))} · ${A.validate(first).status}</strong><p>${esc(A.validate(first).reason)}</p></div>${btn(writable?'Review scope':'Details',()=>scopeDetail(c,first))}</section>`:'')+
    grid('Technology inventory',['Technology','Platform','Collection','Validation','Scope','Integration'],rows)
}
function editScope(c,r){
  show(r?'Edit technology':'Add technology',`<p>Use fictional information only. A changed profile requires renewed confirmation. Profiles illustrate the exercise only.</p>
    <label>Sample profile<select id="preset"><option value="">Custom</option>${A.catalog.map((row,i)=>`<option value="${i}">${esc(A.title(A.preset(i)))}</option>`).join('')}</select></label>
    <div class="fields">${A.fields.map((k,i)=>input(k,r?.[k],k==='Platform'?'Platform / OS':k==='Version'?'Version / API':k,i<2)).join('')}</div><p id="check" aria-live="polite"></p>`,'Save scope',values=>{
      const next={status:'Pending',confirmed:false,...r,...values}
      if(c.scope.some(x=>x!==r&&A.fields.every(k=>(x[k]||'').toLowerCase()===values[k].toLowerCase())))return 'This profile is already listed.'
      A.saveScope(c,next,data.now);change(c,null,'scope')
    })
  const form=$('dialog form')
  function check(){
    const v=A.validate(Object.fromEntries(new FormData(form)))
    $('#check').textContent=v.status+' · '+v.reason
  }
  $('#preset').onchange=e=>{
    if(e.target.value!=='')for(const [k,v] of Object.entries(A.preset(+e.target.value)))form.elements[k].value=v
    check()
  }
  form.oninput=check;check()
}
function scopeDetail(c,r){
  const v=A.validate(r),s=c.sources.find(x=>x.scope===r.id)
  function save(patch){A.saveScope(c,{...r,...patch},data.now);change(c,null,'scope')}
  let tools=''
  if(!portal&&!A.archived(c)){
    tools=btn('Edit profile',()=>editScope(c,r))
    if(A.excluded(r))tools+=btn('Reopen',()=>save({status:'Pending'}))
    else{
      if(v.status==='Pending confirmation')tools+=btn('Confirm deployment',()=>save({confirmed:true}),'primary')
      if(v.status==='Validated'&&!A.ready(r))tools+=btn('Approve scope',()=>save({status:'Approved'}),'primary')
      if(A.ready(r)&&(!s||s.revision!==r.revision))tools+=btn('Prepare integration',()=>queueSource(c,r),'primary')
      tools+=['Excluded','Out of scope'].map(status=>btn(status,()=>save({status}))).join('')
    }
  }
  const impact=s&&s.revision!==r.revision?'<p class="notice">Feed revision '+s.revision+' is on hold. Confirm revision '+r.revision+', approve and prepare the integration again.</p>':''
  if(portal&&!A.archived(c)&&!A.ready(r)&&!A.excluded(r)){
    const choices=A.catalog.map((_,i)=>A.preset(i)).filter(x=>x.Vendor===r.Vendor&&!c.scope.some(y=>y!==r&&A.fields.every(k=>x[k]===y[k])))
    if(v.status==='Pending confirmation')tools=btn('Confirm profile',()=>save({confirmed:true}),'primary')
    else if(r.confirmed)tools='<p>Awaiting provider approval</p>'
    else if(choices.length)tools=btn('Provide technical details',()=>show('Clarify deployment','<p>Select a fictional deployment. Review the updated profile and confirm it for provider approval.</p>'+select('sample',choices.map(x=>A.title(x)+' · '+x.Platform+' '+x.Version),null,'Sample deployment'),'Submit details',()=>{
      const sample=choices[$('dialog select').selectedIndex]
      save({...sample,confirmed:false,status:'Pending'})
    }),'primary')
    tools+=link('Service requests','service')
  }
  show(esc(A.title(r)),pill(v.status)+' '+pill(r.status)+'<p>'+esc(v.reason)+'</p>'+impact+facts(A.fields.map(k=>[k,r[k]||'Missing']))+(s?facts([['Destination',s.destination],['Feed status',A.health(c,s)],['Linked assets',c.assets.filter(a=>a.source===s.id).length],['Linked rules',c.rules.filter(x=>x.source===s.id).length]]):'')+'<div class="tools">'+tools+'</div>')
}
function facts(rows){
  return '<dl>'+rows.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'
}

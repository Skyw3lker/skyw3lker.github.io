'use strict'
// All times and volumes in this fixture belong to a fictional exercise.
const Atlas = (() => {
  const catalog = [
    ['Cisco','Catalyst 9300','IOS XE','Switching','17.9','Appliance','Syslog','TCP','Text'],
    ['Cisco','Nexus 9300','NX-OS','Switching','10.3','Appliance','Syslog','TCP','Text'],
    ['Cisco','Catalyst 2960','IOS','Switching','15.2','Appliance','Syslog','UDP','Text'],
    ['Fortinet','FortiGate','FortiOS','Firewall','7.4','Appliance','Syslog','TCP','CEF'],
    ['Fortinet','FortiManager','FortiManager OS','Administration','7.4','Virtual','Syslog','TCP','Text'],
    ['Fortinet','FortiAnalyzer','FortiAnalyzer OS','Forwarding','7.4','Virtual','Syslog','TCP','CEF'],
    ['F5','BIG-IP','TMOS','LTM','17.1','Virtual','Syslog','TCP','Text'],
    ['F5','BIG-IP','TMOS','Advanced WAF','17.1','Appliance','Syslog','TCP','CEF'],
    ['Microsoft','Entra ID','Cloud','Sign-in logs','v1.0','SaaS','API','HTTPS','JSON'],
    ['Microsoft','Defender XDR','Cloud','Incidents','v1.0','SaaS','API','HTTPS','JSON'],
    ['Microsoft','Windows Server','Windows','Security events','2022','Virtual','Agent','TLS','EVTX'],
    ['Microsoft','Microsoft 365','Cloud','Exchange audit','v1.0','SaaS','API','HTTPS','JSON'],
    ['Elastic','Elastic Agent','Linux','Host events','8.12','Virtual','Agent','TLS','JSON'],
    ['F5','BIG-IP','TMOS','ASM','16.1','Virtual','Syslog','TCP','CEF']
  ]
  const fields = ['Vendor','Product','Platform','Module','Version','Deployment','Method','Protocol','Format']
  const preset = i => Object.fromEntries(fields.map((k,j)=>[k,catalog[i][j]]))
  const title = r => [r.Vendor,r.Product,r.Module].filter(Boolean).join(' · ')
  const same = (a,b) => fields.every(k=>a[k]===b[k])
  function validate(r) {
    let gaps = fields.filter(k=>!r[k]?.trim() || /^(unknown|n\/a|tbd|other|unspecified|\?)$/i.test(r[k].trim()))
    const hints = {
      Cisco:'Specify a switch family, model and OS. Catalyst with IOS or IOS XE and Nexus with NX-OS use different profiles.',
      Fortinet:'Identify FortiGate, FortiManager or FortiAnalyzer separately and confirm the deployed version.',
      F5:'Specify the BIG-IP module. LTM, ASM and Advanced WAF require separate evidence.',
      Microsoft:'Specify the workload and event stream, such as Entra sign-ins or Defender XDR incidents.'
    }
    const hint = hints[r.Vendor] || 'Choose a demonstration profile or request an engineering review.'
    const eq = (a,b) => a.trim().toLowerCase()===b.trim().toLowerCase()
    const possible = catalog.filter(row=>eq(row[0],r.Vendor||'') && eq(row[1],r.Product||''))
    if (/^(switch|cisco switch|big-ip platform|microsoft|firewall|f5|fortinet|cloud)$/i.test(r.Product||'') || (r.Vendor==='Cisco' && /^(catalyst|nexus)$/i.test(r.Product||''))) gaps.push('Exact product family and model')
    if (gaps.length) return {status:gaps.length>=4?'Insufficient information':'Partially validated',reason:'Missing: '+gaps.join(', ')+'. '+hint}
    if (!possible.length || r.support==='Unsupported') return {status:'Unsupported',reason:'Outside the sample catalog. '+hint}
    const match=possible.find(row=>fields.every((k,j)=>eq(row[j],r[k])))
    if (!match) {
      const issues=possible.map(row=>fields.filter((k,j)=>!eq(row[j],r[k]))).sort((a,b)=>a.length-b.length)[0]
      return {status:'Partially validated',reason:'No exact demo profile. Recheck '+issues.join(', ')+'. '+hint}
    }
    if (!r.confirmed) return {status:'Pending confirmation',reason:'Exact sample profile. Confirm the deployment with the customer before approval.'}
    return {status:'Validated',reason:'Confirmed match to a simulated profile. Verify actual support with the vendor before a real deployment.'}
  }
  const ready = r=>r && r.status==='Approved' && validate(r).status==='Validated'
  const excluded = r=>['Excluded','Out of scope'].includes(r.status)
  const base = [
    ['Client 01','Retail',28,2,0,0,'Live'],
    ['Client 02','Logistics',45,0,0,3,'Live'],
    ['Client 03','Healthcare',16,1,1,0,'Live'],
    ['Client 04','Maritime',36,0,0,0,'Onboarding'],
    ['Client 05','Energy',54,0,0,0,'Live'],
    ['Client 06','Manufacturing',24,0,0,0,'Onboarding']
  ]
  const stamp = n=>new Date(Date.UTC(2026,4,14,14,n)).toISOString().slice(11,16)
  // Time of an event, with the day when it is not the day of the exercise.
  const when = n=>(n<-14*60?new Date(Date.UTC(2026,4,14,14,n)).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})+' ':'')+stamp(n)+' UTC'
  const archived=c=>c.stage==='Offboarded'
  const platforms=['IBM QRadar','Microsoft Sentinel','Elastic','Splunk ES']
  function customer(name,sector,id,destination='IBM QRadar'){
    return {name,sector,id,destination,connectors:{[destination]:true},stage:'Onboarding',scope:[],sources:[],assets:[],tickets:[],requests:[],rules:[],audit:[],former:[],data:{},build:0,built:0,collectors:[{id:'Relay 01',up:true},{id:'Relay 02',up:true}],seq:1}
  }
  const record=(c,at,text)=>c.audit.unshift({at,text})
  function seed(){
    const clients=base.map(([name,sector,num,missing,extra,disabled,stage],i)=>{
      const c=customer(name,sector,i+1,platforms[[0,2,1,0,3,2][i]])
      if(i===1||i===3)c.connectors['Microsoft Sentinel']=true
      c.stage=stage
      const types=[10,3,8,6,12,9,1,5].slice(0,5+i%4)
      types.forEach((type,k)=>{
        const id=c.seq++, r={...preset(type),id,status:'Approved',confirmed:true,revision:1}
        c.scope.push(r)
        c.sources.push({id,scope:id,name:['Windows security','Edge firewall','Entra sign-ins','Load balancer','Linux audit','Endpoint alerts','Core switching','Firewall archive'][k],relay:k%2,state:(i===3&&k===7)?'Pending':missing&&k===0?'Stale':'Reporting',revision:1,note:'',last:missing&&k===0?-185:-(2+k),destination:c.destination})
      })
      for(let j=0;j<num+extra;j++){
        const unusual=j>=num
        c.assets.push({name:'Host-'+String(j+1).padStart(3,'0'),expected:!unusual,source:j<missing?1:2+j%(types.length-1)})
      }
      c.rules=['Privileged sign-in','New service','Policy change','Unusual process','Access failure'].map((name,k)=>({name,enabled:k>=disabled,source:k%types.length+1}))
      if([0,3,5].includes(i))c.scope.push({id:c.seq++,status:'Pending',confirmed:false,revision:1,...(i===0?{Vendor:'Cisco',Product:'Switch',Method:'Syslog'}:i===3?{Vendor:'F5',Product:'BIG-IP',Version:'17.1'}:preset(4))})
      if(i===5)c.collectors[1].up=false
      const alerts=['Unusual administrator sign-in','Unexpected policy change','New service on managed host','Repeated access failures','Unexpected process chain','Elevated session activity']
      for(let k=0;k<4+i%3;k++){
        const n=i+k,closed=k>1||i===5||i===3&&k>0
        const age=closed?190+k*14+i*4:5+n*7
        const severity=['Critical','High','Medium','Low','High','Medium'][n%6]
        const status=closed?'Resolved':k===0&&i%2===0?'New':i===1&&k===1?'Escalated':'Investigating'
        const delay=status==='New'?null:closed&&k===3&&i!==4?74:6+n%6
        const open=-age
        const log=[{at:open,text:'Alert grouped into incident'}]
        if(delay!==null)log.push({at:open+delay,text:'Acknowledged by response team'})
        if(closed)log.push({at:open+delay+20,text:'Activity verified and case closed'})
        else if(status==='Escalated')log.push({at:open+delay,text:'Escalated for review'})
        c.tickets.push({id:1000+c.id*100+k,title:alerts[n%6],severity,status,open,delay,owner:delay===null?'Unassigned':status==='Escalated'?'Response lead':'SOC team',source:2+k%(types.length-1),log})
      }
      record(c,0,'Baseline loaded for '+c.name)
      return c
    })
    return {clients,now:0}
  }
  const sla = {Critical:15,High:30,Medium:60,Low:120}
  const missed=(t,now)=>(t.delay??now-t.open)>sla[t.severity]
  function health(c,s){
    if(archived(c))return 'Paused'
    const r=c.scope.find(r=>r.id===s.scope)
    if(!ready(r)||r.revision!==s.revision)return 'Review'
    if(!c.connectors[s.destination])return 'Disconnected'
    if(s.state==='Pending')return s.state
    return c.collectors[s.relay].up?s.state:'Stale'
  }
  const seen=(c,a)=>c.sources.some(s=>s.id===a.source&&health(c,s)==='Reporting')
  const history=(c,daily=false)=>Array.from({length:daily?7:24},(_,h)=>c.sources.reduce((v,s)=>{
    if(!s.seeded)return v
    const wave=[4,3,4,3,5,4,6,8,11,8,12,9,10,14,9,7,10,8,6,9,7,6,4,5]
    const factor=daily?[147,162,110,98,178,151,166][h]:wave[h]
    return v+Math.round((110+c.id*37+s.id*22)*factor*(.65+((c.id*17+h*13+s.id*7)%11)/18))
  },0))
  // Events of these feeds in the last 24, 72, 168 or 720 hours. 30 days repeat the known week.
  function volume(c,hours,sources=c.sources){
    const days=hours/24,week=history({...c,sources},true)
    const parts=days===1?history({...c,sources}):Array.from({length:days},(_,i)=>week[6-i%7])
    return parts.reduce((a,b)=>a+b,0)
  }
  function stats(list,now){
    const scope=list.flatMap(c=>c.scope.filter(r=>!excluded(r)))
    const sources=list.flatMap(c=>c.sources.map(s=>health(c,s)))
    const assets=list.flatMap(c=>c.assets.filter(a=>a.expected).map(a=>seen(c,a)))
    const cases=list.flatMap(c=>c.tickets)
    const due=cases.filter(t=>t.delay!==null||missed(t,now))
    const open=cases.filter(t=>t.status!=='Resolved')
    return {assets:assets.length,seen:assets.filter(Boolean).length,scope:scope.length,approved:scope.filter(ready).length,
      sources:sources.length,reporting:sources.filter(x=>x==='Reporting').length,stale:sources.filter(x=>x==='Stale').length,
      open:open.length,critical:open.filter(t=>t.severity==='Critical').length,due:due.length,met:due.filter(t=>!missed(t,now)).length}
  }
  function saveScope(c,r,at){
    const old=c.scope.find(x=>x.id===r.id)
    if(old&&!same(old,r)){r.confirmed=false;r.status='Pending';r.revision=old.revision+1}
    if(r.status==='Approved'&&!ready(r))r.status='Pending'
    if(old)Object.assign(old,r)
    else {r.id=c.seq++;r.revision=1;c.scope.push(r)}
    record(c,at,title(r)+' · '+r.status+' · revision '+r.revision)
    return r
  }
  function candidate(c,id,name,relay,at,destination=c.destination){
    const r=c.scope.find(x=>x.id===id)
    if(!ready(r)||archived(c)||!name.trim()||!platforms.includes(destination)||!c.connectors[destination])return false
    const s=c.sources.find(x=>x.scope===id)
    const values={name,scope:id,profile:{...r},revision:r.revision,state:'Pending',relay,last:null,destination,note:''}
    if(s){
      Object.assign(s,values)
      c.rules.filter(x=>x.source===s.id).forEach(x=>x.proof='Unproven')
    }
    else {
      const key=c.seq++
      c.sources.push({...values,id:key})
      c.assets.push({name:'Device-'+key,source:key,expected:true})
    }
    record(c,at,name+' queued for collection · '+destination)
    return true
  }
  function destinations(c){
    return platforms.filter(k=>c.connectors[k]||c.sources.some(s=>s.destination===k)||c.destination===k||c.sources.some(s=>s.baseline===k))
  }
  function reroute(c,s,destination,at){
    if(!c.sources.includes(s)||archived(c)||!platforms.includes(destination)||!c.connectors[destination]||s.destination===destination||health(c,s)==='Review')return false
    record(c,at,s.name+' · '+s.destination+' → '+destination+' · awaiting verification')
    Object.assign(s,{destination,state:'Pending',last:null})
    c.rules.filter(r=>r.source===s.id).forEach(r=>r.proof='Unproven')
    return true
  }
  function init(){
    const data=seed()
    for(const c of data.clients)for(const s of c.sources){
      if([2,4].includes(c.id)&&[3,6].includes(s.id))s.destination='Microsoft Sentinel'
      s.baseline=s.destination
      c.tickets.filter(t=>t.source===s.id).forEach(t=>{t.origin=s.destination;t.originalFeed=s.name})
      s.profile={...c.scope.find(r=>r.id===s.scope)}
      s.seeded=s.state!=='Pending'
      if(!s.seeded)s.last=null
    }
    for(const c of data.clients){
      // Hosts that left the inventory. Their last events are older than a day, so only wider windows show them.
      const fed=c.sources.filter(s=>s.seeded)
      c.former=[30,47,66,98,141,260,420,610].filter((_,k)=>k!==c.id%3).map((h,k)=>({name:'Host-9'+c.id+k,source:fed[(k+c.id)%fed.length].id,last:-60*(h+c.id)}))
      c.build=1
      for(const k of destinations(c))c.data[k]=0
      c.sync={state:'OK',at:0,kind:'Scheduled'}
    }
    const late=data.clients[3]
    late.data['Microsoft Sentinel']=-60
    late.sync={state:'Incomplete',at:0,kind:'Scheduled',error:'Microsoft Sentinel did not answer'}
    return data
  }
  return {platforms,destinations,reroute,catalog,fields,preset,title,validate,ready,excluded,base,stamp,when,archived,customer,record,sla,missed,health,seen,history,volume,stats,saveScope,candidate,init}
})()
if(typeof module!=='undefined')module.exports=Atlas

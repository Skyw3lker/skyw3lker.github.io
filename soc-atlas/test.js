'use strict'
// Self-check without a browser: node soc-atlas/test.js
// Opens every page for every customer and compares the numbers with the public case study.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert')
const plain=html=>html.replace(/<[^>]*>/g,' ')
function node(){
 const n={html:'',textContent:'',className:'',options:[],style:{},open:false,classList:{toggle(){},remove(){}},
  focus(){},click(){},setAttribute(){},showModal(){n.open=true},close(){n.open=false},replaceChildren(){n.html=''},querySelector:()=>node(),querySelectorAll:()=>[],
  get innerHTML(){return n.html},set innerHTML(v){n.html=String(v)},get content(){return {textContent:plain(n.html)}}}
 return n
}
function checks(){
 const provider=['overview','master','platforms','customers','cases','scorecard','status','inventory','assets','sources','telemetry','framework','engineering','rules','noise','readiness','mitre','engine','ops','compliance','integrations','library','scope','service','reports','design']
 const customer=['overview','platforms','scope','sources','assets','mitre','compliance','cases','service','reports','library']
 const tabs={inventory:assetTabs.flatMap(section=>['24h','30d'].map(interval=>({section,interval}))),ops:ruleTabs.map(compare=>({compare})),
  framework:['Deduplicated','Framework check','Catalog check','Building blocks','By category','Coverage gaps'].map(section=>({section,range:'All customers'})),
  library:[{section:'Data tables'},...reports.map(r=>({section:'Written reports',report:r[1]}))]}
 let pages=0
 const look=where=>{pages++;const bad=plain($('#root').innerHTML).match(/.{0,40}(undefined|NaN|\[object|\bnull\b|Infinity)/);assert(!bad,where+': '+bad)}
 const open=(v,c)=>{go(v,c);look(v+' '+c.id);for(const f of tabs[v]||[]){filter={...f};render();look(v+' '+c.id+' '+JSON.stringify(f))}}
 const fresh=A.customer('New customer','Test',7,'Elastic')
 for(const c of [...data.clients,fresh]){
  if(c===fresh)data.clients.push(c)
  portal=false;provider.forEach(v=>open(v,c))
  portal=true;cid=c.id;customer.forEach(v=>open(v,c))
 }
 assert.equal(assessment(fresh).overall,null,'nothing measured gives no score')
 assert.equal(navigatorLayer(data.clients[0]).techniques.length,names.size)

 // The case study: Client 02 loses Microsoft Sentinel and moves its sign-in logs to Elastic. The PDF prints these numbers.
 data=A.init();portal=false;go('overview',data.clients[1])
 const all=stats(data.clients),c=client(),s=c.sources.find(x=>x.name==='Entra sign-ins'),lost=environment(c,'Microsoft Sentinel')
 const same=(got,want,what)=>assert.equal(got.join(' '),want.join(' '),what)
 same([data.clients.length,all.seen,all.assets,all.open,all.met,all.due],[6,181,203,9,23,28],'overview')
 assert.equal(data.clients.reduce((n,x)=>n+volumeAll(x),0),1831525,'events in 24 h')
 same([c.assets.length,c.sources.length,c.rules.length,lost.assets.length,lost.rules.length],[45,6,22,18,6],'size of Client 02 and impact of the outage')
 const problems=()=>fixFirst(c).rows.map(x=>x.problem),count=k=>problems().filter(x=>x===k).length
 for(const x of data.clients){
  const f=fixFirst(x),loud=f.rows.filter(y=>y.problem==='Useless alarms').map(y=>parseInt(y.evidence))
  assert.equal(new Set(f.rows.map(y=>y.r)).size,f.rows.length,'each rule is listed once')
  assert(f.explained>=.8*f.useless&&f.explained-loud.at(-1)<.8*f.useless,'the list of useless alarms ends at 80%')
 }
 const healthy=count('Cannot fire'),steps=[],step=()=>steps.push([assessment(c).overall,assessment(c).count('Covered'),stats([c]).seen].join(' '))
 step();c.connectors['Microsoft Sentinel']=false
 assert.equal(count('Cannot fire')-healthy,4,'four of the six rules behind Sentinel are switched on')
 step();assert(A.reroute(c,s,'Elastic',data.now));assert.equal(A.health(c,s),'Pending')
 same([c.rules.filter(r=>r.source===s.id).length,c.assets.filter(x=>x.source===s.id).length],[5,9],'moved feed')
 step();s.state='Reporting';s.last=1
 step();c.connectors['Microsoft Sentinel']=true
 step()
 const a=assessment(c),retest=c.rules.filter(r=>r.enabled&&r.source===s.id)
 same([...['Covered','Partial','Unproven','Blind'].map(a.count),a.assurance,retest.length],[12,2,5,3,55,3],'result of the case study')
 same([TARGET,...a.parts.map(p=>p[1])],[85,33,24,19,12,12],'target and weights')
 for(const r of retest){r.proof='Covered';r.version=s.revision}
 step();same(steps,['72 15 45','52 11 27','52 11 27','57 11 36','65 12 45','72 15 45'],'score, covered techniques and assets seen at each step of the PDF')
 assert.equal(c.tickets.find(t=>t.id===1201).origin,'Microsoft Sentinel','history stays with the first SIEM')
 console.log('ok · '+pages+' pages · case study numbers match')
}
const nodes={},location={hash:''}
const browser=vm.createContext({assert,plain,console,location,TextEncoder,URL:{createObjectURL(){},revokeObjectURL(){}},Blob:class{},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},
 history:{pushState:(state,title,url)=>{location.hash=url}},window:{innerWidth:1400,scrollTo(){}},
 document:{body:node(),querySelector:s=>nodes[s]??=node(),querySelectorAll:()=>[],createElement:node,addEventListener(){}}})
const files=[...fs.readFileSync(path.join(__dirname,'index.html'),'utf8').matchAll(/<script defer src="([^"?]+)/g)].map(m=>m[1])
vm.runInContext(files.map(f=>fs.readFileSync(path.join(__dirname,f),'utf8')).join('\n;\n')+'\n;('+checks+')()',browser,{filename:'soc-atlas'})

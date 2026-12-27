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

 // The case study: Client 02 loses Microsoft Sentinel and moves its sign-in logs to Elastic.
 data=A.init();portal=false;go('overview',data.clients[1])
 const all=stats(data.clients),c=client(),s=c.sources.find(x=>x.name==='Entra sign-ins'),lost=environment(c,'Microsoft Sentinel')
 const same=(got,want,what)=>assert.equal(got.join(' '),want.join(' '),what)
 same([data.clients.length,all.seen,all.assets,all.open,all.met,all.due],[6,181,203,9,23,28],'overview')
 assert.equal(data.clients.reduce((n,x)=>n+volumeAll(x),0),1831525,'events in 24 h')
 same([lost.assets.length,lost.rules.length],[18,6],'impact of the outage')
 c.connectors['Microsoft Sentinel']=false
 assert(A.reroute(c,s,'Elastic',data.now));assert.equal(A.health(c,s),'Pending')
 same([c.rules.filter(r=>r.source===s.id).length,c.assets.filter(x=>x.source===s.id).length],[5,9],'moved feed')
 s.state='Reporting';s.last=1;c.connectors['Microsoft Sentinel']=true
 const a=assessment(c)
 same([...['Covered','Partial','Unproven','Blind'].map(a.count),a.assurance],[12,2,5,3,55],'result of the case study')
 assert.equal(c.tickets.find(t=>t.id===1201).origin,'Microsoft Sentinel','history stays with the first SIEM')
 console.log('ok · '+pages+' pages · case study numbers match')
}
const nodes={},location={hash:''}
const browser=vm.createContext({assert,plain,console,location,TextEncoder,URL:{createObjectURL(){},revokeObjectURL(){}},Blob:class{},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},
 history:{pushState:(state,title,url)=>{location.hash=url}},window:{innerWidth:1400,scrollTo(){}},
 document:{body:node(),querySelector:s=>nodes[s]??=node(),querySelectorAll:()=>[],createElement:node,addEventListener(){}}})
const files=[...fs.readFileSync(path.join(__dirname,'index.html'),'utf8').matchAll(/<script defer src="([^"?]+)/g)].map(m=>m[1])
vm.runInContext(files.map(f=>fs.readFileSync(path.join(__dirname,f),'utf8')).join('\n;\n')+'\n;('+checks+')()',browser,{filename:'soc-atlas'})

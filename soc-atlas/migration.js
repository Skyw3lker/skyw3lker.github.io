'use strict'
// What each target offers. Rules convert by themselves only when the target has a match for all they use.
const targets={
 'Microsoft Sentinel':{language:'KQL',blocks:true,learns:false,flows:'no',
  becomes:['Analytics rules','KQL functions','Watchlists','ASIM parsers','Data connectors and the Azure Monitor agent','Hunting queries','Incidents','Workbooks'],
  load:'Repositories with templates for rules and watchlists. Collection rules for the log sources.',size:'Data volume per day decides the price tier.',team:['Detection engineer with KQL','Azure platform engineer','SOC lead for the parallel run']},
 'Splunk ES':{language:'SPL',blocks:true,learns:true,flows:'review',
  becomes:['Correlation searches','Macros','Lookups','Field extractions on the Common Information Model','Forwarders and technology add-ons','Saved searches','Notable events','Dashboards'],
  load:'Apps and add-ons through the deployment server.',size:'Data volume per day. On own servers also indexers for the highest event rate.',team:['Detection engineer with SPL','Splunk administrator','SOC lead for the parallel run']},
 'Palo Alto XSIAM':{language:'XQL',blocks:false,learns:false,flows:'yes',
  becomes:['Correlation rules','No direct match. The logic moves into each rule','Lookup datasets','Parsing rules on the Cortex data model','Broker VM and native data sources','Saved queries','Incidents','Dashboards'],
  load:'Content packs for rules and parsers. A Broker VM for the log sources.',size:'Data volume per day.',team:['Detection engineer with XQL','Cortex administrator','SOC lead for the parallel run']},
 'Google SecOps (Chronicle)':{language:'YARA-L',blocks:false,learns:true,flows:'no',
  becomes:['YARA-L rules','No direct match. The logic moves into each rule','Reference lists and data tables','Parsers for the Unified Data Model','Feeds and forwarders','Saved searches','Cases','Dashboards'],
  load:'Rule and parser import. Feeds or forwarders for the log sources.',size:'Contract price by data volume.',team:['Detection engineer with YARA-L','Google Cloud engineer','SOC lead for the parallel run']}
}
const bands=['Easy','Medium','Complex','Not transferable']
const bandText=['Converts by itself','Converts, then needs a review','Needs a rewrite','Needs a new design on the target']
const learned=['Scanners','Backup targets'],flowRules=['T1071','T1041'] // sets that rules fill by themselves, rules on network flows
const fromQRadar=c=>c.rules.length>0&&c.sources.some(s=>s.destination==='IBM QRadar')
const sentence=s=>s[0].toUpperCase()+s.slice(1)
function transfer(c,name){
 const t=targets[name],a=assessment(c)
 const shared=block=>c.rules.filter(r=>needOf(r)[1]===block).length>2
 const rows=a.rules.map(x=>{
  const [,block,set]=needOf(x.r),why=[]
  if(block&&!t.blocks&&shared(block))why.push('building block "'+block+'" has no match')
  if(learned.includes(set)&&!t.learns)why.push('rules fill the set "'+set+'", which needs a playbook here')
  if(flowRules.includes(x.r.tech)&&t.flows==='review')why.push('needs network flows from an add-on')
  if(x.state!=='Covered')why.push('not proven on the source SIEM')
  const lost=flowRules.includes(x.r.tech)&&t.flows==='no'
  return {...x,band:lost?3:Math.min(why.length,2),why:sentence(lost?'needs network flows that this target does not collect itself':why.join(', ')||'all parts have a match')}
 })
 const count=i=>rows.filter(x=>x.band===i).length,ready=Math.round(100*(count(0)+count(1)/2)/rows.length),work=count(1)+2*count(2)+3*count(3)
 return {name,t,rows,count,ready,complexity:ready>=70?'Low':ready>=50?'Medium':'High',effort:work>30?'Extra large':work>18?'Large':work>8?'Medium':'Small'}
}
const compareTargets=c=>Object.keys(targets).map(k=>transfer(c,k)).sort((x,y)=>y.ready-x.ready)
function inventoryOf(c){
 const used=i=>new Set(c.rules.map(r=>needOf(r)[i]).filter(Boolean)),sets=[...used(2)],empty=sets.filter(x=>!setSize(c,x)).length
 return [['Detection rules',c.rules.length],['Building blocks',used(1).size],['Reference sets',sets.length+(empty?' ('+empty+' empty)':'')],['Parsed fields',used(3).size],['Log sources',c.sources.length],['Saved searches','Not counted yet'],['Offenses',c.tickets.length],['Dashboards and reports','Not counted yet']]
}
function exportGates(c){
 const e=engineHealth(c),silent=c.sources.filter(s=>A.health(c,s)!=='Reporting').length,off=c.rules.filter(r=>!r.enabled).length
 return [...(e?.disk[1]>=80?[['Free disk space',e.disk[0]+' is '+e.disk[1]+'% full. An export needs room.']]:[]),...(e?.behind?[['Stable database','Replication is '+e.behind+' h behind. An export could miss recent changes.']]:[]),
  ['Backup of the configuration','The source SIEM must be restorable before the first export.'],['Approval by the owners','Decide what retires instead of moving: '+plural(silent,'log source','log sources')+' without events and '+plural(off,'rule that is','rules that are')+' switched off.']]
}
const phases=[['Prepare','Small','Clear the gates and take a backup','A test export is complete'],['Export and list','Small','Export every content class and sort it by effort','The list is complete'],['Reduce','Small','Retire what nobody needs','The owners have approved the list'],['Connect log sources','Medium','Move the largest and most important sources first','The main sources arrive with the right fields'],
 ['Convert rules','Large','Easy rules first, then reviews, rewrites and new designs','Each rule has passed a test event'],['Run both SIEMs','Medium','Compare alerts and reports side by side','The SOC lead has signed the comparison'],['Switch over','Small','Point the log sources to the new SIEM and keep the old one for reading','The old SIEM is switched off after the retention time']]
function migrationPage(c,tab){
 if(!fromQRadar(c))return `<section class="notice"><div><strong>Migration planning starts from IBM QRadar</strong><p>${esc(c.name)} has no rules on IBM QRadar. The plan for other source platforms is not part of the product yet.</p></div>${btn('Open a QRadar customer',()=>{go('ops',data.clients[0]);filter.compare=tab;render()})}</section>`
 const all=compareTargets(c),x=all.find(y=>y.name===filter.target)||all[0]
 const pick=panel('Target SIEM',table(['Target','Language','Readiness','Easy','Review','Rewrite','New design','Complexity','Effort'],all.map(y=>[btn(y.name+(y===x?' ✓':''),()=>{filter.target=y.name;filter.state='All statuses';filter.page=1;render()},'link'),y.t.language,y.ready+'%'+bar(y.ready,100),...[0,1,2,3].map(y.count),pill(y.complexity+' complexity'),y.effort])),'<b>Effort is a size class</b>')
 if(tab==='Transfer')return pick+grid('Rules on '+x.name,['Rule','Technique','Class','What happens','Reason'],x.rows.map(r=>({text:r.r.name+' '+r.r.tech+' '+r.why,state:bands[r.band],cells:[btn(esc(r.r.name),()=>ruleDetail(c,r.r),'link'),r.r.tech,pill(bands[r.band]),bandText[r.band],esc(r.why)]})),btn('Export CSV',()=>sheet('transfer',[['Rule','Technique','Class','Reason'],...x.rows.map(r=>[r.r.name,r.r.tech,bands[r.band],r.why])]),'','export'))+
  '<p>Readiness counts an easy rule fully and a reviewed rule half. It rates the rules only. Parsers, sizing and operations also decide which target fits.</p>'
 return pick+panel('Before the export',table(['Gate','Reason'],exportGates(c).map(r=>r.map(esc))))+
  panel('What the content becomes on '+x.name,table(['Content on QRadar','Count','Becomes'],inventoryOf(c).map(([k,n],i)=>[k,n,x.t.becomes[i]])))+
  panel('Phases',table(['Phase','Effort','Work','Done when'],phases.map(([k,...rest],i)=>[(i+1)+'. '+k,...rest])))+
  panel('Import, sizing and team',facts([['Import',x.t.load],['Sizing',x.t.size],['Roles',x.t.team.join(', ')],['Duration','Not stated. It needs figures from earlier projects, so the plan gives a size class only.']]))
}

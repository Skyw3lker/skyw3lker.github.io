'use strict'
// One worksheet per visible table. All data is written as text, never as formulas.
let gridRecords=[]
function spreadsheet(){
 const tables=[...document.querySelectorAll('main table')].map(t=>{
   const grid=t.closest('section')?.querySelector('#query')
   if(grid)return gridRecords
   return [...t.rows].map(row=>[...row.cells].map(td=>td.innerText))
 })
 if(view==='mitre')tables.push([['ID','Name','Assessment'],...assessmentReport(client()).techniques.map(x=>[x.id,x.name,x.state])])
 if(!tables.length)tables.push([['Workspace','Summary'],[document.title,$('main').innerText]])
 const ns='http://schemas.openxmlformats.org/',rels=ns+'officeDocument/2006/relationships',sheetNS=ns+'spreadsheetml/2006/main'
 const relations=body=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+body+'</Relationships>'
 const rel=(id,type,target)=>`<Relationship Id="r${id}" Type="${rels}/${type}" Target="${target}"/>`
 const type=(part,kind)=>`<Override PartName="/xl/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${kind}+xml"/>`
 const files={
  '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+type('workbook','sheet.main')+tables.map((_,i)=>type('worksheets/t'+i,'worksheet')).join('')+'</Types>',
  '_rels/.rels':relations(rel(1,'officeDocument','xl/workbook.xml')),
  'xl/workbook.xml':`<workbook xmlns="${sheetNS}" xmlns:r="${rels}"><sheets>${tables.map((_,i)=>`<sheet name="Table ${i+1}" sheetId="${i+1}" r:id="r${i}"/>`).join('')}</sheets></workbook>`,
  'xl/_rels/workbook.xml.rels':relations(tables.map((_,i)=>rel(i,'worksheet','worksheets/t'+i+'.xml')).join(''))
 }
 tables.forEach((rows,i)=>{
   files['xl/worksheets/t'+i+'.xml']=`<worksheet xmlns="${sheetNS}"><cols><col min="1" max="20" width="26" customWidth="1"/></cols><sheetData>${rows.map(row=>'<row>'+row.map(v=>'<c t="inlineStr"><is><t>'+esc(v).replace(/[\x00-\x08\x0b-\x1f]/g,' ')+'</t></is></c>').join('')+'</row>').join('')}</sheetData></worksheet>`
 })
 const parts=[],directory=[],u=n=>[n&255,n>>>8&255],d=n=>[...u(n),...u(n>>>16)],enc=new TextEncoder()
 let offset=0
 for(const [path,xml] of Object.entries(files)){
   const name=enc.encode(path),bytes=enc.encode(xml)
   let crc=-1
   for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
   const meta=[...u(20),...d(0),...u(0),...u(33),...d(~crc),...d(bytes.length),...d(bytes.length),...u(name.length),...u(0)]
   const head=new Uint8Array([...d(0x04034b50),...meta,...name])
   directory.push(...d(0x02014b50),...u(20),...meta,...d(0),...u(0),...d(0),...d(offset),...name)
   parts.push(head,bytes);offset+=head.length+bytes.length
 }
 const count=Object.keys(files).length
 parts.push(new Uint8Array([...directory,...d(0x06054b50),...d(0),...u(count),...u(count),...d(directory.length),...d(offset),...u(0)]))
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(parts,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
 a.download='atlas-'+view+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function textCell(v){
 const el=document.createElement('template')
 el.innerHTML=String(v)
 return el.content.textContent
}

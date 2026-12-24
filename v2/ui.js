const paths=[
'M3 3h7v8H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 15h7v6H3z',
'M12 12C9 7 8 5 6 5 2 5 0 19 5 19 9 19 14 5 17 5 22 5 24 19 19 19 16 19 14 15 12 12',
'M4 7h16l1 14H3L4 7 M8 9V6a4 4 0 0 1 8 0v3',
'M3 20V4 M3 20h18 M7 16l4-6 4 3 6-9',
'M12 4H4v16h16v-8 M9 15l1-4 9-9 3 3-9 9z']
function icon(i){return strokeIcon(paths[i])}
const glyphs={
 bell:'M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3z M10 20q2 3 4 0',
 refresh:'M20 10a8 8 0 1 0 0 5 M20 4v6h-6',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
 external:'M6 18 18 6M7 6h11v11',
 close:'M6 6l12 12M18 6 6 18',
 more:'M5 12h.1M12 12h.1M19 12h.1',
 right:'M4 12h16m-6-6 6 6-6 6',
 left:'M15 6l-6 6 6 6'
}
function glyph(name){return strokeIcon(glyphs[name])}
function journal(){
 return '<div class=tools><input type=search placeholder="Buscar anotação" aria-label="Buscar anotação" oninput="findRows(this.value)"><select aria-label="Tipo de anotação" id=journalType onchange="findRows(this.previousElementSibling.value)"><option value="">Todos os tipos</option><option value=lesson>Aprendizados</option><option value=action>Operação</option></select></div><p class=emptySearch hidden>Nenhuma anotação corresponde aos filtros.</p>'+days.slice().reverse().map(({d})=>{
 const short=d.slice(8)+'/'+d.slice(5,7)
 const entries=[...(notes[d]||[]),...(notes.aprendizados||[]).filter(r=>r[0].startsWith(short)).map(([h,s])=>[h.slice(-5),s,true])].sort(([a],[b])=>b.localeCompare(a))
 return '<article class=journal><h3>'+short+' · '+entries.length+' registros</h3>'+entries.map(([h,s,lesson],i)=>{
 s=moedaPainel.text(s)
 const same=i>0&&entries[i-1][0]===h&&!!entries[i-1][2]===!!lesson
 const caption=lesson?'Aprendizado':'Operação'
 const decision=s.match(/(CA[\d-]+) - (LEVA \d+).*?decisão de \d\d:\d\d \(([^)]+)\)/i)
 const action=decision||s.match(/(CA[\d-]+) - (LEVA \d+).*?\d\d\/\d\d (.{2,85}?) — /i)
 const title=action?action[1]+' · '+action[2]+' · '+action[3]:null
 const detail=title?s.split(/ — (?:depois da mudança: )?/).slice(1).join(' — '):s
 const lead=detail.split(/\.\s/)[0]
 const preview=lead.length>155?lead.slice(0,150).replace(/\s+\S*$/,'')+'…':lead
 const body=(title?'<h4>'+esc(title)+'</h4>':'')+(s.length>155||title?'<details><summary>'+esc(preview||'Ver registro')+'</summary><p>'+esc(s)+'</p></details>':'<p>'+esc(s)+'</p>')
 return '<div class="entry '+(same?'repeated':'')+'" data-type='+(lesson?"lesson":"action")+'><time>'+esc(h)+'</time><div><small>'+caption+'</small>'+body+'</div></div>'
 }).join('')+(entries.length?'':'<p>Nenhuma anotação neste dia.</p>')+'</article>'
 }).join('')
}
let showSpent=false,showProfit=false
function matchesMetrics(r,profit,spent){
 return (!profit||r?.lucro>0)&&(!spent||r?.gasto>0)
}
function findRows(v){
 if(page===4){
 const normalize=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()
 const term=normalize(v),type=$("#journalType").value
 let count=0
 for(const section of document.querySelectorAll(".journal")){
 let visible=0,lastKey=""
 for(const row of section.querySelectorAll(".entry")){
 row.hidden=Boolean(type&&row.dataset.type!==type)||!normalize(row.textContent).includes(term)
 if(!row.hidden){const key=row.dataset.type+row.querySelector("time").textContent;row.classList.toggle("repeated",lastKey===key);lastKey=key;visible++}
 }
 count+=visible
 const title=section.querySelector("h3");title.textContent=title.textContent.split(" · ")[0]+" · "+visible+" registros"
 section.hidden=Boolean(term||type)&&!visible
 }
 $(".emptySearch").hidden=Boolean(count||(!term&&!type))
 return
 }
 const q=v.trim().toLowerCase(),status=$('#statusFilter')?.value||''
 if(page===2)return filterOrderGroups(q)
 if(page===1){gridView.q=v;gridView.status=status}
 document.querySelectorAll('#view tbody tr:has(td),.entry').forEach(row=>row.hidden=!(row.textContent.toLowerCase()+' '+(row.dataset.search||'')).includes(q)||(status&&row.querySelector('.state,.badge')?.textContent!==status)||(page===1&&!matchesMetrics(groups[+row.dataset.index],showProfit,showSpent))||(page===1&&!!gridView.moeda&&row.dataset.moeda!==gridView.moeda)||(page===1&&level===1&&!!gridView.idade&&row.dataset.idade!==gridView.idade))
 const t=$('#view table');if(t){const count=t.querySelectorAll('tbody tr:not([hidden]):has(td)').length;($(".gridContext small")||$(".tools small")).textContent=page===1?count+(count===groups.length?'':' de '+groups.length)+' '+levels[level].toLowerCase():count+' registros';$('.emptySearch').hidden=!!count;if(page===1)sumVisible(t)}
}
function syncMobileMetric(t,idx){
 const swap=idx>4&&idx!==6
 const style=document.getElementById('metricStyle')||document.createElement('style')
 style.id='metricStyle'
 if(!style.isConnected)document.head.append(style)
 style.textContent=swap?`@media(max-width:950px){
 body #view table.objects tr>:is(td,th):nth-child(5){display:none!important}
 body #view table.objects tr>:is(td,th):nth-child(${idx+1}){display:block!important;white-space:normal;overflow-wrap:anywhere}
 }`:''
}
function orderBy(el){
 const idx=el.cellIndex,t=el.closest('table'),dir=el.dataset.dir==='-1'?1:-1
 t.querySelectorAll('th').forEach(c=>{delete c.dataset.dir;c.removeAttribute('aria-sort')})
 el.setAttribute('aria-sort',dir===1?'ascending':'descending')
 el.dataset.dir=dir
 if(page===1){gridView.sort=idx;gridView.dir=dir}
 const rows=Array.from(t.tBodies[0].rows).filter(row=>row.cells[0]?.tagName==='TD')
 const values=new Map(rows.map(row=>{
  const text=(row.cells[idx].querySelector('small')&&idx===21?row.cells[idx].firstChild.textContent:row.cells[idx].textContent).trim()
  if(!idx)return [row,row.querySelector('.objectTitle')?.textContent||text]
  if(!text||/^[—–-]$/.test(text))return [row,null]
  const n=Number(text.replace(/−/g,'-').replace(/(?:USD|BRL|US|R|[$%×\s])/g,'').replaceAll('.','').replace(',','.'))
  return [row,Number.isFinite(n)?n:text]
 }))
 rows.sort((a,b)=>{
  const x=values.get(a),y=values.get(b)
  if(x==null||y==null)return Number(x==null)-Number(y==null)
  if(page===1&&idx===1){
   const currency=row=>row.cells[1].textContent.startsWith('R$')?0:1
   const group=currency(a)-currency(b)
   if(group)return group
  }
  return dir*(typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'pt-BR',{numeric:true}))
 })
 const fragment=document.createDocumentFragment()
 rows.forEach(r=>fragment.append(r))
 t.tBodies[0].append(fragment)
 if(page===1){sortPreference={sort:idx,dir};syncMobileMetric(t,idx);if($('.sortMenu'))$('.sortMenu').value=idx+','+dir;fitCampaignRows();replaceRoute()}
 t.closest('.scroll').scrollTop=0
}
function decorate(){
 const t=$('#view table')
 if(!t)return
 t.closest('.scroll').insertAdjacentHTML('afterend','<p class=emptySearch hidden>Nenhum resultado. Altere a busca ou os filtros.</p>')
 t.closest('.scroll').before(Object.assign(document.createElement('div'),{className:'tools',innerHTML:'<input type=search aria-label="Pesquisar na tabela" placeholder="Pesquisar na tabela" oninput="findRows(this.value)"><small>'+ (t.rows.length-1)+' registros</small>'}))
 if(page===1){
 const states=[...new Set([...t.querySelectorAll('.badge')].map(x=>x.textContent))]
 $('.tools input').insertAdjacentHTML('afterend','<select id=statusFilter aria-label="Status" onchange="findRows(document.querySelector(\'.tools input\').value)"><option value="">Status</option>'+states.map(s=>'<option value="'+esc(s)+'">'+(s==='Ativa'?'Só entregando':esc(s))+'</option>').join('')+'</select>')
 }
 const cols=[...t.rows[0].cells]
 const rows=[...t.tBodies[0].rows].slice(1)
 cols.forEach((c,i)=>{
 if(page!==2){
 c.tabIndex=0;c.onclick=()=>orderBy(c);c.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&e.target===c){e.preventDefault();orderBy(c)}}

 }
 if(c.textContent==='Lucro')rows.forEach((row,j)=>{
 const value=groups[j]?.lucro
 if(value)row.cells[i].classList.add(value<0?'neg':'pos')
 })
 })
 if(page===3)for(const row of rows){
  const cell=row.cells[3],v=Number(cell.textContent)
  if(v)cell.innerHTML='<span class="gapTag '+(v>0?'over':'under')+'">'+esc(cell.textContent)+'</span>'
 }
 t.className=['','objects','orders','compare'][page]
 if(page===2){
 const input=$(".tools input");input.placeholder="Buscar pedido ou campanha";input.setAttribute("aria-label","Buscar grupos de pedidos")
 rows.forEach((row,i)=>{
 row.classList.toggle("continuation",i>0&&listedOrders[i-1].group===listedOrders[i].group)
 row.onclick=e=>{if(!e.target.closest("button")&&!getSelection().toString())showOrder(listedOrders[i].group)}
 })
 }
 if(page===1){
 const btn=document.createElement('button')
 btn.className='config'
 btn.innerHTML=strokeIcon('M3 4h18v16H3z M9 4v16 M15 4v16')+'Colunas'
 btn.onclick=()=>chooseColumns(t)
 $('.tools').append(btn)
 const cost=document.createElement('label')
 cost.className='spent'
 cost.innerHTML='<input id=spent type=checkbox '+(showSpent?'checked':'')+'>Com gasto'
 const filters=document.createElement("div")
 filters.className="quickFilters"
 const positive=document.createElement("label")
 positive.className="spent"
 positive.innerHTML=`<input id=profitOnly type=checkbox ${showProfit?"checked":""}>Com lucro`
 filters.append(cost,positive)
 $(".tools small").before(filters)
 $("#profitOnly").onchange=()=>{
 showProfit=$("#profitOnly").checked
 replaceRoute()
 findRows($(".tools input").value)
 }
 $('#spent').onchange=()=>{showSpent=$('#spent').checked;replaceRoute();findRows($('.tools input').value)}
 rows.forEach((row,i)=>row.dataset.index=i)
 gridTools(t,rows,cols)
 }
}
function breakdown(){
 const m=new Map()
 for(const d of days)for(const c of d.campanhas){
 const name=c.leva||'Outras'
 if(!m.has(name))m.set(name,[])
 m.get(name).push(c)
 }
 const entries=[...m].map(([n,arr])=>[n,totals(arr)]).filter(([,t])=>t.gasto||t.vendas)
 return '<div class=split>'+[['Gasto por leva','gasto'],['Receita por leva','fat']].map(([title,k])=>{
 const sum=entries.reduce((s,[,t])=>s+t[k],0)
 return '<article><h3>'+title+'</h3>'+entries.sort((a,b)=>b[1][k]-a[1][k]).slice(0,6).map(([n,t])=>'<div class=rank><span>'+esc(n)+'</span><span>'+cash(t[k])+'</span></div><div class=track><div style="width:'+(sum?100*t[k]/sum:0)+'%"></div></div>').join('')+'</article>'
 }).join('')+'</div>'
}
function compareSummary(){
 const covered=groups.filter(r=>r.pixel!=null),pixel=covered.reduce((a,r)=>a+r.pixel,0),front=covered.reduce((a,r)=>a+r.vendas-r.up_v,0)
 return covered.length?'<section class=mini>'+[['Pixel',pixel],['Fronts',front],['Diferença',(pixel>front?'+':'')+(pixel-front)],['Campanhas com pixel',covered.length+' / '+groups.length]].map(([k,v])=>'<article><small>'+k+'</small><b>'+v+'</b></article>').join('')+'</section>':'<p>Sem cobertura do pixel neste período.</p>'
}
function compactName(r){
 const ca=r.conta?.match(/CA[\d-]+/)?.[0]||r.conta
 const leva=r.campanha?.match(/LEVA\s*\d+|VENCEDORES|AQUECIMENTO/i)?.[0]
 if(!leva)return esc(r.campanha)
 return '<span class=wideName>'+esc(r.campanha)+'</span><span class=shortName>'+esc(ca)+' / '+esc(leva.replace(/LEVA\s*/i,'L').replace(/VENCEDORES/i,'Venc.').replace(/AQUECIMENTO/i,'Aquec.'))+'<small>'+esc(r.estrutura)+' '+esc((r.campanha.match(/\d\d\/\d\d/)||[''])[0])+'</small></span>'
}
// Mantém os valores da V1 para anúncios com detalhamento. Distribui somente
// o saldo de gasto e de imposto dos demais na proporção do gasto Meta em BRT.
function adRows(d){
 const noSpend=$('#user').value==='David'&&d.resumo.gasto>0&&!d.anuncios.some(x=>x.gasto>0)
 const ads=new Map(d.anuncios.map(a=>[a.id,noSpend?{...a,partial:true}:a]))
 const byCampaign=new Map()
 for(const [id,v] of Object.entries(d.metrics)){
 if(ads.has(id))continue
 if(!byCampaign.has(v.c))byCampaign.set(v.c,[])
 byCampaign.get(v.c).push({id,...v})
 }
 for(const c of d.campanhas){
 const extra=byCampaign.get(c.campanha_id)
 if(!extra?.length)continue
 const known=totals(d.anuncios.filter(a=>a.campanha_id===c.campanha_id))
 const native=extra.reduce((s,v)=>s+Math.round(v.native*100),0)
 const cost=Math.round((c.gasto-known.gasto)*100)
 const tax=Math.round(((c.imposto||0)-known.imposto)*100)
 const partial=cost<0||(!native&&cost!==0)||c.vendas!==known.vendas||Math.abs(c.fat-known.fat)>.05
 let paid=0,levied=0,until=0
 for(const v of extra){
 until+=Math.round(v.native*100)
 const next=Math.round(cost*until/(native||1)),fee=Math.round(tax*until/(native||1))
 const gasto=(next-paid)/100,imposto=(fee-levied)/100
 const row={id:v.id,conta:c.conta,campanha_id:v.c,campanha:c.campanha,nome:(v.ctv||'Anúncio')+' / '+v.id.slice(-6),partial,native:v.native,estimated:!partial}
 if(!partial)Object.assign(row,{gasto,imposto,lucro:r2(-gasto-imposto),fat:0,vendas:0,up_v:0,up_f:0})
 ads.set(v.id,row)
 paid=next;levied=fee
 }
 }
 return [...ads.values()]
}
function columnPrefs(){
 try{return JSON.parse(localStorage.getItem('dashV2.columns'))||['CPA','Upsells','Valor UP','ROI front','Orç. atual (moeda da conta)','ROAS líquido','CPM','CTR %','CPC','IC','CPI','Impressões','Cliques','Margem']}catch{return []}
}
function hiddenColumns(cols,hidden){
 const excluded=new Set(hidden)
 return cols.map((key,i)=>i===6||i>0&&excluded.has(key))
}
function applyColumns(t){
 const hidden=columnPrefs()
 const cols=[...t.rows[0].cells].map(x=>x.textContent)
 const selected=hiddenColumns(cols,hidden)
 for(const row of t.rows)for(const cell of row.cells){
 const inactive=selected[cell.cellIndex]||cell.cellIndex===1&&!t.classList.contains('hasBudget')
 if(cell.hidden!==inactive)cell.hidden=inactive
 }
}
function chooseColumns(t){
 const drawer=$('#drawer')
 const cols=[...t.rows[0].cells].slice(1)
 drawer.innerHTML='<form method=dialog><button>Fechar '+glyph('close')+'</button></form><h2 id=drawerTitle>Colunas da Meta</h2><div class=presets><button data-set=profit>Lucro</button><button data-set=traffic>Tráfego</button><button data-set=up>Upsell</button></div><input id=columnSearch type=search placeholder="Buscar métrica" aria-label="Buscar métrica"><div class=preferences>'+cols.map((c,i)=>'<label><input type=checkbox data-col="'+i+'" '+(c.hidden?'':'checked')+'>'+esc(c.textContent)+'</label>').join('')+'</div><div class=columnActions><button id=restore>Mostrar todas</button><button id=apply>Aplicar</button></div>'

 const boxes=[...drawer.querySelectorAll(".preferences input")]
 boxes[5].disabled=true
 if(!t.classList.contains('hasBudget')){boxes[0].disabled=true;boxes[0].parentElement.style.display='none'}
 const presets={profit:[0,1,2,3,4,6,7,19],traffic:[0,1,2,3,12,13,14,15,16,17,18],up:[0,1,2,4,6,8,9,10]}
 const search=$("#columnSearch")
 search.oninput=()=>boxes.forEach(box=>box.parentElement.hidden=!box.parentElement.textContent.toLowerCase().includes(search.value.trim().toLowerCase()))
 function count(){
 const n=boxes.filter(b=>!b.disabled&&b.checked).length
 $("#apply").textContent="Aplicar ("+n+")"
 $("#apply").disabled=!n
 }
 function choose(set){
 search.value=""
 search.oninput()
 boxes.forEach((box,i)=>box.checked=!box.disabled&&(!set||set.includes(i)))
 count()
 }
 drawer.querySelectorAll("[data-set]").forEach(button=>button.onclick=()=>choose(presets[button.dataset.set]))
 for(const box of boxes)box.onchange=count
 $("#restore").onclick=()=>choose(null)
 count()
 $('#apply').onclick=()=>{
 const list=[...drawer.querySelectorAll('.preferences input:not(:checked):not(:disabled)')].map(el=>cols[+el.dataset.col].textContent)
 try{localStorage.setItem('dashV2.columns',JSON.stringify(list))}catch{}
 applyColumns(t)
 fitCampaignRows()
 drawer.close()
 }
 drawer.showModal()
}

let pixelMode='Com atividade'
function comparePage(){
 // Only compare campaigns with a matching pixel feed on every active day.
 const gaps=new Set()
 for(const day of days){
  const ids=new Set(Object.values(day.metrics).map(x=>x.c))
  for(const row of day.campanhas){
   if((row.gasto||row.vendas||row.up_v)&&!ids.has(row.campanha_id))gaps.add(row.campanha_id)
  }
 }
 for(const row of groups)if(gaps.has(row.campanha_id))row.pixel=null
 const covered=groups.filter(x=>x.pixel!=null)
 const active=groups.filter(x=>x.pixel||x.vendas)
 const diff=r=>r.pixel-(r.vendas-r.up_v)
 const list=pixelMode==='Todas'?groups:pixelMode==='Divergências'?covered.filter(diff):active
 const tabs=['Com atividade','Divergências','Todas'].map(k=>'<button data-mode="'+k+'" class="'+(pixelMode===k?'on':'')+'" onclick="pixelMode=this.dataset.mode;render()">'+k+'</button>').join('')

 const over=covered.reduce((sum,r)=>sum+Math.max(diff(r),0),0)
 const under=covered.reduce((sum,r)=>sum+Math.max(-diff(r),0),0)
 const missingFronts=groups.filter(r=>r.pixel==null).reduce((sum,r)=>sum+r.vendas-r.up_v,0)
 const desc=covered.length?`<div class="pixelNote"><div><strong>${over}</strong> a mais no pixel</div><div><strong>${under}</strong> a menos no pixel</div></div><details class="help pixelHelp"><summary>Como comparar${missingFronts?" · "+missingFronts+" fronts fora do cálculo":""}</summary><p>O saldo é a soma das diferenças por campanha entre compras no pixel e fronts da UTMify. O pixel pode contar upsells. Só entram campanhas com dados da Meta em todos os dias com gasto ou vendas. O traço indica cobertura ausente ou parcial.</p></details>`:""
 return compareSummary()+desc+'<div class=tabs>'+tabs+'</div>'+table('Campanha|Pixel|Fronts|Diferença|Upsells',list.slice().sort((a,b)=>(b.pixel==null?-1:Math.abs(diff(b)))-(a.pixel==null?-1:Math.abs(diff(a)))||b.vendas-a.vendas).map(r=>[compactName(r),r.pixel??'—',r.vendas-r.up_v,r.pixel==null?'—':(diff(r)>0?'+':'')+diff(r),r.up_v]))
}

function sumVisible(t){
 const list=[...t.tBodies[0].rows].slice(1).filter(el=>!el.hidden).map(el=>groups[+el.dataset.index])
 const rows=totals(list)
 const noFilter=!showSpent&&!showProfit&&!account&&!campaign&&!kind&&!filterAccount&&!$('.tools input').value&&!$('#statusFilter')?.value
 const official=totals(source.map(x=>x.resumo))
 const v=rows
 const full=list.length>0&&list.every(x=>!x.partial&&x.gasto!=null)
 const mismatch=['gasto','fat','lucro','vendas'].some(k=>Math.abs(rows[k]-official[k])>.005)
 const note=$('#reconcile')
 if(note){
 t.closest('.scroll').after(note)
 const issues=[['gasto','gasto'],['fat','receita'],['lucro','lucro']].filter(([k])=>Math.abs(official[k]-rows[k])>.005).map(([k,n])=>n+' '+cash(official[k]-rows[k]))
 if(official.vendas!==rows.vendas)issues.push((official.vendas-rows.vendas)+' vendas')
 note.hidden=!noFilter||(!issues.length&&full)
 const small=full&&Math.abs(official.fat-rows.fat)<.1&&Math.abs(official.gasto-rows.gasto)<.1&&Math.abs(official.lucro-rows.lucro)<.1
 note.innerHTML='<summary>Resumo geral · Gasto '+cash(official.gasto)+' · Receita '+cash(official.fat)+' · Lucro '+signed(official.lucro)+'</summary><p>'+(small?'Diferenças de centavos podem decorrer do arredondamento das linhas. ':'O resumo inclui dados sem atribuição completa neste nível. ')+(full?'Resumo menos linhas — '+issues.join(', '):'O traço indica que a fonte não informou o custo de todas as linhas.')+'</p>'
 }
 const sum=k=>list.every(x=>x[k]!=null)?list.reduce((n,r)=>n+r[k],0):null
 const imp=sum('imp'),click=sum('click'),ic=sum('ic')
 const values=[(!full?'Cobertura parcial':noFilter?mismatch?'Soma visível':'Total':'Total filtrado')+' ('+list.length+')',full?signed(v.lucro):'—',full&&v.roi!=null?multiple(v.roi):'—',full?cash(v.gasto):'—',v.vendas,cash(v.fat),'—',full?cash(v.cpa):'—',v.up_v,cash(v.up_f),full&&v.gasto?multiple((v.fat-v.up_f)/v.gasto):'—','—',full?multiple(v.roi):'—',imp&&full?cash(v.gasto*1000/imp):'—',imp?num(100*click/imp):'—',click&&full?cash(v.gasto/click):'—',ic??'—',ic&&full?cash(v.gasto/ic):'—',imp??'—',click??'—',v.fat&&full?num(100*v.lucro/v.fat)+'%':'—']
 const budgetValue=values.splice(11,1)[0]
 values.splice(1,0,budgetValue)
 ;[values[6],values[7]]=[values[7],values[6]]
 const daily=level===1?activeBudget(list):null
 if(daily){values[1]=daily.value;values.push('—')}
 const footer=t.tFoot||t.createTFoot()
 footer.innerHTML='<tr>'+values.map(x=>'<td>'+x+'</td>').join('')+'</tr>'
 if(daily)footer.rows[0].cells[1].title=daily.title
 footer.rows[0].cells[2].className=full?amountTone(v.lucro):''
 footer.rows[0].cells[3].className=full?amountTone(v.roi,'roi'):''
 footer.hidden=!list.length
 applyColumns(t)
 fitCampaignRows()
}

function fitCampaignRows(){
 const table=$(".objects")
 if(!table?.tFoot)return
 const box=table.closest(".scroll")
 box.style.height=""
 table.classList.remove("compactAmounts")
 const first=table.rows[0].cells
 if(innerWidth<=430&&first[4]&&!first[4].hidden){
 const needed=[...first].slice(0,5).reduce((sum,c)=>sum+c.getBoundingClientRect().width,0)
 table.classList.toggle("compactAmounts",needed>box.clientWidth-3)
 }
 box.style.maxHeight=Math.max(290,innerHeight-(box.getBoundingClientRect().top+scrollY)-30)+'px'
 const bounds=box.getBoundingClientRect()
 const chrome=bounds.height-box.clientHeight
 const footer=table.tFoot.getBoundingClientRect().height
 box.style.scrollPaddingBlock=table.rows[0].offsetHeight+"px "+(footer+8)+"px"
 let height=table.rows[0].getBoundingClientRect().height+footer+chrome
 for(const row of [...table.tBodies[0].rows].slice(1)){
  if(row.hidden)continue
  const next=height+row.getBoundingClientRect().height
  if(next>bounds.height+0.5)break
  height=next
 }
 if(height>180&&height<bounds.height-1)box.style.height=Math.ceil(height)+"px"
}
window.addEventListener("resize",fitCampaignRows)

function adDetail(index){
 const row=groups[index]
 if(!row||level!==3)return
 const drawer=$("#drawer")
 const source=row.partial?"O detalhamento do custo não está disponível para todo o período.":row.estimated?"Gasto e imposto incluem rateio do saldo da campanha pelo gasto da Meta.":"Valores publicados no detalhamento dos anúncios."
 const stats=[["Lucro",signed(row.lucro)],["ROI",multiple(row.roi)],["Gasto",cash(row.gasto)],["Receita",cash(row.fat)],["Fronts",row.vendas-row.up_v],["Upsells",row.up_v],["Valor de upsell",cash(row.up_f)],["CPA",cash(row.cpa)],["Cliques",row.click],["Compras no pixel",row.pixel]]
 drawer.innerHTML=`<form method="dialog"><button>Fechar ${glyph('close')}</button></form>
 <h2 id="drawerTitle">${esc(row.nome)}</h2>
 <p>${esc(row.conta)}</p><h3>${esc(row.campanha)}</h3>
 <small>${esc($("#info").textContent)} / ${include?"Com upsell":"Sem upsell"}</small>
 <div class="cellStats">${stats.map(([label,v])=>`<div><small>${label}</small><b>${esc(v)}</b></div>`).join("")}</div>
 <p>${source}</p><details class="help"><summary>Identificadores da Meta</summary>
 <p>Campanha ${esc(row.campanha_id)}</p><p>Conjunto ${esc(row.sets.filter(Boolean).join(", ")||"—")}</p><p>Anúncio ${esc(row.id)}</p></details>`
 drawer.showModal()
}

const paths=[
'M3 3h7v8H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 15h7v6H3z',
'M12 12C9 7 8 5 6 5 2 5 0 19 5 19 9 19 14 5 17 5 22 5 24 19 19 19 16 19 14 15 12 12',
'M4 7h16l1 14H3L4 7 M8 9V6a4 4 0 0 1 8 0v3',
'M3 20V4 M3 20h18 M7 16l4-6 4 3 6-9',
'M12 4H4v16h16v-8 M9 15l1-4 9-9 3 3-9 9z']
function icon(i){return '<svg class=icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7"><path d="'+paths[i]+'"/></svg>'}
function journal(){
 return '<div class=tools><input type=search placeholder="Buscar anotação" oninput="findRows(this.value)"></div>'+days.slice().reverse().map(({d})=>{
 const short=d.slice(8)+'/'+d.slice(5,7)
 const entries=[...(notes[d]||[]),...(notes.aprendizados||[]).filter(r=>r[0].startsWith(short)).map(([h,s])=>[h.slice(-5),s,true])].sort(([a],[b])=>b.localeCompare(a))
 return '<article class=journal><h3>'+short+' / Operação David</h3>'+entries.map(([h,s,lesson])=>{
 const body=esc(s),caption=lesson?'Aprendizado':'Operação'
 return '<div class=entry><time>'+esc(h)+'</time><div><small>'+caption+'</small>'+(body.length>155?'<details><summary>'+esc(s.slice(0,120).replace(/\s+\S*$/,''))+'…</summary><p>'+body+'</p></details>':'<p>'+body+'</p>')+'</div></div>'
 }).join('')+(entries.length?'':'<p>Nenhuma anotação neste dia.</p>')+'</article>'
 }).join('')
}
function findRows(v){
 const q=v.trim().toLowerCase(),status=$('#statusFilter')?.value||''
 document.querySelectorAll('#view tr:has(td),.entry').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(q)||(status&&row.querySelector('.badge')?.textContent!==status))
 const t=$('#view table');if(t){const count=t.querySelectorAll('tr:not([hidden]):has(td)').length;$('.tools small').textContent=count+' registros';$('.emptySearch').hidden=!!count}
}
function orderBy(el){
 const idx=el.cellIndex,t=el.closest('table'),dir=el.dataset.dir==='-1'?1:-1
 t.querySelectorAll('th').forEach(c=>delete c.dataset.dir)
 el.dataset.dir=dir
 const getValue=r=>r.cells[idx].textContent.trim().replace(/^\$ /,'').replaceAll('.','').replace(',','.')
 const rows=[...t.rows].slice(1)
 rows.sort((a,b)=>{
 const x=getValue(a),y=getValue(b)
 if(x==='—'||y==='—')return (x==='—')-(y==='—')
 return dir*(Number.isFinite(+x)&&Number.isFinite(+y)?x-y:x.localeCompare(y,'pt-BR',{numeric:true}))
 })
 rows.forEach(r=>t.tBodies[0].append(r))
}
function decorate(){
 const t=$('#view table')
 if(!t)return
 t.closest('.scroll').insertAdjacentHTML('afterend','<p class=emptySearch hidden>Nenhum resultado. Altere a busca ou os filtros.</p>')
 t.closest('.scroll').before(Object.assign(document.createElement('div'),{className:'tools',innerHTML:'<input type=search placeholder="Pesquisar na tabela" oninput="findRows(this.value)"><small>'+ (t.rows.length-1)+' registros</small>'}))
 if(page===1){
 const states=[...new Set([...t.querySelectorAll('.badge')].map(x=>x.textContent))]
 $('.tools input').insertAdjacentHTML('afterend','<select id=statusFilter aria-label="Status" onchange="findRows(document.querySelector(\'.tools input\').value)"><option value="">Status</option>'+states.map(s=>'<option>'+esc(s)+'</option>').join('')+'</select>')
 }
 const cols=[...t.rows[0].cells]
 cols.forEach((c,i)=>{
 if(page!==2){
 c.tabIndex=0;c.onclick=()=>orderBy(c);c.onkeydown=e=>{if(e.key==='Enter')orderBy(c)}
 }
 for(let j=1;j<t.rows.length;j++){
 const td=t.rows[j].cells[i]
 td.dataset.label=c.textContent
 if(c.textContent==='Lucro'){const val=Number(td.textContent.replace('$ ','').replaceAll('.','').replace(',','.'));if(Number.isFinite(val))td.classList.add((c.textContent==='ROI'?val<1.5:val<0)?'neg':val===0?'zero':'pos')}
 }
 })
 t.className=['','objects','orders','compare'][page]
 if(page===1){
 const btn=document.createElement('button')
 btn.className='config'
 btn.textContent='Colunas'
 btn.onclick=()=>chooseColumns(t)
 $('.tools').append(btn)
 applyColumns(t)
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
 return covered.length?'<section class=mini>'+[['Pixel',pixel],['Fronts',front],['Diferença',pixel-front],['Campanhas',covered.length]].map(([k,v])=>'<article><small>'+k+'</small><b>'+v+'</b></article>').join('')+'</section>':'<p>Sem cobertura do pixel neste período.</p>'
}
function compactName(r){
 const ca=r.conta?.match(/CA[\d-]+/)?.[0]||r.conta
 const leva=r.campanha?.match(/LEVA\s*\d+|VENCEDORES|AQUECIMENTO/i)?.[0]
 if(!leva)return esc(r.campanha)
 return '<span class=wideName>'+esc(r.campanha)+'</span><span class=shortName>'+esc(ca)+' / '+esc(leva.replace(/LEVA\s*/i,'L').replace(/VENCEDORES/i,'Venc.').replace(/AQUECIMENTO/i,'Aquec.'))+'<small>'+esc(r.estrutura)+' '+esc((r.campanha.match(/\d\d\/\d\d/)||[''])[0])+'</small></span>'
}
function adRows(d){
 const ads=new Map(d.anuncios.map(a=>[a.id,a]))
 const campaigns=new Map(d.campanhas.map(c=>[c.campanha_id,c]))
 for(const [id,v] of Object.entries(d.metrics)){
 const c=campaigns.get(v.c)
 if(!c||ads.has(id))continue
 ads.set(id,{id,conta:c.conta,campanha_id:v.c,campanha:c.campanha,nome:(v.ctv||'Anúncio')+' / '+id.slice(-6),partial:true,native:v.native})
 }
 return [...ads.values()]
}

function columnPrefs(){
 try{return JSON.parse(localStorage.getItem('dashV2.columns'))||[]}catch{return []}
}
function applyColumns(t){
 const hidden=columnPrefs()
 const cols=[...t.rows[0].cells].map(x=>x.textContent)
 for(const row of t.rows)for(const cell of row.cells){
 cell.hidden=cell.cellIndex>0&&hidden.includes(cols[cell.cellIndex])
 }
}
function chooseColumns(t){
 const drawer=$('#drawer')
 const cols=[...t.rows[0].cells].slice(1)
 drawer.innerHTML='<form method=dialog><button>Fechar ×</button></form><h2>Colunas da Meta</h2><p>Escolha as métricas que quer ver neste navegador.</p><div class=preferences>'+cols.map((c,i)=>'<label><input type=checkbox data-col="'+i+'" '+(c.hidden?'':'checked')+'>'+esc(c.textContent)+'</label>').join('')+'</div><button id=restore>Mostrar todas</button><button id=apply>Aplicar</button>'
 $('#restore').onclick=()=>drawer.querySelectorAll('input').forEach(c=>c.checked=true)
 $('#apply').onclick=()=>{
 const list=[...drawer.querySelectorAll('input:not(:checked)')].map(el=>cols[+el.dataset.col].textContent)
 try{localStorage.setItem('dashV2.columns',JSON.stringify(list))}catch{}
 applyColumns(t)
 drawer.close()
 }
 drawer.showModal()
}

let pixelMode='Com atividade'
function comparePage(){
 const covered=groups.filter(x=>x.pixel!=null)
 const active=groups.filter(x=>x.pixel||x.vendas)
 const diff=r=>r.pixel-(r.vendas-r.up_v)
 const list=pixelMode==='Todas'?groups:pixelMode==='Divergências'?covered.filter(diff):active
 const tabs=['Com atividade','Divergências','Todas'].map(k=>'<button data-mode="'+k+'" class="'+(pixelMode===k?'on':'')+'" onclick="pixelMode=this.dataset.mode;render()">'+k+'</button>').join('')
 const desc=covered.length?'<p>A diferença compara o pixel com fronts nas '+covered.length+' campanhas cobertas. O pixel pode contar upsells.</p>':''
 return compareSummary()+desc+'<div class=tabs>'+tabs+'</div>'+table('Campanha|Pixel|Fronts|Diferença|Upsells',list.slice().sort((a,b)=>Math.abs(diff(b))-Math.abs(diff(a))||b.vendas-a.vendas).map(r=>[compactName(r),r.pixel??'—',r.vendas-r.up_v,r.pixel==null?'—':(diff(r)>0?'+':'')+diff(r),r.up_v]))
}

const datesBR=d=>d.split('-').reverse().join('/')
// Net values may include fractional cents after currency conversion.
function orderNet(rows){
 return r2(rows.reduce((sum,row)=>sum+row.value,0))
}
function linkedOrders(id){return allOrders.filter(x=>x.group===id&&(include||!x.up)).sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time))}
function showOrder(id){
 const list=linkedOrders(id),front=list.find(x=>!x.up),total=orderNet(list.filter(x=>x.paid))
 const drawer=$('#drawer')
 drawer.innerHTML='<form method=dialog><button aria-label="Fechar">Fechar '+glyph('close')+'</button></form><h2 id=drawerTitle>Pedido '+esc(id)+'</h2><small>Valor aprovado do grupo</small><b>'+cash(total)+'</b>'+(list.some(x=>!orders.includes(x))?'<p>Inclui pedidos vinculados fora do período selecionado.</p>':'')+list.map(r=>'<article><small>'+datesBR(r.day)+' às '+r.time+' BRT</small><h3>'+esc(r.product)+'</h3>'+badge(r.paid?'Aprovado':'Pendente')+'　'+cash(r.value)+'<p>'+(r.up?'Upsell recuperado':'Front')+' / '+esc(r.country)+'</p></article>').join('')+'<h3>Campanha de origem</h3><p>'+esc(front?.campaign||list[0].campaign)+'</p>'+(list.some(x=>x.up)?'<p>O upsell sem UTM foi vinculado ao último front aprovado do mesmo comprador nas 48 horas anteriores.</p>':'')
 drawer.showModal()
}
let orderSort=0,orderStage=""
function openOrders(mode){
 productFilter=""
 statusFilter=mode==="pending"?"Pendentes":"Aprovados"
 orderStage=mode==="pending"?"front":mode==="up"?"up":""
 navigatePage(2)
}
function orderLink(label,mode){
 if(filterAccount||kind||missing.has("orders")||(!include&&mode==="up"))return label
 return `<button class="orderLink" data-orders="${mode}" onclick="openOrders(this.dataset.orders)">${label}</button>`
}
function chooseStatus(next){
 orderStage=""
 statusFilter=next
 render()
}
function sortOrders(i){
 const search=$(".tools input")?.value
 orderSort=i
 render()
 if(search&&$(".tools input")){
  $(".tools input").value=search
  findRows(search)
 }
}
let listedOrders=[]
function filterOrderGroups(query){
 const rows=[...document.querySelectorAll(".orders tr:has(td)")]
 const selected=new Set(rows.flatMap((row,i)=>row.textContent.toLowerCase().includes(query)?[listedOrders[i].group]:[]))
 const matches=listedOrders.filter((r,i)=>{rows[i].hidden=!selected.has(r.group);return !rows[i].hidden})
 const paid=matches.filter(r=>r.paid)
 const stats=[selected.size,paid.length,cash(orderNet(paid))]
 document.querySelectorAll(".orderStrip b").forEach((el,i)=>el.textContent=stats[i])
 $(".tools small").textContent=matches.length+" registros"
 $(".emptySearch").hidden=!!matches.length
}
function sales(){
 const paid=orders.filter(r=>r.paid),sum=orderNet(paid),t=totals(days.map(d=>d.resumo))
 const products=[...new Set(orders.map(r=>r.product))].sort()
 const visible=orders.filter(r=>(!orderStage||r.up===(orderStage==="up"))&&(!productFilter||r.product===productFilter)&&(statusFilter==='Todos'||(statusFilter==='Upsells'?r.up:statusFilter==='Aprovados'?r.paid:!r.paid)))
 const byGroup=new Map()
 for(const row of visible){
 if(!byGroup.has(row.group))byGroup.set(row.group,[])
 byGroup.get(row.group).push(row)
 }
 const key=x=>x.day+x.time
 const latest=list=>list.map(key).sort().at(-1)
 const amount=orderNet
 const compare=(a,b)=>{
 const newest=latest(b).localeCompare(latest(a))
 if(orderSort<2)return orderSort?-newest:newest
 return (amount(b)-amount(a))*(orderSort===2?1:-1)||newest
 }
 const sorted=[...byGroup.values()].sort(compare).flatMap(list=>list.sort((a,b)=>Number(a.up)-Number(b.up)||key(a).localeCompare(key(b))))
 listedOrders=sorted
 const controls='<div class=tabs>'+['Todos','Aprovados','Pendentes',...(include?['Upsells']:[])].map(k=>'<button data-v="'+k+'" onclick="chooseStatus(this.dataset.v)" class="'+(k===statusFilter?'on':'')+'">'+k+'</button>').join('')+'</div><select aria-label="Produto" onchange="productFilter=this.value;render()"><option value="">Todos os produtos</option>'+products.map(p=>'<option '+(p===productFilter?'selected':'')+'>'+esc(p)+'</option>').join('')+'</select>'
 const gap=r2(sum-t.fat)
 const delta=gap||paid.length!==t.vendas?`<details class="help orderAudit"><summary>Pedidos e Resumo · diferença de ${cash(gap)}${paid.length===t.vendas?"":" e "+(paid.length-t.vendas)+" aprovações"}</summary><p>Comparação do período inteiro, sem os filtros da lista. O Resumo usa o faturamento da Dash V1 para calcular lucro e ROI. A lista soma os valores líquidos dos pedidos aprovados e arredonda o total no fim. Os valores exibidos em cada linha já estão arredondados.</p><dl><dt>Pedidos (${paid.length})</dt><dd>${cash(sum)}</dd><dt>Resumo (${t.vendas})</dt><dd>${cash(t.fat)}</dd><dt>Pedidos menos Resumo</dt><dd>${cash(gap)}</dd></dl></details>`:""
 const sort=`<select id=orderSort aria-label="Ordenar grupos de pedidos" onchange="sortOrders(this.selectedIndex)">${["Mais recentes","Mais antigos","Maior valor do grupo","Menor valor do grupo"].map((v,i)=>`<option ${i===orderSort?"selected":""}>${v}</option>`).join("")}</select>`
 const stage=orderStage?`<div class="excluded">${orderStage==="up"?"Upsells aprovados":"Fronts pendentes"} · ${visible.length}<button onclick="chooseStatus(statusFilter)">Ver todos os tipos</button></div>`:""
 const pendingNote=orderStage==="front"&&!productFilter&&visible.length!==t.pendentes?`<p>O Resumo informa ${t.pendentes} pendentes. A lista tem ${visible.length} fronts pendentes com detalhe disponível.</p>`:""
 const approved=visible.filter(r=>r.paid)
 const strip=`<div class="orderStrip"><div>Grupos <b>${byGroup.size}</b></div><div>Aprovadas <b>${approved.length}</b></div><div>Líquido aprovado <b>${cash(orderNet(approved))}</b></div></div>`
 return strip+geoCard()+`<div class="orderControls">${controls}${sort}</div>`+stage+pendingNote+delta +table('Pedido|Data BRT|Produto|Status|Valor líquido|País|Campanha',sorted.map(r=>['<button class=detail data-group="'+esc(r.group)+'" onclick="showOrder(this.dataset.group)">'+esc(r.group)+' ›</button>',`<button class="orderDate" data-group="${esc(r.group)}" onclick="showOrder(this.dataset.group)">${datesBR(r.day)} ${esc(r.time)}</button>`,(r.up?'<span class=violet>Upsell recuperado / </span>':'')+esc(r.product),badge(r.paid?'Aprovado':'Pendente'),cash(r.value),esc(r.country),esc(r.campaign)]))
}

function weekdaySales(){
 if(days.length<2)return ""
 const week=Array(7).fill(null)
 for(const day of days){
  const i=(new Date(day.d+"T12:00:00Z").getUTCDay()+6)%7
  week[i]=(week[i]||0)+day.resumo.vendas
 }
 const max=Math.max(...week,1),sum=week.reduce((a,b)=>a+b,0)
 const bars=["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map((label,i)=>{
  const value=week[i]
  return `<div><div class="weekBar"><span style="height:${100*value/max}%"></span></div><b>${value??"—"}</b><small>${label}</small></div>`
 }).join("")
 return `<article><h3>Vendas por dia da semana</h3><div class="week">${bars}</div><small>${sum} aprovações no período. O traço indica dia sem dados.</small></article>`
}
let rankingMetric="value"
function rankBy(metric){
 rankingMetric=metric
 $("#rankingPanel").outerHTML=rankings()
 $("#rankingMetric").focus({preventScroll:true})
}
function rankings(){
 const week=weekdaySales()
 const paid=orders.filter(r=>r.paid&&(include||!r.up))
 if(filterAccount||kind)return week
 if(!paid.length)return geoCard()+week
 const revenue=paid.reduce((sum,r)=>sum+r.value,0)
 const byCount=rankingMetric==="count"
 const cards=[["produto","product"]].map(([title,key])=>{
 const rows=new Map()
 for(const r of paid){
 const item=rows.get(r[key])||{count:0,value:0}
 item.count++;item.value+=r.value;rows.set(r[key],item)
 }
 const lines=[...rows].sort((a,b)=>b[1][rankingMetric]-a[1][rankingMetric]||b[1].value-a[1].value).slice(0,6).map(([label,item])=>{
 const pct=byCount?item.count/paid.length:revenue?item.value/revenue:0
 return `<div class="rank"><span>${esc(label)}</span><small>${num(100*pct)}%</small><span>${byCount?item.count:cash(item.value)}</span></div><div class="track"><div style="width:${100*pct}%"></div></div>`
 }).join("")
 return `<article><h3>Vendas por ${title}</h3>${lines}</article>`
 }).join("")
 return `<div id="rankingPanel"><label for="rankingMetric">Pedidos aprovados · ${paid.length}</label><select id="rankingMetric" onchange="rankBy(this.value)"><option value="value">Receita</option><option value="count" ${byCount?"selected":""}>Quantidade</option></select>${cards}${geoCard()}${week}</div>`
}

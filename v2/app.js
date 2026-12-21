const $=s=>document.querySelector(s),pages=['Dashboard','Meta','Vendas','Vendas Meta','Anotações'],esc=v=>String(v??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const num=v=>v==null?'—':v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}),cash=v=>v==null?'—':'$ '+num(v)
const table=(heads,rows)=>rows.length?'<div class=scroll><table><tr>'+heads.split('|').map(x=>'<th>'+x+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</table></div>':'<p>Sem registros no período.</p>'
const get=async p=>{let r=await fetch('../data/'+p+'.json',{cache:'no-store'});if(!r.ok)throw Error(p);return r.json()}
let filterAccount='',kind='',include=true,source=[]
let page=0,level=0,account='',campaign='',seq=0,days=[],notes={},orders=[]
function go(i){page=i;level=0;account=campaign='';render()}
async function load(){
 let id=++seq,u=$('#user').value.toLowerCase(),i=$('#period').selectedIndex
 $('#date').hidden=i!==5
 $('#view').textContent='Carregando…'
 try{
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
 const shift=n=>new Date(Date.parse(today)-86400000*n).toISOString().slice(0,10)
 let from=[today,shift(1),shift(6),shift(29),today.slice(0,8)+'01',$('#date').value][i],to=i===5||i===1?from:today
 let dates=(await get('index'))[u].filter(d=>d>=from&&d<=to).sort()
 const [all,n,o]=await Promise.all([Promise.all(dates.map(async d=>({...upDay({...await get(u+'/'+d),horas:await get(u+'/horas/'+d).catch(()=>[])},include),d}))),get('eventos').catch(()=>({})),get('v2/'+u).catch(()=>[])])
 if(id!==seq)return
 await Promise.all(all.map(async d=>{d.metrics=u==="maia"?await get("v2/meta-"+d.d).catch(()=>({})):{} }));if(seq!==id)return;source=all;days=all;notes=n;orders=o.filter(r=>dates.includes(r.day))
 $('#info').textContent=u.toUpperCase()+' · USD · São Paulo · '+(dates.length?dates[0]+' a '+dates.at(-1)+' · '+dates.length+' dia(s) com dados':'Sem dados publicados')
 go(page)
 }catch(e){if(id===seq)$('#view').textContent='Falha ao carregar. Tente atualizar a página.'}
}
function graph(){
 let pts=days.length>1?days.map(x=>({...x.resumo,hora:x.d.slice(5)})):days[0].horas
 if(!pts.length)return ''
 let vals=pts.flatMap(p=>[p.gasto,p.lucro]),min=Math.min(0,...vals),max=Math.max(1,...vals),x=i=>65+810*i/Math.max(1,pts.length-1),y=v=>213-190*(v-min)/(max-min)
 return '<article style="overflow:auto"><h3><span class=pos>● Lucro</span>　<span style="color:#b6a1ff">● Gasto</span> · '+(days.length>1?'por dia':'acumulado por hora')+'</h3><svg viewBox="0 0 910 250" fill="#a7bac5" font-size="13">'+[max,0,...min?[min]:[]].map(v=>'<text y="'+y(v)+'">'+Math.round(v)+'</text><path stroke="#ffffff25" d="M60 '+y(v)+'h830"/>').join('')+['lucro','gasto'].map((k,j)=>'<polyline fill="none" stroke-width="3" stroke="'+(j?'#b6a1ff':'#66efc1')+'" points="'+pts.map((p,i)=>x(i)+','+y(p[k])).join(' ')+'"/>').join('')+pts.map((p,i)=>'<rect fill="transparent" x="'+(x(i)-10)+'" width="22" height="220"><title>'+esc(p.hora)+' · Lucro '+cash(p.lucro)+' · Gasto '+cash(p.gasto)+'</title></rect>'+(i%Math.ceil(pts.length/8)?'':'<text text-anchor="middle" x="'+x(i)+'" y="240">'+esc(p.hora.slice(0,5))+'</text>')).join('')+'</svg></article>'
}
function dashboard(t){
 let cards=[['Faturamento líquido',cash(t.fat)],['Gasto com anúncios',cash(t.gasto)],['ROAS líquido',num(t.roi)],['Lucro',cash(t.lucro)],['ROI',num(t.roi)],['Margem',t.fat?num(100*t.lucro/t.fat)+'%':'—'],['Aprovadas',t.vendas],['Pendentes',t.pendentes],['CPA',cash(t.cpa)],['Ticket médio',cash(t.ticket)],['Fronts',t.vendas-t.up_v],['Upsell recuperado',t.up_v+' · '+cash(t.up_f)]]
 const series=days.length===1?days[0].horas:days.map(d=>d.resumo)
 function spark(k){
 const values=series.map(p=>k==='roi'?p.gasto?p.fat/p.gasto:0:p[k]).filter(Number.isFinite)
 if(values.length<2)return ''
 const min=Math.min(...values),span=Math.max(...values)-min||1
 return '<svg class=spark viewBox="0 0 200 36" preserveAspectRatio="none"><polyline fill="none" stroke="currentColor" stroke-opacity=".65" stroke-width="1.8" points="'+values.map((v,i)=>i*200/(values.length-1)+','+(33-30*(v-min)/span)).join(' ')+'"/></svg>'
 }
 const card=i=>'<article class="'+(i===0?'hero':'')+'"><small>'+cards[i][0]+'</small><b class="'+([3,4,5].includes(i)?(i===4?t.roi<1.5:t.lucro<0)?'neg':'pos':i===0?'pos':'')+'">'+cards[i][1]+'</b>'+(i<4?spark(['fat','gasto','roi','lucro'][i]):'')+'</article>'
 const pct=t.vendas?100*(t.vendas-t.up_v)/t.vendas:0
 const ring='<article class=donut><small>Vendas aprovadas</small><div class=ring style="background:conic-gradient(#66efc1 '+pct+'%, '+(t.vendas?'#b49bff':'#263946')+' 0)"><div><small>Total</small><b>'+t.vendas+'</b></div></div><div class=legend><span class=pos>● '+(t.vendas-t.up_v)+' front</span><span class=violet>● '+t.up_v+' up</span></div></article>'
 return '<section>'+[0,1,2,3].map(card).join('')+ring+[7,5,8,11,4,9].map(card).join('')+'</section>'+graph()+'<p>ROI da V1 e ROAS líquido = faturamento líquido ÷ gasto. Impostos '+cash(t.imposto)+' · Taxas '+cash(t.taxas)+'. ARPU indisponível sem contagem de usuários.</p>'
}
let groups=[]
function drill(i){let r=groups[i];account=r.conta;if(level===1)campaign=r.campanha_id;level++;render()}
function details(r,l){
 const m=days.flatMap(d=>Object.entries(d.metrics).filter(([id,x])=>l===3?id===r.id:l?x.c===r.campanha_id:d.campanhas.some(z=>z.conta===r.conta&&z.campanha_id===x.c))).map(([,x])=>x)
 const sum=k=>m.length?m.reduce((s,x)=>s+x[k],0):null
 const imp=sum('imp'),click=sum('click')
 return {pixel:sum('pixel'),ic:sum('ic'),ctr:imp?100*click/imp:null,cpm:imp?1000*r.gasto/imp:null,cpc:click?r.gasto/click:null,budget:l===1?m.at(-1)?.budget:null,sets:[...new Set(m.map(x=>x.s))]}
}
function meta(pixel){
 const l=pixel?1:level,key=['contas','campanhas','anuncios','anuncios'][l]
 let m=new Map()
 for(let r of days.flatMap(d=>d[key])){
 if(!pixel&&((account&&account!==r.conta)||(campaign&&campaign!==r.campanha_id)))continue
 let id=[r.conta,r.campanha_id,r.campanha_id,r.id][l]||r.campanha
 if(!m.has(id))m.set(id,[])
 m.get(id).push(r)
 }
 groups=[...m.values()].map(a=>({...a.at(-1),...totals(a)})).sort((a,b)=>b.gasto-a.gasto)
 groups.forEach(r=>Object.assign(r,details(r,l)))
 if(pixel)return '<p>Compras atribuídas pela Meta × fronts aprovados. O pixel pode incluir upsells. Traço indica falta de cobertura.</p>'+table('Campanha|Pixel|Fronts UTMify|Upsells|Diferença',groups.map(r=>[esc(r.campanha),r.pixel??'—',r.vendas-r.up_v,r.up_v,r.pixel==null?'—':r.pixel-r.vendas+r.up_v]))
 return '<div class=tabs>'+['Contas','Campanhas','Conjuntos','Anúncios'].map((k,i)=>'<button class="'+(l===i?'on':'')+'" onclick="level='+i+';campaign=account=\'\';render()">'+k+'</button>').join('')+'</div><p>'+esc(account)+' '+(l===2?'Conjuntos por campanha. Quando há mais de um, o financeiro é consolidado.':'')+'</p>'+table('Nome|Status|Orç. atual (moeda da conta)|Gasto|Aprovadas|CPA|Receita|Lucro|Upsells|Valor UP|ROI front|ROI com UP|ROAS líquido|CPM|CTR %|CPC|IC',groups.map((r,i)=>{
 let name=esc([r.conta,r.campanha,(r.sets.join(", ")||"Agrupado")+" · "+r.campanha,r.nome][l])
 return [l===3?name:'<button onclick="drill('+i+')">'+name+' ›</button>',badge(r.status),num(r.budget),cash(r.gasto),r.vendas,cash(r.cpa),cash(r.fat),cash(r.lucro),r.up_v,cash(r.up_f),num(r.gasto?(r.fat-r.up_f)/r.gasto:null),num(r.roi),num(r.roi),cash(r.cpm),num(r.ctr),cash(r.cpc),r.ic??"—"]
 }))
}
function filterControls(){
 const names=[...new Set(source.flatMap(d=>d.contas.map(c=>c.conta)))].sort()
 if(!names.includes(filterAccount))filterAccount=''
 const select=(title,key,value,items)=>'<label>'+title+'<select onchange="'+key+'=this.value;level=0;campaign=account=\\'\\';render()"><option value="">Todos</option>'+items.map(x=>'<option '+(x===value?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'
 $('#filters').innerHTML=page<2?select('Conta de anúncio','filterAccount',filterAccount,names)+select('Tipo de campanha','kind',kind,['Venda','Aquecimento'])+'<label>Atribuição<select onchange="include=!this.selectedIndex;load()"><option>Com upsell</option><option '+(!include?'selected':'')+'>Sem upsell</option></select></label>':''
 $('#crumb').textContent='Dashboards　 /　 '+$('#user').value+'　 /　 '+pages[page]
 $('#sync').textContent='Dados até '+new Date(source.at(-1)?.atualizado_em||Date.now()).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'})+' BRT'
 days=page>1||!kind&&!filterAccount?source:source.map(d=>{
 const keep=x=>(!filterAccount||x.conta===filterAccount)&&(!kind||x.tipo===kind)
 const campanhas=d.campanhas.filter(keep),anuncios=d.anuncios.filter(keep)
 const contas=d.contas.filter(x=>campanhas.some(c=>c.conta===x.conta)).map(x=>({...x,...totals(campanhas.filter(c=>c.conta===x.conta))}))
 return {...d,campanhas,anuncios,contas,resumo:totals(campanhas),horas:[]}
 })
}
function render(){
 filterControls()
 $('nav').innerHTML=pages.map((k,i)=>'<button onclick="go('+i+')" class="'+(page===i?'on':'')+'">'+['◫','∞','▤','◎','✎'][i]+'　'+k+'</button>').join('')
 $('h1').textContent=pages[page]
 let t=totals(days.map(d=>d.resumo))
 $('#view').innerHTML=!days.length?'Escolha outro período.':[()=>dashboard(t),()=>meta(false),()=>sales(),()=>meta(true),()=>days.slice().reverse().map(({d})=>'<article><h3>'+d+' · Operação David</h3>'+[...(notes[d]||[]),...(notes.aprendizados||[]).filter(r=>r[0].startsWith(d.slice(8)+'/'+d.slice(5,7)))].map(([h,s])=>'<p><span class=pos>'+esc(h)+'</span> '+esc(s)+'</p>').join('')+'</article>').join('')][page]()
}
function badge(s){return '<span class="badge '+(/^(ACTIVE|Aprovado|Ativa)$/i.test(s)?'good':'')+'">'+esc(s)+'</span>'}
let statusFilter='Todos'
function sales(){
 const paid=orders.filter(r=>r.paid),sum=paid.reduce((s,r)=>s+r.value,0),t=totals(days.map(d=>d.resumo))
 const visible=orders.filter(r=>statusFilter==='Todos'||(statusFilter==='Upsells'?r.up:statusFilter==='Aprovados'?r.paid:!r.paid))
 return '<div class=tabs>'+['Todos','Aprovados','Pendentes','Upsells'].map(k=>'<button data-v="'+k+'" onclick="statusFilter=this.dataset.v;render()" class="'+(k===statusFilter?'on':'')+'">'+k+'</button>').join('')+'</div><p>'+paid.length+' aprovações no cache · '+cash(sum)+' · Diferença para resumo '+cash(sum-t.fat)+'</p>'+table('Pedido|Data BRT|Produto|Status|Valor|País|Campanha',visible.map(r=>[(r.up?'<span class=violet>↳ </span>':'')+esc(r.group),esc(r.day+' '+r.time),(r.up?'<span class=violet>Upsell recuperado · </span>':'')+esc(r.product),badge(r.paid?'Aprovado':'Pendente'),cash(r.value),esc(r.country),esc(r.campaign)]))
}
document.querySelectorAll('select,input').forEach(el=>el.onchange=load)
load()

for(const el of document.querySelectorAll('[data-icon]'))el.outerHTML=glyph(el.dataset.icon)
const $=s=>document.querySelector(s),pages=['Resumo','Meta','Vendas','Vendas Meta','Anotações'],esc=v=>String(v??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const num=v=>v==null?'—':v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}),cash=moedaPainel.money,multiple=v=>v==null?'—':num(v)+'×'
const table=(heads,rows)=>rows.length?'<div class=scroll><table><tr>'+heads.split('|').map(x=>(x==='Aprovadas'?'<th class=approved aria-label=Aprovadas title=Aprovadas>':'<th>')+x+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</table></div>':'<p>Sem registros no período.</p>'
const get=async p=>{
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),15000)
 try{
 const r=await fetch('../data/'+p+'.json',{cache:'no-store',signal:controller.signal})
 if(!r.ok)throw Error('Dados indisponíveis')
 const data=await r.json()
 return data
 }finally{clearTimeout(timeout)}
}
let missing=new Set(),loadState='loading'
function retryMessage(label){
 return '<div role="alert" class=unavailable><span>Não foi possível carregar '+esc(label)+'.</span><button onclick="load(history.state)">Tentar de novo</button></div>'
}
function errorForPage(){
 if(!days.length)return ''
 const parts=[]
 if(missing.has('orders')&&(page===2||page===0))parts.push('os pedidos')
 if(missing.has('notes')&&page===4)parts.push('as anotações')
 if(missing.has('metrics')&&[0,1,3].includes(page))parts.push('as métricas da Meta')
 if(missing.has('hours')&&page===0&&days.length===1)parts.push('a evolução horária')
 if(missing.has('counts')&&page===0&&days.length===1)parts.push('a contagem de compradores')
 return parts.length?retryMessage(parts.join(' e ')):''
}
let uniqueCount=null,productFilter='',allOrders=[]
let priorHours=[],previous=null,comparison=''
let filterAccount='',kind='',include=true,source=[]
let page=0,level=0,account='',campaign='',seq=0,days=[],notes={},orders=[]
function go(i){selectedSet=null;if(i===1){gridView=freshView();parents=[]}if(i===3)pixelMode='Com atividade';page=i;level=i===1?1:0;account=campaign='';render()}
async function load(restore=null){
 let id=++seq,u=$('#user').value.toLowerCase(),i=$('#period').selectedIndex
 $('#date').hidden=![5,6].includes(i)
 $('#endDate').hidden=i!==6
 loadState='loading'
 const failed=new Set()
 const optional=(path,key,fallback)=>get(path).catch(()=>{failed.add(key);return fallback})
 $('#view').setAttribute('aria-busy','true')
 const panel=$('#view')
 panel.inert=true
 const skeleton=()=>{
  if(id!==seq||loadState!=='loading')return
  panel.innerHTML='<div class="skeleton" role="status" aria-label="Carregando dados">'+Array.from({length:8},()=>'<div><i></i><i></i><i></i><i></i></div>').join('')+'</div>'
 }
 if(!panel.childElementCount)skeleton()
 else setTimeout(skeleton,160)
 $('#sync').textContent='Atualizando'
 $('#info').textContent=''
 if(i===5&&!$('#date').value)$('#date').value=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
 try{
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
 const shift=n=>new Date(Date.parse(today)-86400000*n).toISOString().slice(0,10)
 let from=[today,shift(1),shift(6),shift(29),today.slice(0,8)+'01',$('#date').value][i],to=i===5||i===1?from:today
 const [indexData]=await Promise.all([get('index'),moedaPainel.refresh(()=>get('cambio'))]);const index=indexData[u];if(id!==seq)return
 if(i===6){
 from=$('#date').value||shift(6);to=$('#endDate').value||today
 $('#date').value=from;$('#endDate').value=to
 if(from>to){loadState='invalid';$('#view').textContent='A data inicial deve vir antes da data final.';$('#view').inert=false;$('#view').removeAttribute('aria-busy');$('#sync').textContent='Período inválido';return}
 }
 if(i===7){to=new Date(Date.parse(today.slice(0,8)+'01')-86400000).toISOString().slice(0,10);from=to.slice(0,8)+'01'}
 if(i===8)from=index[0]
 let dates=index.filter(d=>d>=from&&d<=to).sort()
 const [all,n,o,counts,budgets]=await Promise.all([
 Promise.all(dates.map(async d=>{
 const [raw,horas,metrics,historyFat]=await Promise.all([
 get(u+'/'+d),dates.length===1?optional(u+'/horas/'+d,'hours',[]):[],
 u==='maia'?optional('v2/meta-'+d,'metrics',{}):{},
 from===to&&u!=='tiktok'?get('faturamentos').then(rows=>rows[u]).catch(()=>null):null
 ])
 return u==='tiktok'?{...raw,d,contas:[],campanhas:[]}: {...upDay({...raw,horas},include),d,metrics,goalFat:from===to?raw.resumo.fat:null,historyFat}
 })),
 optional('eventos','notes',{}),u==='tiktok'?[]:optional('v2/'+u,'orders',[]),u==='tiktok'?{}:optional('v2/'+u+'-counts','counts',{}),
 u==='maia'||u==='tiktok'?{}:optional('v2/orcamentos-'+u,'budgets',{})
 ])
 if(id!==seq)return
 if(failed.has('metrics'))for(const d of all)d.metrics={}
 const last=dates.length===1&&from===to?new Date(Date.parse(from)-86400000).toISOString().slice(0,10):null
 let prev=null,label='',priorSeries=[]
 if(u!=='tiktok'&&last&&index.includes(last))try{
 const prior=upDay({...await get(u+'/'+last),horas:await get(u+'/horas/'+last).catch(()=>[])},include)
 priorSeries=prior.horas
 if(from===today){
 const limit=all[0].horas.at(-1)?.hora
 prev=prior.horas.filter(p=>p.hora<=limit).at(-1)
 if(prev)label='Ontem até '+prev.hora.slice(0,5)
 }else{prev=prior.resumo;label='Dia anterior'}
 }catch{}
 if(seq!==id)return
 loadState='ready';missing=failed;$('#view').inert=false;$('#view').removeAttribute('aria-busy')
 priorHours=priorSeries;previous=prev?totals([prev]):null;comparison=label
 for(const d of all){
  d.budgetLog=new Map()
  for(const [id,hora,value,status,effective] of budgets[d.d]||[]){
   if(!d.budgetLog.has(id))d.budgetLog.set(id,[])
   d.budgetLog.get(id).push({day:d.d,hora,value,status,effective})
  }
 }
 source=all;days=all;setTimeout(debtBanner);notes=n;allOrders=o;orders=o.filter(r=>dates.includes(r.day)&&(include||!r.up))
 uniqueCount=all.length===1&&include&&orders.filter(x=>x.paid).length===all[0].resumo.vendas?counts[dates[0]]:null
 productFilter=""
 statusFilter=restore?.statusFilter||"Todos"
 orderStage=restore?.orderStage||""
 if(!include&&orderStage==="up")orderStage=""
 if(!include&&statusFilter==="Upsells")statusFilter="Todos"
 $('#info').textContent=dates.length?(i===0?'Hoje, ':i===1?'Ontem, ':'')+datesBR(dates[0]).slice(0,5)+(dates.length>1?' a '+datesBR(dates.at(-1)).slice(0,5)+' ('+dates.length+' dias disponíveis)':'')+'  /  BRT  /  '+moedaPainel.code:'Sem dados publicados'
 if(restore&&restore.route){
 level=restore.level;parents=restore.parents||[];gridView=restore.grid?.gridView||freshView()
 account=restore.account||''
 selectedSet=restore.selectedSet??null
 campaign=restore.campaign||''
 if(account&&!source.some(d=>d.contas.some(r=>r.conta===account)))account=''
 if(campaign&&!source.some(d=>d.campanhas.some(r=>r.campanha_id===campaign)))campaign=''
 render()
 }else go(page)
 }catch(e){if(id===seq){loadState='error';$('#view').inert=false;$('#view').removeAttribute('aria-busy');$('#view').innerHTML=retryMessage('os dados');$('#sync').textContent='Atualização interrompida'}}
}
function byType(points,type){
 return type?points.filter(p=>p.porTipo?.[type]).map(p=>({hora:p.hora,reconstruido:p.reconstruido,...p.porTipo[type]})):points
}
function dashboard(t){
 const baseline=kind?byType(priorHours,kind).filter(p=>p.hora<=days[0].horas.at(-1)?.hora).at(-1):previous
 const prior=kind&&baseline?totals([baseline]):baseline
 let cards=[['Faturamento líquido',cash(t.fat)],['Gasto com anúncios',cash(t.gasto)],['ROI',multiple(t.roi)],['Lucro',signed(t.lucro).replace('$ -','−$ ')],null,['Margem',t.fat?num(100*t.lucro/t.fat)+'%':'—'],['Aprovadas',t.vendas],[orderLink('Fronts pendentes','pending'),t.pendentes],['CPA',cash(t.cpa)],['Ticket médio',cash(t.ticket)],['Fronts',t.vendas-t.up_v],[orderLink('Upsell recuperado','up'),t.up_v+' · '+cash(t.up_f)]]
 const show=prior&&!filterAccount
 function change(i){
 if(!show||(i>3&&i!==8))return ''
 const k=i===8?'cpa':['fat','gasto','roi','lucro'][i],base=prior[k],cur=t[k]
 if(base==null||cur==null)return ''
 const diff=cur-base
 const color=!diff?'':(k==='gasto'||k==='cpa'?diff<0:diff>0)?'pos':'neg'
 const amount=base&&k!=='lucro'?num(Math.abs(diff/base)*100)+'%':k==='roi'?num(Math.abs(diff)):cash(Math.abs(diff))
 return '<small class="delta '+color+'">'+(diff>0?'↑ ':diff<0?'↓ ':'')+amount+'</small>'
 }
 const caption=['ARPU diário '+cash(uniqueCount&&!filterAccount&&t.vendas===source[0].resumo.vendas?t.fat/uniqueCount:null),'Imposto '+cash(t.imposto)+(t.taxas?' · Taxas '+cash(t.taxas):''),'Receita / gasto','Margem '+cards[5][1]]
 const card=i=>'<article><small>'+cards[i][0]+'</small><b class="'+(i===2?amountTone(t.roi,'roi'):i===3?amountTone(t.lucro):'')+'">'+cards[i][1]+'</b>'+change(i)+(caption[i]?'<small class="caption">'+caption[i]+'</small>':'')+'</article>'
 const compare=show?'<article class="comparison"><h3>Comparativo</h3><div><span>Indicador</span><span>Período</span><span>'+esc(comparison)+'</span></div>'+['lucro','roi','fat','gasto','vendas'].map((k,i)=>{
 const fmt=v=>i===1?multiple(v):i===4?v:i===0?signed(v):cash(v)
 return '<div><span>'+['Lucro','ROI','Receita','Gasto','Aprovadas'][i]+'</span><span>'+fmt(t[k])+'</span><span>'+fmt(prior[k])+'</span></div>'
 }).join('')+'</article>':''
 const pct=t.vendas?100*(t.vendas-t.up_v)/t.vendas:0
 const ring=`<article class="donut"><small>${orderLink("Vendas aprovadas","paid")}</small>
 <div class="ring"><svg aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke-width="10">
 <circle cx="50" cy="50" r="44" stroke="${t.vendas?"#a5b8d1":"#263946"}"/>
 <circle cx="50" cy="50" r="44" pathLength="100" stroke="#74d4bb" stroke-dasharray="${pct} 100" transform="rotate(-90 50 50)"/></svg>
 <div><small>Total</small><b>${t.vendas}</b></div></div>
 <div class="legend"><span class="pos">● ${t.vendas-t.up_v} front</span><span class="violet">● ${t.up_v} up</span></div></article>`
 if(show){
 const sync=$("#sync")
 sync.title="Variação em relação a "+comparison.toLowerCase()
 sync.textContent=sync.textContent.replace("Dados até ","Até ")+" · vs. "+comparison.toLowerCase()
 }else $("#sync").removeAttribute("title")
 const goal=source.length===1?metaDiaria(source[0].goalFat,source[0].d,true,source[0].historyFat):''
 return '<section class=primary>'+[3,2,0,1].map(card).join('')+'</section>'+graph()+goal+'<section class=auxiliary>'+ring+[7,8,11,10,9].map(card).join('')+'</section>'+bars()+compare+funnel()+matrix()+rankings()+breakdown()+timezoneDetails()+extraReports()+'<p>ROI = faturamento líquido ÷ gasto com anúncios. O ROAS líquido da Meta usa a mesma fórmula. Impostos '+cash(t.imposto)+' · Taxas '+cash(t.taxas)+'.</p>'
}
let groups=[]
function backLevel(){selectedSet=null;
 if(level===3){level=2}
 else if(level===2){level=1;campaign=''}
 else{level=0;campaign=account=''}
 render()
}
function drill(i){let r=groups[i];account=r.conta;if(level===1)campaign=r.campanha_id;level++;render()}
function indexMetrics(level){
 const buckets=new Map()
 for(const day of days){
 const accounts=level===0?new Map(day.campanhas.map(c=>[c.campanha_id,c.conta])):null
 for(const [ad,x] of Object.entries(day.metrics)){
 const id=level===3?ad:level===0?accounts.get(x.c):x.c
 if(id==null)continue
 if(!buckets.has(id))buckets.set(id,[])
 buckets.get(id).push(x)
 }
 }
 return buckets
}
function details(r,l,buckets){
 let m=buckets.get(l===3?r.id:l===0?r.conta:r.campanha_id)||[]
 if(l===2)m=m.filter(x=>String(x.s||'')===r.setId)
 const sum=k=>m.length?m.reduce((s,x)=>s+x[k],0):null
 const imp=sum('imp'),click=sum('click')
 return {imp,click,pixel:sum('pixel'),ic:sum('ic'),ctr:imp?100*click/imp:null,cpm:imp?1000*r.gasto/imp:null,cpc:click?r.gasto/click:null,budget:l===1?m.at(-1)?.budget:l===2?m.at(-1)?.setBudget:null,sets:[...new Set(m.map(x=>x.s))]}
}
function setRows(day){
 const byCampaign=new Map()
 for(const ad of adRows(day)){
  const id=ad.campanha_id
  if(!byCampaign.has(id))byCampaign.set(id,new Map())
  const sets=byCampaign.get(id),key=String(day.metrics[ad.id]?.s||'')
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(ad)
 }
 return day.campanhas.flatMap(c=>{
  const sets=byCampaign.get(c.campanha_id)
  if(!sets?.size)return [{...c,setId:''}]
  if(sets.size===1)return [{...c,setId:sets.keys().next().value}]
  return Array.from(sets,([setId,ads])=>({...c,...totals(ads),setId,
   partial:ads.some(a=>a.partial),estimated:ads.some(a=>a.estimated),
   native:ads.reduce((s,a)=>s+(a.native||0),0)}))
 })
}
function meta(pixel){
 const l=pixel?1:level,key=['contas','campanhas','campanhas','anuncios'][l]
 let m=new Map()
 for(let r of days.flatMap(d=>l===2?setRows(d):l===3?adRows(d).filter(a=>selectedSet==null||String(d.metrics[a.id]?.s||'')===selectedSet):d[key])){
 if(!pixel&&((account&&account!==r.conta)||(campaign&&campaign!==r.campanha_id)))continue
 let id=[r.conta,r.campanha_id,JSON.stringify([r.campanha_id,r.setId]),r.id][l]||r.campanha
 if(!m.has(id))m.set(id,[])
 m.get(id).push(r)
 }
 groups=[...m.values()].map(a=>({...a.at(-1),...totals(a),native:a.reduce((n,r)=>n+(r.native||0),0),partial:a.some(r=>r.partial),estimated:a.some(r=>r.estimated),nome:a.find(x=>!x.estimated&&x.nome)?.nome||a.at(-1).nome})).sort((a,b)=>b.gasto-a.gasto)
 const latestAccounts=new Map(days.flatMap(d=>d.contas.map(c=>[c.conta,c])))
 const latestCampaigns=new Map(days.flatMap(d=>d.campanhas.map(c=>[c.campanha_id,c])))
 for(const row of groups){
  const owner=latestAccounts.get(row.conta)
  const parent=l?latestCampaigns.get(row.campanha_id):null
  row.accountStatus=owner?.status_meta
  row.accountInfo=owner?{moeda:owner.moeda,saldo:owner.saldo}:null
  row.allRejected=Number(parent?.total_ads)>0&&Number(parent.rejeitados)===Number(parent.total_ads)
  row.parentPaused=/PAUSED/i.test(parent?.status||'')
 }
 const buckets=indexMetrics(l)
 groups.forEach(r=>{Object.assign(r,details(r,l,buckets));if(r.partial)for(const k of ["gasto","lucro","roi","cpm","cpc","cpa"])r[k]=null})
 if(l===1&&!pixel){
  for(const r of groups)if(r.dailyNative>0){r.budget=r.dailyNative;r.budgetCurrency=latestAccounts.get(r.conta)?.moeda}
  groups.forEach(applyVerified)
  for(const r of groups){
   const history=days.flatMap(d=>d.budgetLog?.get(String(r.campanha_id))||[])
   if(!history.length)continue
   const last=history.at(-1)
   r.budgetHistory=history
   r.budget=last.value
   r.budgetCurrency='USD'
   r.status=last.effective||last.status||r.status
   r.parentPaused=false
  }
 }
 if(l===0){
  const budgets=new Map(days.flatMap(d=>Object.values(d.metrics).map(x=>[x.c,x.budget])))
  for(const r of groups){
   const active=[...latestCampaigns.values()].filter(c=>c.conta===r.conta&&/^ACTIVE$/i.test(c.status))
   if(r.accountStatus===1&&active.length&&active.every(c=>budgets.get(c.campanha_id)!=null))
    r.budget=r2(active.reduce((n,c)=>n+budgets.get(c.campanha_id),0))
  }
 }
 if(pixel)return comparePage()
 const alert='<details id=reconcile hidden></details>'
 const help=l===2?'Cada linha agrupa anúncios pelo ID de conjunto. No celular, os IDs dos conjuntos aparecem pelos seis últimos dígitos. O detalhe do anúncio mostra o ID completo. Sem ID, os dados ficam agrupados por campanha.':l!==3?'':$('#user').value==='Maia'?'A V1 traz alguns anúncios com gasto. Para os demais, o saldo de gasto e imposto é distribuído em proporção ao gasto Meta. Essas linhas recebem a indicação Rateio.':$('#user').value==='Abade'?'A fonte inclui somente parte dos anúncios.':'Sem custos individuais de anúncios neste dashboard. Os totais do resumo incluem todo o gasto.'
 const selected=selectedSet?'Conjunto …'+selectedSet.slice(-6):campaign?days.flatMap(d=>d.campanhas).find(c=>c.campanha_id===campaign)?.campanha:account
 const tabs=levels.map((k,i)=>`<button class="${l===i?'on':''}" onclick="jumpLevel(${i})">${strokeIcon(levelIcons[i])}${k}</button>`).join('')
 const crumbs=parents.map((parent,i)=>`<button class="back" onclick="restoreLevel(${i})">${esc(parent.level===0?'Contas':parent.level===1?account:levels[parent.level])}</button> / `).join('')
 const trail=parents.length?`<div class="trail">${crumbs}${esc(selected||levels[l])}</div>`:selected?`<button class="back" onclick="backLevel()">${glyph('left')} ${esc(selected)}</button>`:''
 return alert+'<div class=tabs>'+tabs+'</div>'+trail+(help?'<details class=help><summary>Sobre este nível</summary><p>'+help+'</p></details>':'')+table('Nome|Orçamento|Lucro|ROI|Gasto|Aprovadas|Status|Receita|CPA|Upsells|Valor UP|ROI front|ROAS líquido|CPM|CTR %|CPC|IC|CPI|Impressões|Cliques|Margem'+(l===1?'|Limite diário':''),groups.map((r,i)=>{
 return ['',budget(r),signed(r.lucro),multiple(r.roi),r.partial?'—':cash(r.gasto),r.vendas??"—",badge(rowStatus(r)),cash(r.fat),cash(r.cpa),r.up_v??"—",cash(r.up_f),multiple(r.gasto?(r.fat-r.up_f)/r.gasto:null),multiple(r.roi),cash(r.cpm),num(r.ctr),cash(r.cpc),r.ic??"—",cash(r.ic&&r.gasto!=null?r.gasto/r.ic:null),r.imp??"—",r.click??"—",r.fat?num(100*r.lucro/r.fat)+"%":"—",...(l===1?[accountLimit(r)]:[])]
 }))
}
function keepCampaign(x,acct,type){
 return (!acct||x.conta===acct)&&(!type||x.tipo===type)
}
function filterControls(){
 const names=[...new Set(source.flatMap(d=>d.contas.map(c=>c.conta)))].sort()
 if(source.length&&!names.includes(filterAccount))filterAccount=''
 const select=(title,key,value,items)=>'<label>'+title+'<select onchange="'+key+'=this.value;parents=[];gridView=freshView();level=0;campaign=account=\'\';if(page===1)jumpLevel(1);else render()"><option value="">Todos</option>'+items.map(x=>'<option '+(x===value?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'
 $('#filters').innerHTML=page<2?select('Conta de anúncio','filterAccount',filterAccount,names)+select('Tipo de campanha','kind',kind,['Venda','Aquecimento'])+'<label>Atribuição<select onchange="include=!this.selectedIndex;load()"><option>Com upsell</option><option '+(!include?'selected':'')+'>Sem upsell</option></select></label>':''
 $('#openFilters').hidden=page!==0
 $('#openFilters').textContent=['Filtros',filterAccount,kind,include?'Com upsell':'Sem upsell'].filter(Boolean).join('  /  ')
 $('#crumb').textContent='Dashboard / '+$('#user').value
 $('#sync').textContent=!source.at(-1)?.atualizado_em?'Sem atualização':'Dados até '+new Date(source.at(-1).atualizado_em).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'})+' BRT'
 days=page>1||!kind&&!filterAccount?source:source.map(d=>{
 const keep=x=>keepCampaign(x,filterAccount,kind)
 const campanhas=d.campanhas.filter(keep),anuncios=d.anuncios.filter(keep)
 const contas=d.contas.filter(x=>campanhas.some(c=>c.conta===x.conta)).map(x=>({...x,...totals(campanhas.filter(c=>c.conta===x.conta))}))
 return {...d,campanhas,anuncios,contas,resumo:totals(campanhas),horas:filterAccount?[]:byType(d.horas,kind)}
 })
}
function render(){
 if(loadState!=='ready')return
 const tt=$('#user').value==='TikTok'
 $('#openFilters').style.display=tt?'none':''
 $('#filters').style.display=tt?'none':''
 if(tt)page=0
 const current=document.activeElement
 const refocus=current.closest("nav")?"nav .on":current.closest(".tabs")?".tabs .on":null
 filterControls()
 document.body.dataset.page=page
 $('#mediaTabs').replaceChildren()
 $('nav').innerHTML=(tt?['Vendas']:pages).map((k,i)=>'<button onclick="navigatePage('+i+')" class="'+(page===i?'on':'')+'">'+icon(i)+'<span>'+k+'</span>'+'</button>').join('')
 $('h1').textContent=tt?'TikTok':page===1?'Meta Ads':pages[page]
 const host=page===1?$('header'):$('.top')
 host.append($('#sync'),$('main button[title="Atualizar dados publicados"]'))
 if(tt){
  $('#view').dataset.page=0
  $('#view').innerHTML=days.length?tikTokView(days):'<article>Sem dados para o período selecionado.</article>'
  replaceRoute()
  return
 }
 let t=totals(days.map(d=>d.resumo))
 $('#view').dataset.page=page;$('#view').innerHTML=!days.length?'<article>Sem dados para o período selecionado. <button onclick="document.getElementById(&quot;period&quot;).selectedIndex=0;load()">Ver hoje</button></article>':[()=>dashboard(t),()=>meta(false),()=>sales(),()=>meta(true),journal][page]()
 const warning=errorForPage()
 if(warning){
 if((page===2&&missing.has('orders'))||(page===4&&missing.has('notes'))||(page===3&&missing.has('metrics')))$('#view').replaceChildren()
 $('#view').insertAdjacentHTML('afterbegin',warning)
 }
 if((page===2||page===3)&&!include&&days.length){
 $("#view").insertAdjacentHTML("afterbegin",`<div class="excluded">Sem upsell recuperado <button onclick="include=true;load()">Incluir upsell</button></div>`)
 }
 if(page===1&&$('#view .tabs'))$('#mediaTabs').append($('#view .tabs'))
 $("nav .on")?.setAttribute("aria-current","page")
 $("#openFilters").setAttribute("aria-expanded",$("#filters").classList.contains("expanded"))
 for(const tab of document.querySelectorAll(".tabs button"))tab.setAttribute("aria-pressed",tab.classList.contains("on"))
 if(refocus)$(refocus)?.focus({preventScroll:true})
 if(page!==0)decorate()
 if(page===1&&days.length&&!$('.objects')){
  $('#view').insertAdjacentHTML('beforeend','<button class="clearGrid" onclick="clearGrid()">Limpar filtros</button>')
 }
 const bar=$(".bars button[aria-pressed=true]")
 if(bar){markCurrentHour();readBar(bar)}
 if($('#reading'))focusPoint(series.length-1)
 replaceRoute()
}
function badge(s){return '<span class="badge '+(/^(ACTIVE|Aprovado|Ativa)$/i.test(s)?'good':'')+'">'+esc(s)+'</span>'}
let statusFilter='Todos'
document.querySelectorAll('select,input').forEach(el=>el.onchange=()=>{
 if(el.id==='user'){filterAccount=kind='';matrixBM='';showSpent=showProfit=false}
 load()
})
moedaPainel.mount(()=>{
 $('#info').textContent=$('#info').textContent.replace(/(USD|BRL)$/,moedaPainel.code)
 render()
})
startRoute()

function timezoneDetails(){
 if(kind)return ""
 const rows=[]
 for(const day of days){
  for(const item of day.gasto_brt?.contas||[]){
   if(filterAccount&&item.conta!==filterAccount)continue
   const account=day.contas.find(c=>c.conta===item.conta)
   if(!account||!Number.isFinite(item.utmify)||!Number.isFinite(account.gasto))continue
   if(!account.gasto&&!item.utmify)continue
   rows.push([datesBR(day.d),esc(item.conta),cash(account.gasto),cash(item.utmify),cash(account.gasto-item.utmify),esc(item.fuso)])
  }
 }
 if(!rows.length)return ""
 return `<details class="help zone"><summary>Gasto por fuso horário</summary><p>O resumo usa o dia de São Paulo. Para as contas abaixo, o painel agrupa o gasto por hora da Meta. A diferença já está incluída no resumo. Valores em ${moedaPainel.label()}.</p>${table("Data|Conta|São Paulo|UTMify|Diferença|Fuso da conta",rows)}</details>`
}

if ('serviceWorker' in navigator) {
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
  .catch(()=>console.warn('Modo offline indisponível'))
}
// Retoma a sessão sem substituir uma edição em andamento.
let refreshOnReturn=false
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)refreshOnReturn=true
 else if(refreshOnReturn&&!document.querySelector('dialog[open]')){
  refreshOnReturn=false
  load(history.state)
 }
})
window.addEventListener('pageshow',event=>{if(event.persisted)load(history.state)})

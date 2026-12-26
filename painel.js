function tikTokView(list){
 const sum=rows=>rows.reduce((a,r)=>{for(const k in a)a[k]+=r[k]||0;return a},{front:0,upsell:0,pendentes:0,fat:0})
 const total=sum(list.map(x=>x.resumo))
 const usd=moedaPainel.money
 const block=(k,title)=>{
  const map=new Map()
  for(const day of list)for(const [name,row] of Object.entries(day.grupos[k])){
   map.set(name,sum([map.get(name)||{},row]))
  }
  if(!map.size)return ''
  const rows=[...map].sort(([a,x],[b,y])=>k==='hora'?a.localeCompare(b):y.fat-x.fat)
  return '<article><h3>'+title+'</h3>'+rows.map(([name,r])=>'<div class="ttRow"><div><b>'+esc(name)+(k==='hora'?'h':'')+'</b><br><small>'+r.front+' fronts · '+r.upsell+' upsells · '+r.pendentes+' pendentes</small></div><strong>'+usd(r.fat)+'</strong></div>').join('')+'</article>'
 }
 return `<section class="ttSales"><style>
 .ttSales{min-width:0;display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))}
 .ttSales article,.ttStats>div{min-width:0;padding:16px;border:1px solid #8398a638;border-radius:16px;background:var(--card,#8398a60d)}
 .ttSales h3{margin:0 0 12px;font-size:17px}.ttSales small{font-size:12px;opacity:.84}
 .ttStats,.ttSales>h2{grid-column:1/-1;margin:0}.ttStats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
 .ttStats b{display:block;margin-top:8px;font-size:clamp(17px,2vw,26px)}
 .ttRow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid #8398a631;font-size:14px;overflow-wrap:anywhere}
 .ttRow strong{white-space:nowrap;font-size:14px}
 @media(max-width:760px){.ttStats{grid-template-columns:repeat(2,1fr)}.ttStats>div{padding:10px}.ttRow strong{font-size:12px}}
 </style><h2>TikTok · Vendas</h2><div class="ttStats">${[['Fronts',total.front],['Upsells',total.upsell],['Pendentes',total.pendentes],['Faturamento',usd(total.fat)]].map(([label,n])=>'<div>'+label+'<b>'+n+'</b></div>').join('')}</div>
 ${block('hora','Por hora · Brasília')}${block('pais','Por país')}${block('campanha','Campanhas')}${block('anuncio','Anúncios')}</section>`
}

// Modelo único do painel (browser + teste node). Ver README "Upsell recuperado".
// No JSON, fat/lucro de cada linha JÁ incluem upsell.fat e vendas NÃO incluem upsell.vendas.
// Aqui cada linha vira: base {vendas,fat,gasto,lucro} + upsell {up_v,up_f}.
//   com upsell: vendas=base+up_v, fat=base+up_f, lucro=base+up_f   · sem upsell: só a base (up_v=up_f=0)
// ROI/CPA/ticket sempre saem de totals() depois da soma.
const r2=n=>Math.round(n*100)/100
function totals(rows){
 const sum=k=>rows.reduce((s,r)=>s+Math.round((r[k]??0)*100),0)/100
 const gasto=sum('gasto'),fat=sum('fat'),vendas=sum('vendas')
 return {gasto,fat,vendas,imposto:sum('imposto'),lucro:sum('lucro'),taxas:sum('taxas'),pendentes:sum('pendentes'),up_v:sum('up_v'),up_f:sum('up_f'),
  roi:gasto?fat/gasto:null,cpa:vendas?gasto/vendas:null,ticket:vendas?fat/vendas:null}
}
function upRow(x,on){
 if(!x)return x
 const v=x.upsell?.vendas||0,f=x.upsell?.fat||0
 const fat=x.fat!=null?r2(x.fat-f):x.fat,lucro=x.lucro!=null?r2(x.lucro-f):x.lucro,vendas=x.vendas??0
 const o={...x,vendas_base:vendas,up_v:on?v:0,up_f:on?f:0,
  vendas:on?vendas+v:vendas,fat:fat!=null&&on?r2(fat+f):fat,lucro:lucro!=null&&on?r2(lucro+f):lucro}
 o.roi=o.gasto?o.fat/o.gasto:(x.gasto===0?null:x.roi)
 o.cpa=o.vendas&&o.gasto!=null?o.gasto/o.vendas:null
 o.ticket=o.vendas&&o.fat!=null?o.fat/o.vendas:null
 return o
}
// Dia inteiro com/sem upsell: resumo, campanhas, contas, anúncios e horas.
function upDay(d,on){
 const list=a=>(a||[]).filter(x=>on||!x.so_upsell).map(x=>upRow(x,on))
 return {...d,resumo:upRow(d.resumo,on),campanhas:list(d.campanhas),contas:list(d.contas),anuncios:list(d.anuncios),horas:upHours(d.horas||[],on?d.upsell_horas:null)}
}
// Amostras por hora (sem upsell) + upsell acumulado até a hora do pedido de upsell.
function upHours(points,uh){
 const hs=Object.keys(uh||{}).map(Number)
 const cum=h=>hs.filter(x=>x<=h).reduce((a,x)=>({vendas:a.vendas+uh[String(x).padStart(2,'0')].vendas,fat:r2(a.fat+uh[String(x).padStart(2,'0')].fat)}),{vendas:0,fat:0})
 return points.map(p=>{
  const c=cum(Number(String(p.hora).split(':')[0]))
  const add=q=>q&&{...q,vendas_base:q.vendas??0,up_v:c.vendas,up_f:c.fat,vendas:q.vendas!=null?q.vendas+c.vendas:q.vendas,fat:q.fat!=null?r2(q.fat+c.fat):q.fat,lucro:q.lucro!=null?r2(q.lucro+c.fat):q.lucro}
  const o=add(p)
  if(p.porTipo)o.porTipo={...p.porTipo,...(p.porTipo.Venda?{Venda:add(p.porTipo.Venda)}:{})}
  return o
 })
}
// Upsell por hora (não acumulado), pra barras.
function upPerHour(uh,h){const u=uh?.[String(h).padStart(2,'0')];return u?u.vendas:0}
const bmKey=(bms,conta)=>{const n=String(conta).match(/CA(\d+)/)?.[1];return bms.find(b=>b.ca==='CA'+n)?.bm||'Outras'}
if(typeof module!=='undefined')module.exports={totals,upRow,upDay,upHours,upPerHour,bmKey,r2}

const profitOrder=(a,b)=>(b.lucro??-Infinity)-(a.lucro??-Infinity)
function situation(r){
 const status=r.status_utmify||r.status||''
 if(status==='ACTIVE')return 'Ativa'
 if(/DISAPPROVED|REJECTED/.test(status))return 'Reprovada'
 if(/PAUSED/.test(status)){
  const rule=!abade&&/CBO/i.test(r.campanha)&&r.leva!=='LEVA 12'&&r.gasto>25&&!r.vendas
  return rule?'Pausada pela regra*':'Pausada'
 }
 return status||'Sem status'
}
function groups(rows,key){
 const map=new Map()
 for(const r of rows){const k=r[key]??'—';if(!map.has(k))map.set(k,[]);map.get(k).push(r)}
 return [...map].map(([name,list])=>{
  const sum=k=>list.every(r=>r[k]!=null)?list.reduce((a,r)=>a+r[k],0):null
  const gasto=sum('gasto'),fat=sum('fat')
  const accounts=key==='conta'?null:groups(list,'conta').sort((a,b)=>a.name.localeCompare(b.name,'pt',{numeric:true}))
  return {name,gasto,lucro:sum('lucro'),vendas:sum('vendas'),up_f:list.reduce((a,r)=>a+(r.up_f||0),0),up_v:list.reduce((a,r)=>a+(r.up_v||0),0),roi:gasto&&fat!=null?fat/gasto:null,accounts,states:list.map(situation)}
 }).sort(profitOrder)
}
function ranges(rows){
 const nums=rows.filter(r=>/^LEVA \d+$/.test(r.name)).map(r=>+r.name.slice(5)).sort((a,b)=>a-b)
 const names=rows.filter(r=>!/^LEVA \d+$/.test(r.name)).map(r=>esc(r.name))
 for(let j=0;j<nums.length;j++){
  const start=nums[j]
  while(nums[j+1]===nums[j]+1)j++
  names.push('L'+start+(nums[j]>start?'–L'+nums[j]:''))
 }
 return names.join(', ')
}
function ranking(rows,batch=false){
 const waiting=batch?rows.filter(x=>x.gasto===0):[]
 const row=r=>{
  const active=r.accounts.filter(a=>a.states.includes('Ativa')).length
  const count=r.accounts.length
  const detail=r.accounts.map(a=>{
   const states=[...new Set(a.states)].map(state=>{
    const n=a.states.filter(x=>x===state).length
    return (n>1?n+'× ':'')+esc(state)
   }).join(' · ')
   return `<div class="row item"><span><b>${esc(a.name)}</b> <small>${states}</small></span><b class="${tone(a.lucro)}">${money(a.lucro)}</b></div>`
  }).join('')
  return `<details class="item compact"><summary style="list-style:none"><div class="row"><b>▸ ${esc(r.name)}${r.up_f?`<span class="uptag">+upsell ${money(r.up_f)}</span>`:''}</b><b class="${tone(r.lucro)}">${money(r.lucro)}</b></div><div class="row"><small class="${tone(active)}">Ativa em ${active} de ${count} ${count===1?'conta':'contas'}</small><small>${vup(r)} vendas · ROI ${roi(r.roi)}</small></div></summary><small>Conta · Situação · Lucro</small>${detail}</details>`
 }
 return rows.filter(x=>!waiting.includes(x)).map(row).join('')+(waiting.length?`<details class="item"><summary>Aguardando início (${ranges(waiting)})</summary>${waiting.map(row).join('')}</details>`:'')
}
const BMS=[{"bm": "BM1", "nome": "2X", "ca": "CA1"}, {"bm": "BM2", "nome": "Casa Dos Químicos", "ca": "CA2"}, {"bm": "BM3", "nome": "Alexsandro", "ca": "CA3"}, {"bm": "BM4", "nome": "A C da Silva", "ca": "CA4"}, {"bm": "BM5", "nome": "Marcos Venancio", "ca": "CA5"}, {"bm": "BM6", "nome": "Giovanni Pacini", "ca": "CA6"}, {"bm": "BM7", "nome": "Vanessa", "ca": "CA7"}]
const mobile=()=>matchMedia('(max-width:740px)').matches
let viewSingle=true
let mx={bm:'Todas',moeda:'Todas',spend:null,mode:null}
try{Object.assign(mx,JSON.parse(localStorage.getItem('radar.mx')||'{}'))}catch{}
function mxSet(k,v){mx[k]=v;try{localStorage.setItem('radar.mx',JSON.stringify(mx))}catch{};render()}
const mxSpend=()=>mx.spend??mobile(),mxMode=()=>mx.mode??'cards'
function bmOf(conta){
 const n=String(conta).match(/CA(\d+)/)?.[1]
 return BMS.find(b=>b.ca==='CA'+n)||{bm:'Outras',nome:'',ca:''}
}
const curOf=a=>a.moeda||String(a.conta).match(/(BRL|USD)$/)?.[1]||''
// filtro BM/moeda (só Maia); usado também na seção Contas
function bmFilter(a){
 if(abade)return true
 return (mx.bm==='Todas'||bmOf(a.conta).bm===mx.bm)&&(mx.moeda==='Todas'||curOf(a)===mx.moeda)
}
function cellOf(list){
 if(!list.length)return null
 const t=totals(list)
 t.states=[...new Set(list.map(situation))]
 return t
}
function matrix(c,accounts){
 const all=[...accounts].sort((a,b)=>String(a.conta).localeCompare(String(b.conta),'pt',{numeric:true}))
 const nBM=new Set(all.map(a=>bmOf(a.conta).bm)).size
 let cols=all.filter(bmFilter)
 const live=x=>x.gasto>0||x.vendas>0||x.up_f>0 // upsell sem gasto também conta
 if(mxSpend())cols=cols.filter(a=>c.some(x=>x.conta===a.conta&&live(x)))
 const warm=c.filter(x=>x.tipo==='Aquecimento'||x.leva==='Aquecimento')
 const sale=c.filter(x=>!warm.includes(x))
 let rows=groups(sale,'leva').map(g=>({name:g.name,list:sale.filter(x=>(x.leva??'—')===g.name)}))
 if(warm.length)rows.push({name:'Aquecimento',list:warm,warm:true})
 const inCols=x=>cols.some(a=>a.conta===x.conta)
 rows=rows.map(r=>({...r,list:r.list.filter(inCols)}))
 if(mxSpend())rows=rows.filter(r=>r.list.some(live))
 rows.forEach(r=>{r.tot=cellOf(r.list);r.cells=cols.map(a=>cellOf(r.list.filter(x=>x.conta===a.conta)))})
 rows=[...rows.filter(r=>!r.warm).sort((a,b)=>(b.tot?.lucro??-1e9)-(a.tot?.lucro??-1e9)),...rows.filter(r=>r.warm)]
 const used=rows.flatMap(r=>r.list)
 const colTot=cols.map(a=>cellOf(used.filter(x=>x.conta===a.conta)))
 const grand=cellOf(used)
 const max=Math.max(1,...rows.flatMap(r=>r.cells).map(v=>Math.abs(v?.lucro||0)))
 const heat=v=>{
  if(!v||!v.lucro)return ''
  const a=Math.round(18+60*Math.min(1,Math.abs(v.lucro)/max)).toString(16).padStart(2,'0')
  return `background:${v.lucro>0?'#36e7a5':'#ff6876'}${a}`
 }
 const tip=(name,v)=>v?esc(name)+'\nGasto '+money(v.gasto)+'\nFat '+money(v.fat)+'\nVendas '+vup(v)+(v.up_f?' (upsell '+money(v.up_f)+')':'')+'\nROI '+roi(v.roi)+'\nLucro '+money(v.lucro)+(v.states?.length?'\n'+v.states.join(' · '):''):''
 const cell=(v,name,cls='')=>v?`<td class="${cls} ${tone(v.lucro)}" style="${cls?'':heat(v)}" title="${tip(name,v)}"><b>${money(v.lucro)}</b><small>${vup(v)} v</small></td>`:`<td class="${cls} empty">·</td>`
 const label=a=>abade?esc(a.conta):esc(String(a.conta).replace(/^GM /,'').replace(/^CA\d+(-\d)/,'$1'))
 const bmBlocks=[]
 for(const a of cols){const b=bmOf(a.conta);const last=bmBlocks.at(-1);if(last?.b.bm===b.bm)last.n++;else bmBlocks.push({b,n:1})}
 // controles
 const chip=(k,v,txt=v)=>`<button class="${mx[k]===v?'selected':''}" aria-pressed="${mx[k]===v}" onclick="mxSet('${k}','${v}')">${txt}</button>`
 const ctl='<div class="mxctl">'+(abade?'':`<div class="chips">${['Todas',...BMS.map(b=>b.bm)].map(v=>chip('bm',v)).join('')}</div><div class="manager">${['Todas','BRL','USD'].map(v=>chip('moeda',v,v==='Todas'?'R$+US$':v)).join('')}</div>`)+
  `<label class="tgl"><input type="checkbox" ${mxSpend()?'checked':''} onchange="mxSet('spend',this.checked)"> Só com gasto</label>`+
  `<div class="manager">${['table','cards'].map(v=>chip('mode',v,v==='table'?'Tabela':'Cartões')).join('')}</div></div>`
 const count=`<small>${all.length} contas${abade?'':' · '+nBM+' BMs'}${cols.length!==all.length?' · mostrando '+cols.length:''} · Total ${money(grand?.lucro)} · ${vup(grand)} vendas</small>`
 let body
 if(!cols.length||!rows.length)body='<small>Nada com esse filtro.</small>'
 else if(mxMode()==='cards'){
  const groupsBM=abade?[{b:{bm:'Contas',nome:''},list:cols}]:bmBlocks.map(({b})=>({b,list:cols.filter(a=>bmOf(a.conta).bm===b.bm)}))
  body='<div class="mxcards">'+groupsBM.map(({b,list})=>{
   const t=cellOf(used.filter(x=>list.some(a=>a.conta===x.conta)))
   return `<div class="mxbm"><div class="row"><b>${esc(b.bm)}${b.nome?' · '+esc(b.nome):''}</b><b class="${tone(t?.lucro)}">${money(t?.lucro)}</b></div><small>${vup(t)} vendas · gasto ${money(t?.gasto)} · ROI ${roi(t?.roi)}</small>`+list.map(a=>{
    const j=cols.indexOf(a),ct=colTot[j]
    const lv=rows.map(r=>[r,r.cells[j]]).filter(([r,v])=>v&&(v.gasto>0||v.vendas>0||!mxSpend()))
    return `<details class="item compact"><summary style="list-style:none"><div class="row"><span>▸ <b>${esc(String(a.conta).replace(/^GM /,''))}</b></span><b class="${tone(ct?.lucro)}">${money(ct?.lucro)}</b></div><small>${vup(ct)} vendas · gasto ${money(ct?.gasto)}</small></summary>`+
     (lv.length?lv.map(([r,v])=>`<div class="row item" title="${tip(r.name,v)}"><span>${esc(r.name)} <small>${vup(v)} v · ${v.states.join(' · ')}</small></span><b class="${tone(v.lucro)}">${money(v.lucro)}</b></div>`).join(''):'<small>Sem levas.</small>')+'</details>'
   }).join('')+'</div>'
  }).join('')+'</div>'
 }else{
  const two=!abade
  const head=two?`<tr><th rowspan="2">Leva</th>${bmBlocks.map(({b,n})=>`<th colspan="${n}" class="bmh" title="${esc(b.nome)}">${esc(b.bm)}<small>${esc(b.nome)}</small></th>`).join('')}<th rowspan="2" class="tot">Total</th></tr><tr class="h2">${cols.map(a=>`<th class="${bmBlocks.some(x=>x.b.bm===bmOf(a.conta).bm&&cols.find(y=>bmOf(y.conta).bm===x.b.bm)===a)?'bmstart':''}">${label(a)}</th>`).join('')}</tr>`
   :`<tr><th>Leva</th>${cols.map(a=>`<th>${label(a)}</th>`).join('')}<th class="tot">Total</th></tr>`
  const start=a=>!abade&&cols.find(y=>bmOf(y.conta).bm===bmOf(a.conta).bm)===a?' bmstart':''
  body=`<div class="t matrix"><table><thead>${head}</thead><tbody>`+rows.map(r=>`<tr class="${r.warm?'warm':''}"><td>${esc(r.name)}</td>${r.cells.map((v,j)=>cell(v,r.name+' · '+cols[j].conta).replace('<td class="','<td class="'+start(cols[j])+' ')).join('')}${cell(r.tot,r.name+' · total','tot')}</tr>`).join('')+
   `</tbody><tfoot><tr><td>Total</td>${colTot.map((v,j)=>cell(v,cols[j].conta+' · total','tot').replace('<td class="','<td class="'+start(cols[j])+' ')).join('')}${cell(grand,'Total geral','tot')}</tr></tfoot></table></div>`
 }
 return box('Lucro por leva × conta',count+ctl+body)
}
// Aviso do topo: rola até a linha da conta (abre a lista de contas sem gasto, se preciso).
function irConta(nome){
 const el=[...document.querySelectorAll('[data-conta]')].find(x=>x.dataset.conta===nome)||[...document.querySelectorAll('td')].find(x=>x.textContent.trim()===nome)
 if(!el)return
 el.closest('details')?.setAttribute('open','')
 el.scrollIntoView({behavior:'smooth',block:'center'})
 el.style.outline='2px solid #f97316';setTimeout(()=>el.style.outline='',2500)
}
function accountRows(rows){
 return rows.map(r=>{
  const spent=r.gasto*(r.moeda==='BRL'?moedaPainel.rate:1)
  const limit=r.dsl??Number(r.limite?.replace(/[^0-9,]/g,'').replace(',','.'))
  const pct=100*spent/limit
  const bar=viewSingle&&limit>0&&Number.isFinite(pct)?`<div class="track"><div style="width:${Math.min(100,pct)}%;${pct>90?'background:#ff8290':''}"></div></div><small class="${pct>90?'negative':''}">${pct>90?'⚠ ':''}${fmt(pct)}% · ${money(r.gasto)} de ${money(limit,r.moeda)}</small>`:''
  return `<div class="item" data-conta="${esc(r.conta)}"><div class="row"><b>${esc(r.conta)} ${r.status_meta!=null&&Number(r.status_meta)!==1?contaStatus.chip(r):''}</b><b class="${tone(r.lucro)}">${money(r.lucro)}</b></div><small>Gasto ${money(r.gasto)} · ${vup(r)} vendas</small>${bar}</div>`
 }).join('')
}
const plots=new Map()
function chart(span){
 const period=!!(span&&span.length)
 const list=period?span:dates.filter(d=>d<today)
 const note=!period&&dates.includes(today)?'<small>'+short(today)+' · parcial, fora da curva</small>':''
 if(!list.length)return box(period?'Dia a dia':'Evolução diária',note||'<small>Sem dias nesta curva.</small>')
 const rows=list.map(d=>({...days[d].resumo,label:short(d),t:Date.parse(d)}))
 let legend=null,title=period?'Dia a dia':'Evolução diária'
 if(period){
  legend=totals(rows)
  legend.label=rows.length>1?rows[0].label+'–'+rows.at(-1).label:rows[0].label
  if(list.includes(today))title+=' · hoje parcial'
 }else if(note)title+=' · '+short(today)+' parcial fora da curva'
 return area('daily',title,rows,['gasto','fat','lucro'],legend)
}
let hourDelta=false
function hourly(points=[],date=dates[i]){
 const current=date===today
 const limit=current?Number(new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'})):23
 const end=[]
 for(const p of points){
  const h=Number(p.hora.split(':')[0])
  if(h<=limit&&(!end[h]||end[h].hora<=p.hora))end[h]=p
 }
 if(!end.length)return '<small>sem histórico por hora neste dia</small>'
 const totals=Array.from({length:end.length},(_,t)=>end[t]?{...end[t],vendas_base:end[t].vendas!=null?r2(end[t].vendas-(end[t].up_v||0)):null,up_v:end[t].up_v||0,t,label:t+'h'}:{t,label:t+'h'})
 const changes=totals.map((p,t)=>{
  const r={t,label:p.label,hora:p.hora}
  for(const k of ['vendas','vendas_base','up_v','pendentes','fat','gasto','lucro']){
   let q=t-1;while(q>=0&&!Number.isFinite(totals[q][k]))q--
   const before=q>=0?totals[q][k]:0
   if(Number.isFinite(before)&&Number.isFinite(p[k]))r[k]=Math.round((p[k]-before)*100)/100
  }
  if(tipo!=='Aquecimento')r.origens=(days[date]?.campanhas_hora?.[t]||[]).map(x=>({...x,up:x.upsell+(upsell==='Com upsell'?x.recuperado:0)})).filter(x=>x.front+x.up).sort((a,b)=>b.front+b.up-a.front-a.up)
  return r
 })
 const sales=changes.map(r=>{
  if(!r.origens||!Object.keys(days[date]?.campanhas_hora||{}).length)return r
  const base=r.origens.reduce((n,x)=>n+x.front,0),up=r.origens.reduce((n,x)=>n+x.up,0)
  return {...r,vendas_base:base,up_v:up,vendas:base+up}
 })
 const rebuilt=points.some(p=>p.reconstruido)
 const salesOnly=(rebuilt&&points.every(p=>p.gasto==null))
 const badge=rebuilt?'<small style="color:#62ffc6;border:1px solid currentColor;border-radius:14px;padding:3px 9px">reconstruído</small>':''
 const title=current?'Hoje por hora':short(date)+' por hora'
 const buttons=['Acumulado','Por hora'].map((s,j)=>`<button class="${j===+hourDelta?'selected':''}" aria-pressed="${j===+hourDelta}" onclick="hourDelta=!!${j};render()">${s}</button>`).join('')
 return `<div class="row" style="flex-wrap:wrap;gap:8px;margin:20px 0 12px"><h2 style="margin:0">${title}</h2>${badge}<div class="manager hourMode">${buttons}</div></div>${rebuilt?'<small>Criação do pedido em Brasília · '+(salesOnly?'Sem gasto e lucro por hora':'Lucro estimado com imposto proporcional ao gasto')+'</small>':''}<div class="grid">`+
 area('salesHours','Vendas aprovadas por hora',sales,sales.some(r=>r.up_v)?['vendas_base','up_v']:['vendas'])+
 area('hours',hourDelta?'Valores por hora':'Valores acumulados',hourDelta?changes:totals,salesOnly?['fat']:['fat','gasto','lucro'])+'</div>'
}
function area(id,title,rows,keys,legendRow){
 if(!rows.length)return ''
 const shown=legendRow||rows.at(-1),colors={vendas:'#66efc1',vendas_base:'#66efc1',up_v:'#c59bff',gasto:'#ffb677',fat:'#82aeff',lucro:'#66efc1'}
 const stamp=legendRow?legendRow.label||'':(rows.at(-1).hora||rows.at(-1).label)
 plots.set(id,{rows,keys,colors})
 const legend=keys.map(k=>`<span style="color:${k==='lucro'&&shown[k]<0?'#ff858f':colors[k]}">${labels[k]} <b>${['vendas','vendas_base','up_v'].includes(k)?shown[k]??'—':money(shown[k])}</b></span>`).join('')
 return box(title,`<div class="legend">${legend}<small>${esc(stamp)}</small></div><div class="plot"><canvas id="${id}" aria-label="${title}"></canvas><div hidden></div></div>`)
}
const observer=new ResizeObserver(entries=>entries.forEach(({target})=>{
 if(target.isConnected&&target.clientWidth)drawArea(target)
}))
// Fora do card para escapar de overflow e dos contextos de empilhamento.
const salesTip=document.createElement('div')
salesTip.id='salesTip'
salesTip.hidden=true
document.body.append(salesTip)
const hideSalesTip=()=>{salesTip.hidden=true}
for(const event of ['scroll','resize','pointerdown','blur'])window.addEventListener(event,hideSalesTip,true)
window.visualViewport?.addEventListener('resize',hideSalesTip)
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideSalesTip()})
function placeSalesTip(e,total){
 const v=window.visualViewport
 const x=v?.offsetLeft||0,y=v?.offsetTop||0
 const w=v?.width||document.documentElement.clientWidth,h=v?.height||innerHeight
 const tip=salesTip
 tip.style.width=Math.min(360,w-24)+'px'
 const rows=[...tip.querySelectorAll('span')]
 const more=document.createElement('strong')
 tip.append(more)
 for(;;){
  more.textContent=total>rows.length?'e mais '+(total-rows.length):''
  if(tip.offsetHeight<=h-24||!rows.length)break
  rows.pop().remove()
 }
 const clamp=(pos,start,size,box)=>Math.max(start+12,Math.min(pos,start+size-box-12))
 const left=e.clientX+tip.offsetWidth+14<x+w?e.clientX+14:e.clientX-tip.offsetWidth-14
 const top=e.clientY-tip.offsetHeight-16>=y+12?e.clientY-tip.offsetHeight-16:e.clientY+16
 tip.style.left=clamp(left,x,w,tip.offsetWidth)+'px'
 tip.style.top=clamp(top,y,h,tip.offsetHeight)+'px'
}
function drawArea(canvas){
 const {rows,keys,colors}=plots.get(canvas.id)
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=devicePixelRatio
 canvas.width=w*dpr
 canvas.height=h*dpr
 const ctx=canvas.getContext('2d')
 ctx.scale(dpr,dpr)
 ctx.font='11px -apple-system, sans-serif'
 const nums=rows.flatMap(r=>canvas.id==='salesHours'?[keys.reduce((a,k)=>a+(Number.isFinite(r[k])?r[k]:0),0)]:keys.map(k=>r[k])).filter(Number.isFinite)
 const lo=Math.min(0,...nums),hi=Math.max(0,...nums)||(lo?0:1)
 const top=12,bottom=h-28,right=w-30
 const axis=v=>fmt(canvas.id==='salesHours'?v:moedaPainel.convert(v))
 const left=Math.max(46,...[lo,hi].map(v=>ctx.measureText(axis(v)).width+14))
 const start=rows[0].t,span=rows.at(-1).t-start
 const bars=canvas.id==='salesHours',step=(right-left)/rows.length
 const x=r=>canvas.id!=='daily'?left+step*(r.t+.5):left+(right-left)*(span?(r.t-start)/span:.5)
 const y=v=>top+(bottom-top)*(hi-v)/(hi-lo),zero=y(0)
 ctx.fillStyle='#a7bac5'
 ctx.textAlign='right'
 for(const v of [0,hi,hi/2,lo,lo/2].filter(v=>!bars||Number.isInteger(v)).filter((v,j,a)=>a.slice(0,j).every(u=>Math.abs(y(v)-y(u))>18))){
  ctx.fillText(axis(v),left-9,y(v)+4)
  ctx.fillStyle=v===0?'#ffffff44':'#ffffff13'
  ctx.fillRect(left,y(v),right-left,1)
  ctx.fillStyle='#a7bac5'
 }
 ctx.textAlign='center'
 let prev=-Infinity
 rows.forEach((r,j)=>{
  if(j===rows.length-1||(x(r)-prev>=70&&right-x(r)>=70)){
   ctx.fillText(r.label,x(r),h-6)
   prev=x(r)
  }
 })
 for(const k of keys){
  if(bars){
   // empilhado: venda principal embaixo, upsell em cima (cor própria)
   ctx.fillStyle=colors[k]
   const width=Math.min(step*.65,52),j=keys.indexOf(k)
   for(const r of rows)if(Number.isFinite(r[k])&&(r[k]||j===0)){
    const below=keys.slice(0,j).reduce((a,q)=>a+(Number.isFinite(r[q])?r[q]:0),0)
    ctx.fillRect(x(r)-width/2,y(below),width,y(below+r[k])-y(below)||-2)
    if(j===keys.length-1&&step>24){const tot=below+r[k];ctx.fillStyle='#a7bac5';ctx.fillText(tot,x(r),Math.max(10,y(tot)-6));ctx.fillStyle=colors[k]}
   }
   continue
  }
  const path=new Path2D(),fill=new Path2D()
  let first,p
  function close(){
   if(!p)return
   if(first===p&&canvas.id==='hours'){
    const dx=step*.35
    fill.lineTo(x(p)-dx,y(p[k]))
    fill.lineTo(x(p)-dx,zero)
    fill.lineTo(x(p)+dx,zero)
    fill.lineTo(x(p)+dx,y(p[k]))
    fill.lineTo(x(p),y(p[k]))
    path.moveTo(x(p)-dx,y(p[k]))
    path.lineTo(x(p)+dx,y(p[k]))
   }else if(first===p){path.moveTo(x(p)-3,y(p[k]));path.lineTo(x(p)+3,y(p[k]))}
   fill.lineTo(x(p),zero)
   fill.closePath()
   p=null
  }
  for(const r of rows){
   if(!Number.isFinite(r[k])){close();continue}
   if(!p){
    first=r
    path.moveTo(x(r),y(r[k]))
    fill.moveTo(x(r),zero)
    fill.lineTo(x(r),y(r[k]))
   }else{
    const mid=(x(p)+x(r))/2
    for(const line of [path,fill])line.bezierCurveTo(mid,y(p[k]),mid,y(r[k]),x(r),y(r[k]))
   }
   p=r
  }
  close()
  for(const negative of [false,true]){
   if(negative&&lo===0)continue
   const color=negative&&k==='lucro'?'#ff858f':colors[k]
   ctx.save()
   ctx.beginPath()
   ctx.rect(0,negative?zero:0,w,negative?h-zero:zero+(lo===0?2:0))
   ctx.clip()
   const gradient=ctx.createLinearGradient(0,negative?bottom:top,0,zero)
   gradient.addColorStop(0,color+'47')
   gradient.addColorStop(1,color+'00')
   ctx.fillStyle=gradient
   ctx.fill(fill)
   ctx.strokeStyle=color
   ctx.lineWidth=2
   ctx.lineCap='round'
   ctx.stroke(path)
   ctx.restore()
  }
 }
 const tip=bars?salesTip:canvas.nextElementSibling
 tip.hidden=true
 canvas.onpointermove=canvas.onpointerdown=e=>{
  const pos=e.clientX-canvas.getBoundingClientRect().left
  const r=rows.reduce((a,b)=>Math.abs(x(a)-pos)<Math.abs(x(b)-pos)?a:b)
  tip.innerHTML=canvas.id!=='daily'?
   '<b>'+r.label+' · '+(r.hora||'sem amostra')+'</b><br>Vendas '+(r.up_v?(r.vendas_base??'—')+' + '+r.up_v+' upsell':(r.vendas??'—'))+' · Pendentes '+(r.pendentes??'—')+
   (['fat','gasto','lucro']).map(k=>'<br>'+labels[k]+' '+money(r[k])).join('')+
   (bars&&r.origens?.length?'<br><b>Por hora do pedido</b>'+r.origens.slice(0,5).map(o=>'<span>'+esc(o.campanha)+' · <b>'+[o.front&&o.front+' front',o.up&&o.up+' upsell'].filter(Boolean).join(' + ')+'</b></span>').join(''):''):
   '<b>'+esc(r.label)+'</b>'+keys.map(k=>'<br>'+labels[k]+' '+money(r[k])).join('')
  tip.hidden=false
  if(bars)return placeSalesTip(e,r.origens?.length||0)
  tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x(r)+(x(r)>w/2?-tip.offsetWidth-8:8)))+'px'
 }
 canvas.onpointerleave=e=>{if(e.pointerType!=='touch')tip.hidden=true}
}
document.addEventListener('pointerdown',e=>document.querySelectorAll('.plot div').forEach(t=>t.hidden=true),true)
function renderLessons(items){
 return items.map(([date,lesson,evidence,confidence])=>`<div class="event"><time>${esc(date)}</time><div><span class="lessonBadge">Confiança ${esc(moedaPainel.text(confidence))}</span><p>${esc(moedaPainel.text(lesson))}</p><small>Evidência: ${esc(moedaPainel.text(evidence))}</small></div></div>`).join('')||'ainda sem aprendizados'
}
function timeline(events,rows){
 return (events||[]).map(([time,event,state])=>`<div class="event ${state||''}"><time>${esc(time)}</time><div>${state==='aguardando'?'<span class="lessonBadge">aguardando</span> ':''}${esc(moedaPainel.text(event))}</div></div>`).join('')+(rows.length?`<details><summary>Movimentações do fechamento</summary>${rows.map(r=>'<div class="item">'+esc(moedaPainel.text(r.detalhe))+'</div>').join('')}</details>`:'')
}
function freshness(){
 const d=days[dates[i]],stamp=d?.atualizado_em
 if(!stamp)return 'Fechamento diário'
 const age=t=>Math.max(0,Math.floor((Date.now()-Date.parse(t))/60000))
 if(age(stamp)>=1440)return 'Atualizado em '+short(dates[i])
 const f=d.fontes||{},nomes={conta:'contas',campanha:'campanhas',anuncio:'anúncios',meta:'Meta'}
 // Números = horário do dado mais velho entre os níveis da UTMify (campanha manda no resumo).
 const base=[f.campanha,f.conta,f.anuncio].filter(Boolean).sort()[0]||stamp
 const hhmm=new Date(base).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'})
 const velhos=Object.entries(nomes).filter(([k])=>f[k]&&age(f[k])>20).map(([k,n])=>n+' '+age(f[k])+' min')
 return 'Números de '+hhmm+(velhos.length?' · ⚠ atrasado: '+velhos.join(', '):'')
}

const types=[...document.querySelectorAll('.types button')]
// Upsell recuperado (README): resumo/campanhas/contas/anúncios trazem upsell {vendas,fat} já somado em fat/lucro.
// Achata em up_v/up_f (somáveis); "Sem upsell" subtrai e some com as linhas que só existiam pelo upsell.
const upsBtns=[...document.querySelectorAll('.ups button')]
let upsell='Com upsell'
try{upsell=upsBtns.find(b=>b.textContent===localStorage.getItem('radar.upsell'))?.textContent||upsell}catch{}
for(const b of upsBtns)b.onclick=()=>{
 upsell=b.textContent
 try{localStorage.setItem('radar.upsell',upsell)}catch{}
 choose(gestor)
}
// "2+1 up" quando há upsell na linha (vendas já incluem o upsell no modo Com).
function vup(x){if(!x||x.vendas==null)return '—';return x.up_v?fmt(r2(x.vendas-x.up_v))+'+'+fmt(x.up_v)+' up':fmt(x.vendas)}
function upDays(source){
 for(const b of upsBtns){b.classList.toggle('selected',b.textContent===upsell);b.setAttribute('aria-pressed',String(b.textContent===upsell))}
 const on=upsell==='Com upsell'
 return Object.fromEntries(Object.entries(source).map(([date,d])=>[date,upDay(d,on)]))
}
function upTag(x,key='nome'){return x.up_f?{...x,[key]:x[key]+' · +upsell '+money(x.up_f)}:x}
let tipo='Tudo'
try{tipo=types.find(b=>b.textContent===localStorage.getItem('radar.tipo'))?.textContent||tipo}catch{}
for(const b of types)b.onclick=()=>{
 tipo=b.textContent
 try{localStorage.setItem('radar.tipo',tipo)}catch{}
 choose(gestor)
}

function filteredDays(source){
 source=upDays(source)
 for(const b of types){
  const selected=b.textContent===tipo
  b.classList.toggle('selected',selected)
  b.setAttribute('aria-pressed',String(selected))
 }
 if(tipo==='Tudo')return source
 const matches=x=>x.tipo===tipo
 return Object.fromEntries(Object.entries(source).map(([date,d])=>{
  const campanhas=(d.campanhas||[]).filter(matches)
  const contas=(d.contas||[]).flatMap(a=>{
   const rows=campanhas.filter(c=>c.conta===a.conta)
   return rows.length?[{...a,...totals(rows)}]:[]
  })
  const horas=d.horas.filter(p=>p.porTipo?.[tipo]).map(p=>({hora:p.hora,reconstruido:p.reconstruido,...p.porTipo[tipo]}))
  return [date,{...d,campanhas,contas,horas,resumo:totals(campanhas),
   anuncios:(d.anuncios||[]).filter(matches),subidas:[],reprovados:(d.reprovados||[]).filter(matches)}]
 }))
}
function splitSpend(rows){
 const sale=totals(rows.filter(c=>c.tipo==='Venda')).gasto
 const warm=totals(rows.filter(c=>c.tipo==='Aquecimento')).gasto
 const bar=sale+warm?`<div class="split"><div style="width:${100*sale/(sale+warm)}%"></div></div>`:''
 return bar+`<small class="parts"><span style="color:#62ffc6">Venda ${money(sale)}</span> · <span style="color:#ffb677">Aquecimento ${money(warm)}</span></small>`
}

function mostrarPadroes(a){
 const root=document.getElementById('padroes')
 if(!root||!a.dias.length)return
 const options=[...Object.keys(a.gestores),...a.cortes.map(x=>[x.gestor,x.tipo,x.nome].join(' · '))]
 const old=root.querySelector('select')?.value
 root.innerHTML=`<style>
 #padroes{margin:24px 0 80px;padding:16px;background:#101f30;border-radius:16px;font-size:14px}
 #padroes select{max-width:100%;background:#172e43;color:white;border-radius:8px;padding:9px}
 #padroes p{line-height:1.5;color:#bacada}
 #padroes td,#padroes th{padding:8px;white-space:nowrap;text-align:right}
 #padroes table{width:100%;font-variant-numeric:tabular-nums}
 </style><h2>Análise de horários e padrões</h2>
 <p>SPY · Histórico completo em Brasília · ${a.dias.length} dias desde ${a.dias[0]} · Hoje parcial</p>
 <strong style="color:#62ffc6">${a.resumo}</strong>
 <p>Maior ROI em 3 horas consecutivas com pelo menos 5 fronts. Gasto estimado pela variação dos acumulados, incluindo aquecimento. ROI e CPA usam só períodos com gasto informado de Maia e Abade. David entra no volume.</p>
 <select aria-label="Gestor ou corte histórico"></select><div class="serie"></div>
 <p>Média diária e participação em fronts. Taxa = upsells por 100 fronts. Ticket = receita líquida por front, incluindo upsells. Cada pedido conta na hora do pedido pago. Valores em ${moedaPainel.label()}.</p>
 <h3>Fronts por dia da semana e hora · Total</h3><div class="mapa" style="overflow:auto"></div>${leituraHoraria(a)}`
 const sel=root.querySelector('select')
 options.forEach(label=>sel.add(new Option(label,label)))
 if(options.includes(old))sel.value=old
 const table=(headers,rows)=>'<table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>'
 const fmt=x=>x==null?'—':x.toLocaleString('pt-BR',{maximumFractionDigits:2})
 sel.onchange=()=>{
  const series=a.gestores[sel.value]||a.cortes[sel.selectedIndex-4].horas
  const paid=series.some(x=>x.gasto!=null)
  const headers=['Hora','Front','Upsell','Taxa %','Ticket','Média','% do dia','Receita']
  if(paid)headers.push('Gasto','ROI ×','CPA')
  root.querySelector('.serie').innerHTML='<div style="overflow:auto;margin-top:12px">'+table(headers,series.map(x=>{
   const row=[x.front,x.upsell,x.taxa,x.ticket,x.media,x.percentual,x.receita]
   if(paid)row.push(x.gasto,x.roi,x.cpa)
   return `<tr><th style="color:${x.sinal==='Pico'?'#62ffc6':x.sinal?'#ffb677':'inherit'}">${x.hora}h ${x.sinal||''}</th>${row.map((v,i)=>'<td>'+([3,6,7,9].includes(i)?money(v):fmt(v))+'</td>').join('')}</tr>`
  }))+'</div>'
 }
 sel.onchange()
 const max=Math.max(1,...a.semana.flat())
 root.querySelector('.mapa').innerHTML=a.dias.length<7?'Disponível a partir de 7 dias.':table(['BRT',...a.gestores.Total.map(x=>x.hora+'h')],a.semana.map((row,i)=>'<tr><th>'+['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][i]+'</th>'+row.map(n=>`<td style="background:rgba(24,186,144,${n/max})">${n}</td>`).join('')+'</tr>'))
}

function leituraHoraria(a){
 const t=a.gestores.Total, nomes=['Maia','Abade','David']
 const hora=h=>String(h%24).padStart(2,'0')+'h'
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2})
 const soma=(rs,k)=>rs.reduce((s,r)=>s+(r[k]||0),0)
 const roi=r=>r.roi==null?'sem ROI calculável':fmt(r.roi)+'×'
 const janelas=t.map(({hora:h})=>{
  const rs=[0,1,2].map(i=>t[(h+i)%24]), gasto=soma(rs,'gasto')
  return {periodo:hora(h)+' às '+hora(h+3),n:soma(rs,'frontCoberto'),v:soma(rs,'front'),
   roi:gasto && rs.every(r=>r.gasto!=null)?soma(rs,'receitaCoberta')/gasto:null,rs}
 })
 const lucro=janelas.filter(j=>j.n>=5&&j.roi!=null).sort((x,y)=>y.roi-x.roi||y.rs[0].hora-x.rs[0].hora)[0]
 const volume=janelas.sort((x,y)=>y.v-x.v)[0], total=soma(t,'front')
 const picos=rs=>{
  const max=Math.max(...rs.map(r=>r.front))
  return max?rs.filter(r=>r.front===max).map(r=>hora(r.hora)).join(', ')+' ('+max+' por hora)':'sem vendas'
 }
 const fracas=t.filter(r=>r.roi!=null&&r.roi<1)
 const extras=t.filter(r=>r.front>=5).sort((x,y)=>y.taxa-x.taxa)[0]
 const venda=r=>r.front?fmt(r.taxa)+' upsells a cada 100 fronts e ticket de '+moedaPainel.money(r.ticket):'sem base pra calcular taxa e ticket'
 const acao=r=>{
  if(r.roi==null)return 'segurar até entrar o gasto'
  if((r.frontCoberto||0)<5)return r.roi<1?'segurar e revisar o gasto antes de cortar':'segurar até ter mais vendas com gasto'
  if(r.roi>1)return 'testar escala aos poucos se superar a meta da campanha'
  return r.roi<1?'cortar parte da verba se a perda se repetir em dias completos':'segurar no empate'
 }
 const cortes=tipo=>nomes.map(g=>{
  const lista=a.cortes.filter(c=>c.gestor===g&&c.tipo===tipo&&!c.nome.startsWith('Sem ')&&soma(c.horas,'front'))
   .sort((x,y)=>soma(y.horas,'front')-soma(x.horas,'front'))
  return lista.length?'<p><b>'+g+'</b> — '+lista.map(c=>c.nome.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(' BRL · America/Los_Angeles',' BRL')+' teve pico às '+picos(c.horas)).join('. ')+'.</p>':''
 }).join('')||'<p>Sem vendas identificadas nesse grupo.</p>'
 return `<article style="max-width:78ch;margin:32px auto 0;white-space:normal;text-align:left">
 <h2>Como usar esses horários na prática</h2>
 <h3>Onde sobra dinheiro e onde sai mais venda</h3>
 <p>${lucro?`Das ${lucro.periodo}, o melhor bloco de três horas teve ROI de ${fmt(lucro.roi)}×, com ${lucro.n} vendas iniciais (fronts) com gasto registrado. ${lucro.roi>1?'A margem sobre o gasto foi de '+fmt(100*(lucro.roi-1))+'% antes dos demais custos.':'Até o melhor bloco ficou no empate ou abaixo.'} Olhando hora por hora, deu ${lucro.rs.map(r=>hora(r.hora)+' com '+roi(r)).join(', ')}. Confira cada hora antes de subir a verba.`:'Ainda falta gasto ou volume pra comparar blocos de três horas.'}</p>
 <p>${total?`Das ${volume.periodo}, a oferta somou ${volume.v} dos ${total} fronts (${fmt(volume.v*100/total)}%). É o maior volume em três horas, contando também o David. O pico isolado foi às ${picos(t)}. Esse número mostra quando mais gente comprou. Pra saber se compensa pagar por mais tráfego, confira o retorno sobre o gasto do mesmo período.`:'Ainda não entrou nenhum front.'}</p>
 <h3>Quando segurar a verba</h3>
 <p>${fracas.length?'Às '+fracas.map(r=>hora(r.hora)).join(', ')+', a receita com gasto registrado ficou abaixo do investimento. Aumentar a verba pode ampliar a perda.':'Nenhuma hora com ROI calculável ficou abaixo de 1×.'} Um ROI zero pode coexistir com vendas de outros gestores ou dias sem gasto informado.</p>
 <h3>Quem vende e quanto entra depois do front</h3>
 ${nomes.map(g=>`<p>${g} somou ${soma(a.gestores[g],'front')} fronts. ${soma(a.gestores[g],'front')?'Pico às '+picos(a.gestores[g])+'.':''}</p>`).join('')}
 <p>${extras?'Entre as horas com pelo menos cinco fronts, a maior taxa foi às '+hora(extras.hora)+', com '+venda(extras)+'. ':''}O ticket divide toda a receita líquida da hora pelos fronts. Um upsell pago depois entra na hora do pagamento, então a taxa pode passar de 100%. Ela não mede quantos compradores daquela hora aceitaram o upsell.</p>
 <h3>Em que hora cada grupo mais vendeu</h3>
 <p>Os números entre parênteses são fronts em cada hora de pico, somados nos dias da análise. A mesma venda pode aparecer em vários grupos. Use esses picos pra escolher o que testar, pois falta gasto por grupo pra medir lucro.</p>
 ${[['CTV','Criativos'],['leva','Levas'],['estrutura','Estruturas'],['conta','Contas']].map(([k,label])=>`<details><summary style="cursor:pointer;padding:9px 0">${label} por gestor</summary>${cortes(k)}</details>`).join('')}
 <p>As contas CA3, CA4, CA6 e CA7 em BRL do Maia usam America/Los_Angeles. O dia do Meta vira às 04h ou 05h de Brasília, conforme o horário de verão de lá. Às 02h daqui, por exemplo, a venda ainda cai no dia anterior lá. Alinhe os períodos antes de comparar gasto e receita.</p>
 <h3>Quanto dá pra confiar</h3>
 <p>Em ${a.dias.length} dias, incluindo o dia parcial, ${soma(t,'frontCoberto')} de ${total} fronts têm gasto associado. O gasto é estimado, só de Maia e Abade. As horas que já passaram hoje tiveram mais tempo pra acumular vendas. Com poucos pedidos, um upsell pode mudar o resultado todo.</p>
 <h3>Plano hora a hora em Brasília</h3>
 <p>Como referência pra teste, segure com menos de cinco fronts com gasto na hora. A partir daí, compare o retorno com a meta e confirme o padrão em dias completos antes de mexer. Cada linha cobre até a próxima hora.</p>
 ${t.map(r=>`<p><b>${hora(r.hora)} · ${acao(r)}</b><br>${nomes.map(g=>g+' '+a.gestores[g][r.hora].front).join(', ')} (fronts). Retorno de mídia — ${roi(r)} com ${r.frontCoberto||0} fronts cobertos. Na oferta toda, ${venda(r)}.</p>`).join('')}
 </article>`
}

// Por país: gasto Meta (paises_meta, dia da conta, BRL→USD) × pedidos pagos da UTMify (paises, país do comprador).
function countrySection(bag,end){
 const names=new Intl.DisplayNames('pt-BR',{type:'region'})
 const name=k=>({US:'EUA',GB:'Reino Unido',ZZ:'Sem país'}[k]||(()=>{try{return names.of(k)}catch{return k}})())
 const zero=()=>({f:0,u:0,a:0,b:0,cents:0,gasto:0,imp:0,click:0})
 const sum=rows=>rows.reduce((s,r)=>{for(const k in s)s[k]+=r[k]||0;return s},zero())
 const hasMeta=bag.some(d=>d.paises_meta)
 function group(list){
  const by={}
  for(const day of list){
   for(const [k,r] of Object.entries(day.paises||{}))by[k]=sum([by[k]||zero(),r])
   for(const [k,r] of Object.entries(day.paises_meta||{}))by[k]=sum([by[k]||zero(),r])
  }
  return Object.entries(by).filter(([,r])=>r.gasto>=0.01||r.f||r.u||r.cents).map(([k,r])=>({...r,k,label:name(k)}))
   .sort((a,b)=>b.gasto-a.gasto||b.f-a.f||b.cents-a.cents)
 }
 const rows=group(bag),total=sum(rows).f
 const pct=(r,n)=>n?Math.round(100*r.f/n)+'%':'—'
 const x2=v=>v==null?'—':v.toFixed(2).replace('.',',')+'×'
 const m=r=>({cpa:r.f&&r.gasto?r.gasto/r.f:null,roi:r.gasto?r.cents/100/r.gasto:null,cpm:r.imp?1000*r.gasto/r.imp:null,cpc:r.click?r.gasto/r.click:null})
 const labels=['País','Gasto','Fronts','% das fronts','Upsells','Fat. ('+moedaPainel.label()+')','CPA front','ROI','CPM','CPC (link)']
 function line(r,other=false,strong=false){
  const k=m(r)
  const values=[r.label,hasMeta?money(r.gasto):'—',r.f,pct(r,total),r.u,money(r.cents/100),k.cpa==null?(r.gasto>=0.01&&!r.f?'sem venda':'—'):money(k.cpa),x2(k.roi),k.cpm==null?'—':money(k.cpm),k.cpc==null?'—':money(k.cpc)]
  const attrs=[r.label,r.gasto,r.f,r.f,r.u,r.cents,k.cpa??'',k.roi??'',k.cpm??'',k.cpc??''].map((v,i)=>`data-p${i}="${esc(String(v))}"`).join(' ')
  const tone=k.roi==null?'':k.roi>=1.5?' class="positive"':k.roi<1?' class="negative"':''
  return `<tr ${attrs}${strong?' style="font-weight:600"':''}>${values.map((v,i)=>'<td'+(i===7?tone:'')+'>'+(i===0&&other?'<details class="warm"><summary>'+esc(v)+'</summary></details>':esc(String(v)))+'</td>').join('')}</tr>`
 }
 function grid(list,fold){
  const head=labels.map((v,i)=>`<th data-order="p${i}" tabindex="0" aria-sort="${i===1?'descending':'none'}">${v}</th>`).join('')
  const rest=fold?list.slice(12):[]
  const foot=rest.length?`<tfoot>${line({...sum(rest),label:'Outros ('+rest.length+(rest.length===1?' país':' países')+')'},true)}</tfoot>`:''
  return '<div class="t"><table><thead><tr>'+head+'</tr></thead><tbody>'+list.slice(0,list.length-rest.length).map(r=>line(r)).join('')+'</tbody>'+foot+'</table></div>'+(rest.length?'<div hidden>'+grid(rest,false)+'</div>':'')
 }
 const us=rows.filter(r=>r.k==='US'),world=rows.filter(r=>r.k!=='US')
 const cmp='<div class="t"><table><thead><tr>'+labels.map(v=>'<th>'+(v==='País'?'Comparação':v)+'</th>').join('')+'</tr></thead><tbody>'+line({...sum(us),label:'EUA'},false,true)+line({...sum(world),label:'Resto do mundo ('+world.filter(r=>r.gasto>=0.01).length+' com gasto)'},false,true)+'</tbody></table></div>'
 const week=group(dates.filter(d=>d>=addDays(end,-6)&&d<=end).map(d=>days[d]))
 const wu=sum(week.filter(r=>r.k==='US')),ww=sum(week.filter(r=>r.k!=='US'))
 const note=week.some(r=>r.gasto)?'EUA ROI '+x2(m(wu).roi)+' · CPA '+(m(wu).cpa==null?'—':money(m(wu).cpa))+' | Resto do mundo ROI '+x2(m(ww).roi)+' · CPA '+(m(ww).cpa==null?'—':money(m(ww).cpa)):''
 const info='<small>Gasto da Meta por país no dia de cada conta (contas em fuso de Los Angeles fecham 5 h depois), BRL convertido em USD; inclui aquecimento. Vendas e faturamento pelo país do comprador na UTMify, com upsell recuperado.'+(hasMeta?'':' Sem gasto por país neste período.')+'</small>'
 return box('Países','<div class="countries">'+(rows.length?cmp+grid(rows,true):'<small>Sem registros.</small>')+(note?'<small>Últimos 7 dias: '+note+'</small>':'')+info+'</div>')
}
document.addEventListener('toggle',e=>{
 if(e.target.matches('.countries details'))e.target.closest('.t').nextElementSibling.hidden=!e.target.open
},true)

// Seção Contas (inventário GM): contas_gm do dia (Meta, só leitura; cartão só true/false) + plano-contas.json (mantido pelo bot).
function inventorySection(bag){
 const day=[...bag].reverse().find(d=>d.contas_gm?.length)
 if(!day)return ''
 const gm=day.contas_gm,spend=new Map((day.contas||[]).map(a=>[a.conta,a.gasto||0]))
 const plan=planoContas||{},warm=new Set((plan.fila||[]).filter(f=>/aquec/i.test(f.acao||'')).flatMap(f=>f.contas||[]))
 const short=n=>n.replace(/^GM /,'')
 const live=new Set((day.campanhas||[]).filter(c=>/^ACTIVE$/i.test(c.status||'')).map(c=>c.conta))
 // Rodando = campanha com status ACTIVE na Meta agora (campanha pausada depois de gastar não conta).
 const running=gm.filter(a=>a.status===1&&live.has(a.conta))
 const free=gm.filter(a=>a.status===1&&a.cartao&&!running.includes(a))
 const nocard=gm.filter(a=>a.status===1&&!a.cartao)
 const debt=gm.filter(a=>a.status===3),off=gm.filter(a=>a.status===2)
 const why={1:'integridade',22:'outro'}
 const chip=(a,extra='')=>`<span class="gmchip${a.moeda==='BRL'?' brl':''}" title="${esc(a.conta)}${a.moeda==='BRL'?' · BRL: nada novo':''}">${esc(short(a.conta))}${extra}</span>`
 const groups=[
  ['Rodando hoje',running.sort((a,b)=>(spend.get(b.conta)||0)-(spend.get(a.conta)||0)),a=>chip(a,` <b>${money(spend.get(a.conta)||0)}</b> <em class="${warm.has(a.conta)?'warmtag':'goodtag'}">${warm.has(a.conta)?'aquecimento':'conta boa'}</em>`)],
  ['Disponíveis',free,a=>chip(a)],
  ['Sem cartão',nocard,a=>chip(a)],
  ['Em cobrança',debt,a=>chip(a)],
  ['Desativadas',off,a=>chip(a,` <em>${why[a.motivo]||'motivo '+a.motivo} · ${esc(a.moeda)}</em>`)]]
 const cards=[['Total de contas GM',gm.length],['Rodando hoje',running.length],['Disponíveis',free.length],['Sem cartão',nocard.length],['Em cobrança',debt.length],['Desativadas',off.length]]
  .map(([k,v])=>`<div class="gmcard"><small>${k}</small><strong>${v}</strong></div>`).join('')
 const lists=groups.map(([k,list,f])=>`<div class="gmgroup"><h3>${k} · ${list.length}</h3><div>${list.length?list.map(f).join(''):'<small>Nenhuma</small>'}</div></div>`).join('')
 const fila=(plan.fila||[]).map(f=>`<tr><td><b>${esc(f.quando)}</b></td><td>${(f.contas||[]).map(n=>chip(gm.find(a=>a.conta===n)||{conta:n,moeda:/BRL$/.test(n)?'BRL':'USD'})).join('')}</td><td>${esc(f.acao)}</td></tr>`).join('')
 const planHtml=plan.fila?`<div class="gmgroup"><h3>Plano de ação${plan.atualizado?' <small>· atualizado '+esc(plan.atualizado)+'</small>':''}</h3>${plan.regra?'<p class="gmrule">'+esc(plan.regra)+'</p>':''}<div class="t"><table><tr><th>Quando</th><th>Contas</th><th>Ação</th></tr>${fila}</table></div></div>`:''
 const css='<style>.gmcards{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin-bottom:14px}@media(max-width:800px){.gmcards{grid-template-columns:repeat(3,1fr)}}.gmcard{padding:12px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}.gmcard small{display:block;opacity:.75;font-size:12px}.gmcard strong{font-size:24px}.gmgroup{margin-top:12px}.gmgroup h3{font-size:14px;margin:0 0 6px}.gmgroup>div{display:flex;flex-wrap:wrap;gap:6px}.gmchip{display:inline-flex;gap:5px;align-items:center;padding:3px 8px;border-radius:7px;background:rgba(77,220,170,.1);border:1px solid rgba(77,220,170,.25);font-size:13px;white-space:nowrap;margin:2px 3px 2px 0}.gmchip.brl{background:rgba(255,255,255,.04);border-color:rgba(255,255,255,.12);color:#9aa3ab}.gmchip em{font-style:normal;font-size:11px;opacity:.8}.gmchip .goodtag{color:#58d39a;opacity:1}.gmchip .warmtag{color:#ffc44d;opacity:1}.gmrule{font-size:13px;line-height:1.5;opacity:.85;margin:0 0 8px}.gmgroup td{vertical-align:top}</style>'
 return box('Contas',css+`<div class="gmcards">${cards}</div>${lists}<small style="display:block;margin-top:10px">BRL em cinza: nada novo sobe em conta BRL. Status da Meta de ${day.atualizado_em?new Date(day.atualizado_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'—'} (BRT).</small>${planHtml}`)
}

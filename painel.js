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
function accountRows(rows){
 return rows.map(r=>{
  const spent=r.gasto*(r.moeda==='BRL'?5.5:1)
  const limit=r.dsl??Number(r.limite?.replace(/[^0-9,]/g,'').replace(',','.'))
  const pct=100*spent/limit
  const bar=viewSingle&&limit>0&&Number.isFinite(pct)?`<div class="track"><div style="width:${Math.min(100,pct)}%;${pct>90?'background:#ff8290':''}"></div></div><small class="${pct>90?'negative':''}">${pct>90?'⚠ ':''}${fmt(pct)}% · ${r.moeda} ${fmt(spent)} de ${fmt(limit)}</small>`:''
  return `<div class="item"><div class="row"><b>${esc(r.conta)}</b><b class="${tone(r.lucro)}">${money(r.lucro)}</b></div><small>Gasto ${money(r.gasto)} · ${vup(r)} vendas</small>${bar}</div>`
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
 return area('daily',title,rows,david?['fat']:['gasto','fat','lucro'],legend)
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
  return r
 })
 const rebuilt=points.some(p=>p.reconstruido)
 const salesOnly=david||(rebuilt&&points.every(p=>p.gasto==null))
 const badge=rebuilt?'<small style="color:#62ffc6;border:1px solid currentColor;border-radius:14px;padding:3px 9px">reconstruído</small>':''
 const title=current?'Hoje por hora':short(date)+' por hora'
 const buttons=['Acumulado','Por hora'].map((s,j)=>`<button class="${j===+hourDelta?'selected':''}" aria-pressed="${j===+hourDelta}" onclick="hourDelta=!!${j};render()">${s}</button>`).join('')
 return `<div class="row" style="flex-wrap:wrap;gap:8px;margin:20px 0 12px"><h2 style="margin:0">${title}</h2>${badge}<div class="manager hourMode">${buttons}</div></div>${rebuilt?'<small>Criação do pedido em Brasília · '+(salesOnly?'Sem gasto e lucro por hora':'Lucro estimado com imposto proporcional ao gasto')+'</small>':''}<div class="grid">`+
 area('salesHours','Vendas aprovadas por hora',changes,totals.some(r=>r.up_v)?['vendas_base','up_v']:['vendas'])+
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
 const left=Math.max(46,...[lo,hi].map(v=>ctx.measureText(fmt(v)).width+14))
 const start=rows[0].t,span=rows.at(-1).t-start
 const bars=canvas.id==='salesHours',step=(right-left)/rows.length
 const x=r=>canvas.id!=='daily'?left+step*(r.t+.5):left+(right-left)*(span?(r.t-start)/span:.5)
 const y=v=>top+(bottom-top)*(hi-v)/(hi-lo),zero=y(0)
 ctx.fillStyle='#a7bac5'
 ctx.textAlign='right'
 for(const v of [0,hi,hi/2,lo,lo/2].filter(v=>!bars||Number.isInteger(v)).filter((v,j,a)=>a.slice(0,j).every(u=>Math.abs(y(v)-y(u))>18))){
  ctx.fillText(fmt(v),left-9,y(v)+4)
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
 const tip=canvas.nextElementSibling
 tip.hidden=true
 canvas.onpointermove=canvas.onpointerdown=e=>{
  const pos=e.clientX-canvas.getBoundingClientRect().left
  const r=rows.reduce((a,b)=>Math.abs(x(a)-pos)<Math.abs(x(b)-pos)?a:b)
  tip.innerHTML=canvas.id!=='daily'?
   '<b>'+r.label+' · '+(r.hora||'sem amostra')+'</b><br>Vendas '+(r.up_v?(r.vendas_base??'—')+' + '+r.up_v+' upsell':(r.vendas??'—'))+' · Pendentes '+(r.pendentes??'—')+
   (david?['fat']:['fat','gasto','lucro']).map(k=>'<br>'+labels[k]+' '+money(r[k])).join(''):
   '<b>'+esc(r.label)+'</b>'+keys.map(k=>'<br>'+labels[k]+' '+money(r[k])).join('')
  tip.hidden=false
  tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x(r)+(x(r)>w/2?-tip.offsetWidth-8:8)))+'px'
 }
 canvas.onpointerleave=e=>{if(e.pointerType!=='touch')tip.hidden=true}
}
document.addEventListener('pointerdown',e=>document.querySelectorAll('.plot div').forEach(t=>t.hidden=true),true)
function renderLessons(items){
 return items.map(([date,lesson,evidence,confidence])=>`<div class="event"><time>${esc(date)}</time><div><span class="lessonBadge">Confiança ${esc(confidence)}</span><p>${esc(lesson)}</p><small>Evidência: ${esc(evidence)}</small></div></div>`).join('')||'ainda sem aprendizados'
}
function timeline(events,rows){
 return (events||[]).map(([time,event,state])=>`<div class="event ${state||''}"><time>${esc(time)}</time><div>${state==='aguardando'?'<span class="lessonBadge">aguardando</span> ':''}${esc(event)}</div></div>`).join('')+(rows.length?`<details><summary>Movimentações do fechamento</summary>${rows.map(r=>'<div class="item">'+esc(r.detalhe)+'</div>').join('')}</details>`:'')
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
 window.historyHours=a
 const options=[...Object.keys(a.gestores),...a.cortes.map(x=>[x.gestor,x.tipo,x.nome].join(' · '))]
 const old=root.dataset.owner==gestor?root.querySelector('select')?.value:['Maia','Abade','David'][gestor];root.dataset.owner=gestor
 root.innerHTML=`<style>
 #padroes{margin:24px 0 80px;padding:16px;background:#101f30;border-radius:16px;font-size:14px}
 #padroes select{max-width:100%;background:#172e43;color:white;border-radius:8px;padding:9px}
 #padroes p{line-height:1.5;color:#bacada}
 #padroes td,#padroes th{padding:8px;white-space:nowrap;text-align:right}
 #padroes table{width:100%;font-variant-numeric:tabular-nums}
 </style><h2>Análise de horários e padrões</h2>
 <p>SPY · Histórico completo em Brasília · ${a.dias.length} dias desde ${a.dias[0]} · Hoje parcial</p>
 <div id="nowHours"></div><details><summary>Panorama geral · todos</summary><strong style="color:#62ffc6">${a.resumo}</strong>
 <p>Maior ROI em 3 horas consecutivas com pelo menos 5 fronts. Gasto estimado pela variação dos acumulados, incluindo aquecimento. ROI e CPA usam só períodos com gasto informado de Maia e Abade. David entra no volume.</p></details>
 <select aria-label="Gestor ou corte histórico"></select><details><summary>Ver 24 horas</summary><div class="serie"></div>
 <p>Média diária e participação em fronts. Taxa = upsells por 100 fronts. Ticket = receita líquida por front, incluindo upsells. Cada pedido conta na hora do pedido pago. Valores em US$.</p>
 </details><details class="week"><summary>Fronts por dia e hora · Total</summary><div class="mapa" style="overflow:auto"></div></details><details><summary>Plano e metodologia · todos</summary>${leituraHoraria(a)}</details>`
 const sel=root.querySelector('select')
 options.forEach(label=>sel.add(new Option(label,label)))
 if(options.includes(old))sel.value=old
 const table=(headers,rows)=>'<table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>'
 const fmt=x=>x==null?'—':x.toLocaleString('pt-BR',{maximumFractionDigits:2})
 sel.onchange=()=>{
  const series=a.gestores[sel.value]||a.cortes[sel.selectedIndex-4].horas
  const h=Number(new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(new Date()))
  const hours=[h,(h+1)%24,(h+2)%24]
  const tip=x=>x.roi==null||x.frontCoberto<5?'Segurar':x.roi>=2?'Escalar':x.roi<1?'Cortar':'Segurar'
  root.querySelector('.week').hidden=a.dias.length<7||!a.semana.flat().some(Boolean)
  $('#nowHours').innerHTML='<h3>Agora e próximas horas · BRT</h3><div style="overflow:auto">'+table(['Histórico',...hours.map(n=>n+'h')],[sel.value,...['Maia','Abade','David'].filter(n=>n!==sel.value)].map(n=>'<tr><th>'+esc(n)+'</th>'+hours.map(i=>{
    const x=(n===sel.value?series:a.gestores[n])[i]
    return '<td class="'+heatROI(x.roi)+'">'+tip(x)+'<br>'+roi(x.roi)+' · '+x.front+' vendas</td>'
  }).join('')+'</tr>'))+'</div><small>Primeira linha = seleção. Segurar sem gasto ou com menos de 5 vendas cobertas. Cortar abaixo de 1×, testar escala a partir de 2×. Confirme o resultado atual.</small>'
  const paid=series.some(x=>x.gasto!=null)
  const headers=['Hora','Front','Upsell','Taxa %','Ticket','Média','% do dia','Receita']
  if(paid)headers.push('Gasto','ROI ×','CPA')
  root.querySelector('.serie').innerHTML='<div style="overflow:auto;margin-top:12px">'+table(headers,series.map(x=>{
   const row=[x.front,x.upsell,x.taxa,x.ticket,x.media,x.percentual,x.receita]
   if(paid)row.push(x.gasto,x.roi,x.cpa)
   return `<tr><th style="color:${x.sinal==='Pico'?'#62ffc6':x.sinal?'#ffb677':'inherit'}">${x.hora}h ${x.sinal||''}</th>${row.map(v=>'<td>'+fmt(v)+'</td>').join('')}</tr>`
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
 const venda=r=>r.front?fmt(r.taxa)+' upsells a cada 100 fronts e ticket de US$ '+fmt(r.ticket):'sem base pra calcular taxa e ticket'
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
 <p>${lucro?`Das ${lucro.periodo}, o melhor bloco de três horas devolveu US$ ${fmt(lucro.roi)} por dólar de anúncio, com ${lucro.n} vendas iniciais (fronts) com gasto registrado. ${lucro.roi>1?'Sobrou US$ '+fmt(lucro.roi-1)+' por dólar antes dos demais custos.':'Até o melhor bloco ficou no empate ou abaixo.'} Olhando hora por hora, deu ${lucro.rs.map(r=>hora(r.hora)+' com '+roi(r)).join(', ')}. Confira cada hora antes de subir a verba.`:'Ainda falta gasto ou volume pra comparar blocos de três horas.'}</p>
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

const heatROI=v=>v==null?'':v>=2?'positive':v>=1.5?'amber':'negative'
let billingRows=[]
function paintBilling(){
 const el=document.getElementById('billing')
 if(!el)return
 const bad=billingRows.filter(x=>x.status!==1)
 el.innerHTML=!billingRows.length?'Vigia sem leitura':!bad.length?'Todos os cartões sem alerta de cobrança no vigia':bad.map(x=>'<div class="item"><a target="_blank" rel="noopener" href="https://business.facebook.com/billing_hub/payment_activity?asset_id='+encodeURIComponent(x.id)+'">'+esc(x.name||x.id)+' · '+({2:'Desativada',3:'Pagamento pendente'}[x.status]||'Conferir status')+' ↗</a></div>').join('')
}
const choices={}
function explorer(el,rows,ad,isToday){
 const key=ad?'nome':'campanha', pref=choices[gestor+key]??={}
 const tools=document.createElement('div'),body=document.createElement('div')
 tools.className='tools'
 el.append(tools,body)
 function select(k,opts){
  const s=document.createElement('select')
  s.ariaLabel=labels[k]||k
  for(const [value,label] of opts)s.add(new Option(label,value))
  if(opts.some(o=>o[0]===pref[k]))s.value=pref[k]
  pref[k]=s.value
  s.onchange=()=>{pref[k]=s.value;draw()}
  tools.append(s)
 }
 select('Ordenar',(david?['vendas','fat']:['lucro','roi','vendas','fat','gasto']).map(k=>[k,labels[k]]))
 select('Ordem',[['desc','Maior ↓'],['asc','Menor ↑']])
 const filters=ad?['conta','leva']:['conta','leva','estrutura','status']
 const list=rows.map(r=>({...r,status:situation(r).replace(/ pela regra.*/,'')}))
 for(const k of filters)select(k,[['',labels[k]],...[...new Set(list.map(r=>r[k]).filter(Boolean))].sort().map(v=>[String(v),v])])
 function draw(){
  const k=pref.Ordenar
  const selected=list.filter(r=>filters.every(f=>!pref[f]||String(r[f])===pref[f])).sort((a,b)=>(pref.Ordem==='desc'?1:-1)*(b[k]-a[k]))
  const warm=r=>!ad&&(r.tipo==='Aquecimento'||/engajamento|aquecimento/i.test(r.campanha))
  const main=selected.filter(r=>!warm(r))
  const grid=rs=>table(rs.map(x=>upTag(x,key)),key+(david?' vendas fat ticket pendentes':' roi vendas lucro gasto fat conta leva estrutura status imposto resultado'))
  const lost=main.filter(r=>r.status==='Ativa'&&r.gasto>0&&r.vendas===0)
  body.innerHTML=(!ad&&isToday&&!david?'<details><summary class="negative">Ativas sem vender · '+lost.length+' · '+money(lost.reduce((a,x)=>a+x.gasto,0))+'</summary>'+grid(lost)+'</details>':'')+grid(main)+(!selected.length?'<small>Sem resultados</small>':'')
  const grouped=Map.groupBy(selected.filter(warm),x=>x.conta)
  if(grouped.size){
   const box=document.createElement('div')
   box.className='warmBox'
   box.innerHTML='<h3>Aquecimento (total por conta)</h3>'
   for(const [name,rs] of grouped)
    box.insertAdjacentHTML('beforeend','<details><summary>'+esc(name)+' · '+rs.length+' · '+money(rs.reduce((a,x)=>a+x.gasto,0))+'</summary>'+grid(rs)+'</details>')
   body.append(box)
  }
  if(!abade){
   const traffic=main.flatMap(r=>{
    if(!r.insights?.length||r.insights.some(x=>!x)||new Set(r.insights.map(x=>x.currency)).size!==1)return []
    const sum=k=>r.insights.reduce((n,x)=>n+x[k],0),cost=sum('cost'),im=sum('im'),click=sum('click'),ic=sum('ic')
    return [{[key]:r[key],moeda:r.insights[0].currency,cpm:im?fmt(cost*1000/im):'—',cpc:click?fmt(cost/click):'—',ctr:im?fmt(click*100/im)+'%':'—',ic,cpi:ic?fmt(cost/ic):'—'}]
   })
   Object.assign(labels,{cpm:'CPM',cpc:'CPC',ctr:'CTR',ic:'IC',cpi:'Custo/IC'})
   body.insertAdjacentHTML('beforeend','<details><summary>Meta · Tráfego de link e checkout · '+traffic.length+'/'+main.length+'</summary><small>Dia da conta · moeda original · apenas linhas com cobertura</small>'+table(traffic,key+' moeda cpm cpc ctr ic cpi')+'</details>')
  }
 }
 draw()
}
function organize(d,isToday){
 const panel=$('#panel'),top=panel.querySelector('.metrics')
 $('#filters summary').textContent=[['Maia','Abade','David'][gestor],tipo,upsell,full?'Completo':'Resumo'].filter(Boolean).join(' · ')+' ▾'
 if(window.historyHours)mostrarPadroes(window.historyHours)
 const links=[]
 function area(id,title,match){
  let el=[...panel.querySelectorAll('section')].find(s=>match.test(s.querySelector('h2')?.textContent||''))
  if(!el){el=document.createElement('section');top.after(el);el.innerHTML='<h2>'+title+'</h2>'}
  el.id=id;el.classList.add('inspect')
  links.push([id,title])
  return el
 }
 for(const ad of [false,true]){
  const el=area(ad?'ads':'camps',ad?'Anúncios':'Campanhas',ad?/^Anúncios (vencedores|com venda)/:/^Campanhas$/)
  el.replaceChildren(el.querySelector('h2'))
  if(ad&&el.parentElement===panel)$('#camps').after(el)
  explorer(el,ad?d.anuncios:d.campanhas,ad,isToday)
 }
 const acc=area('accounts','Contas',/^Contas/)
 if(!abade){acc.querySelector('h2').insertAdjacentHTML('afterend','<div id="billing"></div>');paintBilling()}
 if(!panel.querySelector('h2')||![...panel.querySelectorAll('h2')].some(x=>/^Levas/.test(x.textContent)))panel.insertAdjacentHTML('beforeend',box('Levas',ranking(groups(d.campanhas,'leva'),true)))
 area('batches','Levas',/^Levas/)
 if(!david)area('spend','Gasto',/^Gasto$/).insertAdjacentHTML('beforeend',splitSpend(d.campanhas)+table(d.contas,'conta gasto imposto'))
 if(!abade){
  const log=area('changes','Otimizações',/^O que subiu/)
  log.innerHTML='<h2>O que subiu e mudou</h2>'+actionLog(d.eventos)+'<details><summary>Subidas do dia · '+d.subidas.length+'</summary>'+table(d.subidas,'estrutura quantidade detalhe')+'</details>'
  if(full)log.insertAdjacentHTML('beforeend','<details><summary>O que aprendemos</summary>'+renderLessons(lessons)+'</details>')
 }
 links.push(['padroes','Horários'])
 top.after(Object.assign(document.createElement('div'),{className:'jump',innerHTML:links.map(([id,t])=>'<a href="#'+id+'">'+t+'</a>').join('')}))
}
function actionLog(events){
 const results=events.filter(x=>/^Otimização \(resultado\)/i.test(x[1]))
 const score=xs=>'<b class="positive">'+xs.filter(x=>x[2]==='ajudou').length+' ajudaram</b> · <b class="negative">'+xs.filter(x=>x[2]==='piorou').length+' pioraram</b>'
 const line=([t,e,s])=>{
  const [what,why]=e.split('|')[0].split(/por quê:/i)
  return '<details class="log"><summary><b class="'+(s==='ajudou'?'positive':s==='piorou'?'negative':'amber')+'">'+esc(s||t)+'</b> · '+esc(what.slice(0,84))+(why?' · '+esc(why.slice(0,55)):'')+'</summary>'+esc(t+' '+e.replace(/campanha antes:/ig,'Campanha no dia até a ação:').replace(/ROI geral do dia antes:/ig,'ROI de todas as campanhas no mesmo dia até a ação:'))+'</details>'
 }
 const scale=events.filter(([,e])=>/^Otimização:/i.test(e)&&(/escala|duplic/i.test(e.split('|')[0])||((m)=>m&&+m[2]>+m[1])(e.match(/US\$ (\d+) → US\$ (\d+)/))))
 let html=score(results)+'<details class="log"><summary>Experimentos de escala · '+scale.length+'</summary>'
 for(const [k,xs] of Map.groupBy(scale,x=>/duplic/i.test(x[1].split('|')[0])?'Duplicação':'Orçamento'))html+=k+' · '+score(xs)+xs.map(line).join('')
 html+='</details>'
 for(const [t,xs] of Map.groupBy([...events].reverse(),x=>x[0].slice(0,-3)))html+='<details class="log"><summary>'+esc(t)+'h · '+xs.length+' registros</summary>'+xs.map(line).join('')+'</details>'
 return html
}

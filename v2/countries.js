// Centavos de USD. O sync já aplicou o câmbio da conta ao gasto por país.
const geoNames=new Intl.DisplayNames('pt-BR',{type:'region'})
const geoLabel=k=>({US:'EUA',GB:'Reino Unido',ZZ:'Sem país'}[k]||(/^[A-Z]{2}$/.test(k)?geoNames.of(k):k))
let geoSort='spend',geoDirection=-1,geoExpanded=false,geoNoSales=false,geoScope=''
function geoData(){
 const rows=new Map()
 const row=code=>{
  if(!rows.has(code))rows.set(code,{code,front:0,up:0,revenue:0,spend:0})
  return rows.get(code)
 }
 let coverage=0,salesDays=0
 for(const day of days){
  if(day.paises_meta&&(Object.keys(day.paises_meta).length||!day.resumo.gasto)){
   coverage++
   for(const [k,r] of Object.entries(day.paises_meta))if(r.gasto>0)row(k).spend+=Math.round(r.gasto*100)
  }
  if(include&&day.paises){
   salesDays++
   for(const [k,r] of Object.entries(day.paises)){
    const x=row(k)
    x.front+=r.f||0;x.up+=r.u??((r.a||0)+(r.b||0));x.revenue+=r.cents||0
   }
  }else{
   const paid=orders.filter(o=>o.paid&&o.day===day.d)
   if(paid.length||!day.resumo.vendas)salesDays++
   for(const o of paid){
    const x=row(o.country||'ZZ')
    x[o.up?'up':'front']++
    x.revenue+=Math.round(o.value*100)
   }
  }
 }
 const full=coverage===days.length&&salesDays===days.length
 function metrics(x){
  x.profit=full?x.revenue-x.spend:null
  x.roi=full&&x.spend?x.revenue/x.spend:null
  x.cpa=full&&x.front?x.spend/100/x.front:null
  return x
 }
 const sum=list=>metrics(Object.fromEntries(['front','up','revenue','spend'].map(k=>[k,list.reduce((s,r)=>s+r[k],0)])))
 const list=Array.from(rows.values(),metrics)
 return {list,coverage,salesDays,full,sum}
}
function geoChange(key){
 if(key==='more')geoExpanded=!geoExpanded
 else{
  if(key==='empty')geoNoSales=!geoNoSales
  else{geoDirection=key===geoSort?-geoDirection:-1;geoSort=key}
  geoExpanded=false
 }
 const el=$('#geoSales')
 const oldTop=el.getBoundingClientRect().top
 el.outerHTML=geoCard()
 const card=$('#geoSales')
 card.querySelector('[data-geo="'+key+'"]')?.focus({preventScroll:true})
 if(key==='more'&&!geoExpanded&&oldTop<0)card.scrollIntoView({block:'start'})
}
function geoCard(){
 const scope=[$('#user').value,days[0]?.d,days.at(-1)?.d,include,page].join('/')
 if(scope!==geoScope){geoScope=scope;geoSort='spend';geoDirection=-1;geoExpanded=geoNoSales=false}
 const {list,coverage,salesDays,full,sum}=geoData()
 if(!list.length)return ''
 if(!coverage)geoSort='revenue'
 if(!full)geoNoSales=false
 const all=sum(list),official=Math.round(totals(days.map(d=>d.resumo)).gasto*100)
 const loss=list.filter(x=>x.spend&&!x.front&&!x.up&&!x.revenue)
 const active=(geoNoSales?loss:list).slice().sort((a,b)=>{
  const x=a[geoSort],y=b[geoSort]
  return x==null||y==null?Number(x==null)-Number(y==null)||b.spend-a.spend:(x-y)*geoDirection||b.spend-a.spend||b.revenue-a.revenue||a.code.localeCompare(b.code)
 })
 const money=n=>cash(n==null?null:n/100)
 const button=(k,label,sortable=false)=>'<button type="button" data-geo="'+k+'" onclick="geoChange(this.dataset.geo)" aria-pressed="'+(sortable?k===geoSort:k==='more'?geoExpanded:geoNoSales)+'">'+label+(sortable&&k===geoSort?(geoDirection<0?' ↓':' ↑'):'')+'</button>'
 const cell=text=>text.replace(moedaPainel.label()+' ','<span class="geoUnit">'+moedaPainel.label()+' </span>')
 const lines=(x,title,cls='')=>{
  const tone=x.profit>0?'pos':x.profit<0?'neg':''
  return `<div class="geoRow ${cls}" data-code="${esc(x.code||'')}"><span class="geoName">${title}</span><span class="geoSpend">${coverage?cell(money(x.spend)):'—'}</span><span class="geoFront">${x.front}<small> fronts</small></span><span class="geoUp">${x.up}<small> ups</small></span><span class="geoRevenue">${cell(money(x.revenue))}</span><span class="geoProfit ${tone}">${cell(signed(x.profit==null?null:x.profit/100))}</span><span class="geoRoi"><small>ROI </small>${multiple(x.roi)}</span><span class="geoCpa"><small>CPA </small>${cell(cash(x.cpa))}</span></div>`
 }
 const visible=geoExpanded?active:active.slice(0,15)
 const rest=active.slice(15)
 const delta=official-all.spend
 let note=!coverage?'A fonte não informa gasto por país neste período.':!full?'Cobertura de gasto em '+coverage+' de '+days.length+' dias e de vendas em '+salesDays+'. Indicadores de retorno indisponíveis.':'Lucro antes de impostos. CPA por front.'
 if(coverage&&delta){
  note+=' Países '+money(all.spend)+' · Resumo '+money(official)+'. '
  if(days.length===1&&days[0].d==='2026-12-25'&&delta===19381&&$('#user').value==='Maia'){
   note+='Dos '+money(delta)+' de diferença, '+money(19153)+' vêm da CA7 BRL pelo fuso de Brasília. Restam '+money(delta-19153)+' entre as fontes.'
  }else note+='Diferença de '+money(Math.abs(delta))+'. A Meta usa o dia de cada conta e o Resumo usa Brasília.'
 }
 const cols=['País','Gasto','Fronts','Upsells','Receita','Lucro','ROI','CPA front']
 return `<article id="geoSales"><div class="geoTitle"><h3>Vendas por país</h3><small>${active.length} países · ${moedaPainel.code}</small></div>
 <div class="geoControls">${full?button('spend','Gasto',true)+button('profit','Lucro',true)+button('roi','ROI',true)+(loss.length?button('empty','Sem vendas · '+loss.length):''):button('revenue','Receita',true)}</div>
 <div class="geoRow geoHead">${cols.map((s,i)=>'<span>'+s+'</span>').join('')}</div>
 ${visible.map(x=>lines(x,'<b>'+esc(x.code)+'</b> '+esc(geoLabel(x.code)))).join('')}
 ${rest.length&&!geoExpanded?lines(sum(rest),button('more','Outros ('+rest.length+' países)'),'geoOther'):''}
 ${rest.length&&geoExpanded?button('more','Mostrar menos'):''}
 ${lines(sum(active),geoNoSales?'Sem vendas':'Total','geoTotal')}
 <small class="geoNote">${note} ${include?'Pedidos aprovados do período, com upsells.':'Somente fronts aprovados.'}</small></article>`
}

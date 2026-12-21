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

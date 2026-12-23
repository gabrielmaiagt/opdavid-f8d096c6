const moedaPainel=(()=>{
 const key='radar.currency'
 let code='USD',rate=5.5,stamp=null,redraw
 try{if(localStorage.getItem(key)==='BRL')code='BRL'}catch{}
 const label=()=>code==='BRL'?'R$':'US$'
 const num=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
 // As métricas são USD. Só limites e orçamentos nativos recebem a moeda da conta.
 const convert=(v,from='USD')=>from===code?v:code==='BRL'?v*rate:v/rate
 const money=(v,from='USD')=>v==null||!Number.isFinite(v)?'—':(v<0?'−':'')+label()+' '+num(Math.abs(convert(v,from)))
 const text=s=>typeof s!=='string'?s:s.replace(/(US\$|R\$|\$)\s*(-?\d+(?:[.,]\d+)*)/g,(all,unit,raw)=>{
  const n=Number(raw.includes(',')||/\.\d{3}$/.test(raw)?raw.replaceAll('.','').replace(',','.'):raw)
  return Number.isFinite(n)?money(n,unit==='R$'?'BRL':'USD'):all
 })
 function paint(){
  const btn=document.getElementById('fxSwitch')
  if(!btn)return
  btn.setAttribute('aria-pressed',String(code==='BRL'))
  btn.title=code==='BRL'?'Mostrar em dólares':'Mostrar em reais'
  btn.innerHTML='<b>'+label()+' ⇄</b><span>US$ 1 = R$ '+rate.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:4})+'</span><small>'+(stamp?new Date(stamp).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' BRT':'padrão')+'</small>'
  document.querySelectorAll('[data-fx-code]').forEach(el=>el.textContent=code)
 }
 function mount(fn){
  redraw=fn
  const btn=document.getElementById('fxSwitch')
  btn.onclick=()=>{
   code=code==='USD'?'BRL':'USD'
   try{localStorage.setItem(key,code)}catch{}
   paint();redraw()
  }
  window.addEventListener('storage',e=>{
   if(e.key!==key)return
   code=e.newValue==='BRL'?'BRL':'USD'
   paint();redraw()
  })
  paint()
 }
 async function refresh(fetchQuote){
  try{
   const data=await fetchQuote()
   if(data?.rate>0&&Number.isFinite(data.rate)&&(!stamp||data.timestamp>=stamp)){
    rate=data.rate;stamp=data.timestamp
    paint()
   }
  }catch{}
 }
 return {money,convert,label,text,mount,refresh,get code(){return code},get rate(){return rate}}
})()

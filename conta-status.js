// Situação da conta de anúncio na Meta (V1 e V2). Só status e saldo devedor, nada de pagamento.
const contaStatus=(()=>{
 // Contas que o Gabriel abandonou e não vai pagar: aparecem em cinza e ficam fora do aviso. Editar aqui.
 const ABANDONADAS=['GM CA1 BRL','GM CA7 BRL']
 const NOMES={1:'Ativa',2:'Desativada',3:'Em cobrança',7:'Em análise',8:'Pendente de acerto',9:'Período de carência',100:'Pendente de encerramento',101:'Encerrada',201:'Ativa',202:'Encerrada'}
 const fmt=(v,cur)=>v==null?'':(cur==='BRL'?'R$ ':'US$ ')+Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
 const short=(v,cur)=>(cur==='BRL'?'R$ ':'US$ ')+Math.round(v).toLocaleString('pt-BR')
 function of(a){
  const code=a?.status_meta==null?null:Number(a.status_meta)
  if(code==null)return null
  const cur=a.moeda||a.conta?.match(/(BRL|USD)$/)?.[0]
  let label=NOMES[code]||'Status '+code,tone=code===1||code===201?'ok':code===2||code===101||code===202?'off':'pending'
  const debt=code===3||code===9
  if(debt){
   tone='debt'
   if(a.saldo>0)label+=' · '+fmt(a.saldo,cur)
   if(ABANDONADAS.includes(a.conta)){label='Em cobrança · abandonada';tone='muted'}
  }
  return {code,label,tone,debt,alert:debt&&!ABANDONADAS.includes(a.conta),saldo:a.saldo,moeda:cur}
 }
 function chip(a){
  const s=of(a)
  return s?'<span class="cstatus '+s.tone+'" title="Status da conta na Meta (código '+s.code+')">'+s.label+'</span>':'—'
 }
 // contas: lista com conta, moeda, status_meta, saldo. jump: nome da função global chamada com o nome da conta.
 function banner(contas,jump){
  const seen=new Map()
  for(const a of contas||[])if(a?.conta)seen.set(a.conta,a)
  const list=[...seen.values()].filter(a=>of(a)?.alert)
  if(!list.length)return ''
  const n=list.length,word=n===1?'conta em cobrança':'contas em cobrança'
  const items=list.map(a=>{const s=of(a);return '<button type="button" onclick="'+jump+'(\''+String(a.conta).replace(/'/g,'')+'\')">'+a.conta+(s.saldo>0?' ('+short(s.saldo,s.moeda)+')':'')+(s.code===9?' · carência':'')+'</button>'}).join(', ')
  return '<div class="debtAlert" role="alert"><b>'+n+' '+word+':</b> '+items+'</div>'
 }
 const css='.cstatus{display:inline-block;padding:1px 7px;border-radius:5px;font-size:12px;font-weight:600;white-space:nowrap;border:1px solid transparent}'+
  '.cstatus.ok{color:#58d39a;background:rgba(77,200,140,.12)}.cstatus.off{color:#c9c9d3;background:rgba(255,255,255,.06)}'+
  '.cstatus.pending{color:#ffc44d;background:rgba(255,196,77,.12)}.cstatus.debt{color:#fff;background:#c2410c;border-color:#f97316}'+
  '.cstatus.muted{color:#9999a5;background:rgba(255,255,255,.04);font-weight:500}'+
  '.debtAlert{margin:10px 0 14px;padding:12px 14px;border-radius:10px;background:#7c2d12;border:1px solid #f97316;color:#fff;font-size:14px;line-height:1.5}'+
  '.debtAlert b{font:inherit;font-weight:700;display:inline;margin:0}.debtAlert button{background:none;border:0;padding:0;color:#fed7aa;font:inherit;font-weight:600;text-decoration:underline;cursor:pointer}'
 if(typeof document!=='undefined'){const st=document.createElement('style');st.textContent=css;document.head.append(st)}
 return {ABANDONADAS,of,chip,banner}
})()
if(typeof module!=='undefined')module.exports=contaStatus

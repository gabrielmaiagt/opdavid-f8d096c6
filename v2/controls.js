// O identificador público do navegador não autoriza ações. Cada ação exige aprovação no Mac.
function controlMac(){return /Mac/.test(navigator.platform)&&navigator.maxTouchPoints<2&&!/iPhone|iPad|iPod/.test(navigator.userAgent)}
const verifiedRows=new Map()
let canEdit=false,editing=false,checking=false
const controlErrors={invalid:'Valor inválido.',offline:'Ponte ou Gerenciador indisponível. Só no Mac.',pair:'Este navegador não está vinculado ao Mac.',scope:'Campanha fora das contas Maia disponíveis hoje.',limit:'Confira o limite da conta e o teto diário.',same:'Valor já aplicado.',cancel:'Alteração cancelada.',busy:'Aguarde a confirmação anterior.',refused:'A Meta recusou a alteração.',verify:'Estado não confirmado. Confira na Meta antes de tentar novamente.',changed:'A campanha mudou. Confira os valores antes de tentar de novo.'}
function controlNotice(message){
 let p=$('#controlNotice')
 if(!p){p=document.createElement('div');p.id='controlNotice';p.setAttribute('role','status');document.body.append(p)}
 p.textContent=message;p.hidden=false
 clearTimeout(p.timeout);p.timeout=setTimeout(()=>p.hidden=true,6500)
}
async function localCall(body){
 const key='maia.v2.browser'
 const client=localStorage.getItem(key)
 const response=await fetch('http://127.0.0.1:19473/v2',{method:'POST',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json','X-David-V2':'1'},body:JSON.stringify({...body,client}),signal:AbortSignal.timeout(body.acao==='ping'?4500:170000)})
 const data=await response.json()
 if(!response.ok)throw Error(data.error)
 if(body.acao==='ping'&&!client)localStorage.setItem(key,data.client)
 return data
}
function currentMaia(){
 return page===1&&level===1&&$('#user').value==='Maia'&&days.length===1&&days[0].d===new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
}
function applyVerified(r){
 if(!currentMaia())return
 const live=verifiedRows.get(r.campanha_id)
 if(!live||live.at<=Date.parse(days[0].atualizado_em))return
 r.status=live.status;r.parentPaused=live.status==='PAUSED'
 r.budget=live.budget/100;r.budgetCurrency=live.currency
}
function enableControls(){
 const hint=document.querySelector(".macHint")
 if(hint){
  hint.hidden=canEdit&&controlMac()
  hint.textContent=controlMac()?'Só no Mac · conectar':'Edição só no Mac'
  if(controlMac()){
   hint.title='Permita o acesso à rede local no navegador e verifique a ponte'
   hint.onclick=async()=>{await checkBridge();if(!canEdit)controlNotice(hint.title)}
  }
 }

 for(const button of document.querySelectorAll('[data-edit]')){
  const off=!controlMac()||!canEdit||!currentMaia()
  button.disabled=off||editing||button.dataset.edit==='blocked'
  button.title=off?'Só no Mac com a ponte ligada · Maia hoje':button.dataset.hint
 }
}
async function checkBridge(){
 enableControls()
 if(!controlMac()||!currentMaia()||checking)return
 checking=true
 try{await localCall({acao:'ping'});canEdit=true}catch{canEdit=false}
 finally{checking=false;enableControls()}
}
window.addEventListener('focus',checkBridge)
async function submitCampaign(r,acao,valor){
 if(!controlMac()||!currentMaia()||!canEdit||editing)return
 editing=true;enableControls()
 controlNotice('Confirme a alteração na janela do Mac.')
 try{
  const live=await localCall({campanha_id:r.campanha_id,acao,valor})
  if(live.id!==r.campanha_id)throw Error('verify')
  verifiedRows.set(live.id,live)
  if(currentMaia()){
   gridView=gridSnapshot().gridView
   render()
  }
  controlNotice('Meta confirmou · '+(live.status==='ACTIVE'?'Ativa':'Pausada')+' · '+cash(live.budget/100,live.currency)+'/dia')
 }catch(e){
  if(!controlErrors[e.message])canEdit=false
  controlNotice(controlErrors[e.message]||'Sem confirmação. Confira na Meta antes de tentar novamente.')
 }finally{editing=false;enableControls()}
}
function campaignControls(tr,r){
 if(level!==1||$('#user').value!=='Maia')return
 const on=r.status==='ACTIVE',valid=['ACTIVE','PAUSED'].includes(r.status)
 const code=r.conta?.match(/(BRL|USD)$/)?.[0]
 const blocked=r.accountStatus!==1||r.allRejected
 const toggle=document.createElement('button')
 toggle.type='button';toggle.className='powerSwitch'
 toggle.setAttribute('role','switch');toggle.setAttribute('aria-checked',String(on))
 toggle.dataset.hint=(on?'Pausar ':'Ativar ')+r.campanha
 toggle.setAttribute('aria-label',toggle.dataset.hint)
 toggle.dataset.edit=valid&&(on||!blocked)?'status':'blocked'
 toggle.onclick=()=>submitCampaign(r,on?'desligar':'ligar')
 toggle.disabled=true
 tr.querySelector('.state').prepend(toggle)
 const cell=tr.cells[1]
 const edit=document.createElement('button')
 edit.type='button';edit.className='budgetEdit';edit.disabled=true
 edit.dataset.edit=blocked||!code||!r.budget?'blocked':'budget'
 edit.dataset.hint='Editar orçamento diário · '+r.campanha
 edit.setAttribute('aria-label',edit.dataset.hint)
 edit.textContent=budget(r)
 edit.onclick=()=>{
  const input=document.createElement('input')
  input.className='budgetInput';input.inputMode='decimal'
  input.value=r.budget.toFixed(2).replace('.',',')
  input.setAttribute('aria-label','Orçamento diário em '+code)
  const restore=()=>cell.replaceChildren(edit)
  input.onblur=restore
  input.onkeydown=e=>{
   if(e.key==='Escape')restore()
   if(e.key!=='Enter')return
   e.preventDefault()
   const text=input.value.trim()
   const cents=Math.round(Number(text.replace(',','.'))*100)
   if(!/^\d{1,5}([.,]\d{1,2})?$/.test(text)||cents<1||cents>(code==='USD'?100000:550000)){controlNotice('Limite diário de '+(code==='USD'?'US$ 1.000':'R$ 5.500')+' ou o limite menor da conta.');return}
   restore()
   if(cents!==Math.round(r.budget*100))submitCampaign(r,'orcamento',cents)
  }
  cell.replaceChildren(input);input.focus();input.select()
  controlNotice('Digite na moeda da conta · '+code+' por dia · Enter para confirmar ou Esc para cancelar')
 }
 cell.replaceChildren(edit)
}

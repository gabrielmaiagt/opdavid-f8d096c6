const levels=['Contas','Campanhas','Conjuntos','Anúncios']
const levelIcons=['M3 6h18v14H3z M8 6V3h8v3 M3 11h18','M3 6h7l2 2h9v12H3z','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 4h18v16H3z M4 17l5-5 4 4 3-3 5 5 M15 8h2']
function strokeIcon(path){
 return '<svg class="icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
}
let sortPreference={sort:4,dir:-1}
const freshView=()=>({q:'',status:'',moeda:'',idade:'',...sortPreference,top:0,left:0})
let selectedSet=null
let gridView=freshView(),parents=[]
function gridSnapshot(){
 const box=$('.objects')?.parentElement
 return {level,account,campaign,selectedSet,gridView:{...gridView,top:box?.scrollTop||0,left:box?.scrollLeft||0},showSpent,showProfit,kind,filterAccount}
}
function jumpLevel(next){
 if(next===level)return
 if(next<3)selectedSet=null
 const previous=parents.findIndex(p=>p.level===next)
 if(previous>=0)return restoreLevel(previous)
 parents=parents.filter(p=>p.level<next)
 if(next<2)campaign=""
 if(next===0)account=""
 gridView=freshView()
 level=next
 render()
}
function enterLevel(i){
 const r=groups[i]
 parents.push(gridSnapshot())
 history.replaceState({...history.state,grid:gridSnapshot(),parents:parents.slice(0,-1)},'')
 history.pushState(null,'',location.href)
 account=r.conta
 selectedSet=level===2?r.setId:null
 if(level>=1)campaign=r.campanha_id
 gridView=freshView();level++;render()
}
function restoreLevel(i){
 const item=parents[i]
 if(!item)return
 ;({level,account,campaign,selectedSet,gridView,showSpent,showProfit,kind,filterAccount}=item)
 Object.assign(gridView,sortPreference)
 parents=parents.slice(0,i)
 render()
}
function clearGrid(){
 filterAccount=kind='';showSpent=showProfit=false
 parents=[];gridView=freshView();selectedSet=null;account=campaign="";level=1;render()
 if(!include){include=true;load()}
}
function rowStatus(r){
 if(r.accountStatus!=null&&Number(r.accountStatus)!==1){
  const c=contaStatus.of({...r.accountInfo,conta:r.conta,status_meta:r.accountStatus})
  return c.code===2?'Conta desativada':c.tone==='muted'?'Abandonada':c.code===3?'Em cobrança':c.code===9?'Carência':c.label
 }
 if(r.allRejected)return 'Anúncios recusados'
 if(r.parentPaused)return 'Pausada'
 if(/^ACTIVE$|^Ativa$/i.test(r.status)){
  if(r.partial||r.gasto==null)return '—'
  return r.gasto>0?'Ativa':'Sem entrega'
 }
 if(/PAUSED|Pausada/i.test(r.status))return 'Pausada'
 if(r.status==='Com pedido')return 'Com pedido'
 if(/DISAPPROVED|reprovad/i.test(r.status))return 'Recusada'
 return '—'
}
function gridName(r){
 const ca=(r.conta||'').replace(/^GM /,'').replace(/ (USD|BRL)$/,'')
 const title=r.campanha||''
 const leva=title.match(/LEVA\s*\d+|VENCEDORES|AQUECIMENTO/i)?.[0]
 const short=leva?ca+' · '+leva[0].toUpperCase()+leva.slice(1).toLowerCase():title.replace(/^(Maia|David|Abade)\s*-\s*/i,'')
 const detail=[r.estrutura,title.match(/\b(WW|EUA|US|UK)\b/i)?.[0],title.match(/\d\d\/\d\d/)?.[0]].filter(Boolean).join('  ·  ')
 return [[r.conta,'Conta de anúncio'],[short,detail||ca],[r.setId?short+' · …'+r.setId.slice(-6):short,r.sets.length?'Conjunto '+r.sets.map(x=>'…'+String(x).slice(-6)).join(', '):'Sem ID de conjunto'],[r.nome,[ca,r.partial?'Parcial':r.estimated?'Rateio':''].filter(Boolean).join(' · ')]][level]
}
// Selo de idade: dias no fuso da conta (created_time da Meta já vem com o offset da conta).
const ageInfo={nova:['Nova','Criada hoje'],segundo:['2º dia','1 dia de vida'],veterana:['Veterana','2+ dias e 3+ fronts em 3 dias'],antiga:['Antiga','2+ dias sem 3 fronts em 3 dias']}
function campaignAge(r){
 const created=r.criada||r.inicio
 if(!created)return null
 const zone=r.fuso||'America/Sao_Paulo',born=created.slice(0,10)
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
 const ref=source.at(-1)?.d===today||!source.length?new Date().toLocaleDateString('sv-SE',{timeZone:zone}):source.at(-1).d
 const days=Math.round((Date.parse(ref)-Date.parse(born))/86400000)
 if(days<0)return null
 const fronts=Number(r.fronts_3d)||0
 const key=days===0?'nova':days===1?'segundo':fronts>=3?'veterana':'antiga'
 return {key,days,born,fronts,zone}
}
function ageChip(a){
 if(!a)return ''
 const tip=(a.days?a.days+(a.days===1?' dia':' dias')+' rodando':'Criada hoje')+' · criada '+a.born.split('-').reverse().join('/')+' ('+a.zone.split('/')[1].replace('_',' ')+') · '+a.fronts+' fronts nos últimos 3 dias'
 return '<span class="ageChip '+a.key+'" title="'+esc(tip)+'">'+ageInfo[a.key][0]+'</span>'
}
function accountChip(conta){
 if(!conta)return ''
 const cur=conta.match(/(USD|BRL)$/)?.[0]
 return '<span class="acctChip '+(cur||'').toLowerCase()+'" title="Conta de anúncio'+(cur?' em '+(cur==='BRL'?'real':'dólar'):'')+'">'+esc(conta.replace(/ (USD|BRL)$/,''))+(cur?'<b>'+cur+'</b>':'')+'</span>'
}
function signed(v){return v==null?'—':(v>0?'+':v<0?'−':'')+cash(Math.abs(v))}
function amountTone(v,k){
 if(v==null)return ''
 return k==='roi'?(v<1.5?'neg':v>=2?'pos':'warn'):v<0?'neg':v>0?'pos':''
}
function budgetUnit(r){
 return r.budgetCurrency||r.conta?.match(/(BRL|USD)$/)?.[0]
}
function activeBudget(rows){
 const active=rows.filter(r=>/^(ACTIVE|Ativa)$/i.test(r.status)&&!r.parentPaused&&!r.allRejected&&(r.accountStatus==null||Number(r.accountStatus)===1))
 const known=active.filter(r=>Number.isFinite(r.budget)&&budgetUnit(r))
 const cents=known.reduce((sum,r)=>sum+Math.round(moedaPainel.convert(r.budget,budgetUnit(r))*100),0)
 const missing=active.length-known.length
 return {value:missing&&!known.length?'—':cash(cents/100,moedaPainel.code)+(missing?' *':''),title:'Soma das ativas · '+known.length+' campanhas'+(missing?' · parcial, '+missing+' sem orçamento disponível':'')}
}
function accountLimit(r){
 const account=source.at(-1)?.contas.find(a=>a.conta===r.conta)
 if(!(account?.dsl>0)||!account.moeda)return '—'
 const amount=cash(account.dsl,account.moeda)
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
 if(source.at(-1).d!==today||!Number.isFinite(account.gasto))return amount
 const pct=100*account.gasto*(account.moeda==='BRL'?moedaPainel.rate:1)/account.dsl
 return amount+'<small style="display:block;font-size:11px;color:'+(pct>=80?'#ffad68':'inherit')+'">'+Math.round(pct)+'% usado</small>'
}
function budget(r){
 const currency=budgetUnit(r)
 return r.budget==null||!currency?'—':cash(r.budget,currency)
}
function budgetHistory(r){
 if(!r.budgetHistory?.length)return ''
 const statusLabel={ACTIVE:'Ativa',PAUSED:'Pausada',DISAPPROVED:'Recusada',ARCHIVED:'Arquivada',DELETED:'Excluída'}
 let day=''
 const items=r.budgetHistory.map(e=>{
  const entry=day!==e.day
  day=e.day
  const status=e.effective||e.status
  return (entry?'<li class=budgetDay>Entrada · '+esc(day.split('-').reverse().join('/'))+'</li>':'')+'<li><time>'+esc(e.hora.slice(0,5))+'</time><b>'+cash(e.value)+'</b><span>'+esc(statusLabel[status]||status)+'</span></li>'
 }).join('')
 return '<section class="budgetHistory"><h3>Orçamento diário · '+moedaPainel.code+'</h3><small>Primeira observação e mudanças · Brasília</small><ol>'+items+'</ol></section>'
}
function openObject(i,force=false){
 const r=groups[i]
 if(level===3)return adDetail(i)
 if(!force)return enterLevel(i)
 const box=$('#drawer')
 const facts=[['Lucro',signed(r.lucro)],['ROI',multiple(r.roi)],['Gasto',cash(r.gasto)],['Receita',cash(r.fat)],['Fronts',r.vendas-r.up_v],['Upsells',r.up_v],['Valor UP',cash(r.up_f)],['CPA',cash(r.cpa)],['Orçamento atual',budget(r)],['Cliques',r.click],['ICs',r.ic||'—'],['CPM',cash(r.cpm)]]
 box.innerHTML='<form method=dialog><button>Fechar '+glyph('close')+'</button></form><small>'+levels[level]+' / '+rowStatus(r)+'</small><h2 id=drawerTitle>'+esc(level?r.campanha:r.conta)+'</h2><p>'+esc(level===2?r.sets.join(', '):level?r.campanha_id:'')+'</p><button class=nextLevel>Ver '+levels[level+1].toLowerCase()+' '+glyph('right')+'</button><div class=cellStats>'+facts.map(([k,v])=>'<div><small>'+k+'</small><b>'+esc(v)+'</b></div>').join('')+'</div><small>'+esc($('#info').textContent)+' · '+(include?'Com':'Sem')+' upsell</small>'
 box.querySelector('.nextLevel').insertAdjacentHTML('afterend',budgetHistory(r))
 box.querySelector('.nextLevel').onclick=()=>{box.close();enterLevel(i)}
 box.showModal()
}
function gridTools(t,rows,cols){
 const tools=$('.tools'),input=tools.querySelector('input'),status=$('#statusFilter')
 input.placeholder='Buscar por nome ou ID'
 input.insertAdjacentHTML("beforebegin",strokeIcon("M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6"))
 const filters=$('#filters')
 const more=document.createElement('button')
 more.className='moreFilters'
 more.innerHTML=strokeIcon('M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8zM13 14h4v6h-4z')+'<span>Filtros</span>'
 const clear=document.createElement('button')
 clear.className='clearGrid';clear.textContent='Limpar';clear.onclick=clearGrid
 const options=document.createElement('div')
 options.className='gridOptions'
 const acct=filters.firstElementChild
 acct.querySelector("option").textContent="Todas as contas"
 options.append(acct,status,tools.querySelector('.quickFilters'))
 tools.append(more,tools.querySelector('.config'))
 tools.after(options)
 const bar=document.createElement("div");bar.className="campaignBar";tools.before(bar);bar.append(tools,options)
 const other=document.createElement('div')
 other.className='gridExtra'
 other.append(...filters.children,clear)
 options.append(other)
 more.onclick=()=>{more.setAttribute('aria-expanded',options.classList.toggle('expanded'));fitCampaignRows()}
 more.setAttribute('aria-expanded','false')
 const line=document.createElement('div')
 line.className='gridContext'
 line.append(tools.querySelector('small'))
 const summary=document.createElement('span')
 line.append(summary)
 bar.after(line)
 const count=()=>[filterAccount,gridView.moeda,level===1&&gridView.idade,status.value,showSpent,showProfit,kind,!include].filter(Boolean).length
 function describe(){
  more.querySelector('span').textContent='Filtros'+(count()?' ('+count()+')':'')
  summary.textContent=[filterAccount,gridView.moeda&&'Só '+gridView.moeda,level===1&&gridView.idade&&ageInfo[gridView.idade][0],status.value==='Ativa'?'Só entregando':status.value,showSpent?'Com gasto':'',showProfit?'Com lucro':'',kind,include?'Com UP':'Sem UP'].filter(Boolean).join(' · ')
 }
 const currencySel=document.createElement('select')
 currencySel.className='currencyFilter';currencySel.setAttribute('aria-label','Moeda da conta')
 currencySel.innerHTML='<option value="">Todas as moedas</option><option value="BRL">Só BRL (conta BR)</option><option value="USD">Só USD (dólar)</option>'
 currencySel.value=gridView.moeda
 currencySel.onchange=()=>{gridView.moeda=currencySel.value;findRows(input.value)}
 acct.after(currencySel)
 if(level===1){
  const ageSel=document.createElement('select')
  ageSel.className='ageFilter';ageSel.setAttribute('aria-label','Idade da campanha')
  ageSel.innerHTML='<option value="">Todas as idades</option><option value="nova">Novas</option><option value="segundo">2º dia</option><option value="veterana">Veteranas</option><option value="antiga">Antigas</option>'
  ageSel.value=gridView.idade
  ageSel.onchange=()=>{gridView.idade=ageSel.value;findRows(input.value)}
  currencySel.after(ageSel)
 }
 options.addEventListener('change',describe)
 status.value=gridView.status
 input.value=gridView.q
 describe()
 const hasBudget=groups.some(r=>r.budget!=null)
 t.classList.toggle('hasBudget',hasBudget)
 cols[1].title='Orçamento diário · ordenado por moeda e valor'
 if(!hasBudget&&gridView.sort===1)gridView.sort=4
 const sortMenu=document.createElement('select')
 sortMenu.className='sortMenu'
 sortMenu.setAttribute('aria-label','Ordenar por')
 sortMenu.innerHTML='<option value="">Ordenar por</option>'+cols.flatMap((c,i)=>i===6||i===1&&!hasBudget?[]:[-1,1].map(dir=>'<option value="'+i+','+dir+'">'+esc(i?c.textContent:levels[level])+(dir===1?' ↑':' ↓')+'</option>')).join('')+(level===1?'<option value="age,1">Idade ↑ (mais nova)</option><option value="age,-1">Idade ↓ (mais antiga)</option>':'')
 sortMenu.onchange=()=>{
  if(!sortMenu.value)return
  if(sortMenu.value.startsWith('age'))return sortByAge(t,Number(sortMenu.value.split(',')[1]))
  const [idx,dir]=sortMenu.value.split(',').map(Number)
  cols[idx].dataset.dir=String(-dir);orderBy(cols[idx])
 }
 line.append(sortMenu)
 if(currentMaia()){const hint=document.createElement(controlMac()?"button":"span");hint.className="macHint";hint.textContent="Edição só no Mac";line.append(hint)}

 const label=['Conta','Campanha','Conjunto','Anúncio'][level]
 cols[0].innerHTML='<span>Status</span>'+label
 cols[0].title=currentMaia()?'Alterações com confirmação no Mac':'Status somente leitura'
 if(groups.length&&groups.every(r=>!r.status||r.status==='Com pedido'))summary.textContent+=' · Status Meta indisponível'

 rows.forEach((tr,i)=>{
  const r=groups[i],name=gridName(r),s=rowStatus(r)
  const acct=r.accountStatus!=null&&Number(r.accountStatus)!==1?contaStatus.of({...r.accountInfo,conta:r.conta,status_meta:r.accountStatus}):null
  const state='<span class="state '+(acct?.tone==='debt'?'blocked debt':acct?.tone==='muted'?'paused':['Conta desativada','Anúncios recusados','Recusada'].includes(s)?'blocked':s==='Ativa'?'active':s==='Pausada'?'paused':'unknown')+'" title="'+esc(acct?acct.label+' (status da conta na Meta)':'Somente leitura')+'">'+s+'</span>'
  const age=level===1?campaignAge(r):null
  const chips=(level?accountChip(r.conta):'')+ageChip(age)
  tr.dataset.moeda=r.conta?.match(/(USD|BRL)$/)?.[0]||''
  tr.dataset.idade=age?.key||''
  tr.dataset.ageDays=age?String(age.days):''
  if(acct?.debt)name[1]=acct.label+(level?' · '+name[1]:'')
  const detail='<span class="objectTitle"><strong>'+esc(name[0])+'</strong>'+(chips?'<span class=chips>'+chips+'<small>'+esc(name[1])+'</small></span>':'<small>'+esc(name[1])+'</small>')+'</span>'
  tr.cells[0].innerHTML=state+'<button class=objectLink onclick="openObject('+i+')">'+detail+'</button>'+(level<3?'<button class=inspect aria-label="Detalhes" onclick="openObject('+i+',true)">'+glyph('more')+'</button>':'')
  tr.cells[2].textContent=signed(r.lucro)
  tr.cells[3].textContent=r.roi==null?'—':multiple(r.roi)
  tr.cells[3].className=amountTone(r.roi,'roi')
  tr.cells[4].textContent=r.partial?'—':cash(r.gasto)
  tr.cells[7].textContent=cash(r.fat)
  tr.cells[1].textContent=budget(r)
  if(r.budgetHistory?.length){
   const button=document.createElement('button')
   button.className='budgetLink'
   button.title='Ver histórico do orçamento'
   button.textContent=budget(r)
   button.onclick=()=>openObject(i,true)
   tr.cells[1].replaceChildren(button)
  }
  campaignControls(tr,r)
  tr.querySelector('.objectLink').title=r.campanha||r.conta||''
  tr.dataset.search=[r.nome,r.conta,r.campanha,r.campanha_id,r.id,...r.sets].join(' ').toLowerCase()
  tr.onclick=e=>{if(innerWidth<=950&&!e.target.closest('button,input'))openObject(i,true)}
 })
 checkBridge()
 cols[7].title=include?'Receita com upsells recuperados':'Receita sem upsells recuperados'
 cols[4].title='Gasto em '+moedaPainel.label()
 {
  const c=cols[gridView.sort]
  c.dataset.dir=String(-gridView.dir);orderBy(c)
 }
 findRows(input.value)
 const box=t.parentElement
 box.scrollTop=gridView.top;box.scrollLeft=gridView.left
}

function sortByAge(t,dir){
 const rows=Array.from(t.tBodies[0].rows).filter(row=>row.cells[0]?.tagName==='TD')
 const v=row=>row.dataset.ageDays===''?null:Number(row.dataset.ageDays)
 rows.sort((a,b)=>{const x=v(a),y=v(b);if(x==null||y==null)return Number(x==null)-Number(y==null);return dir*(x-y)})
 t.querySelectorAll('th').forEach(c=>{delete c.dataset.dir;c.removeAttribute('aria-sort')})
 const f=document.createDocumentFragment();rows.forEach(r=>f.append(r));t.tBodies[0].append(f)
 t.closest('.scroll').scrollTop=0
 if(typeof fitCampaignRows==='function')fitCampaignRows()
}

// Aviso do topo (contas em cobrança): abre Meta > Contas e destaca a linha.
function irConta(nome){
 go(1);jumpLevel(0)
 setTimeout(()=>{
  const row=[...document.querySelectorAll('#view tbody tr')].find(tr=>(tr.dataset.search||'').includes(nome.toLowerCase())||tr.textContent.includes(nome))
  if(!row)return
  row.scrollIntoView({behavior:'smooth',block:'center'})
  row.style.outline='2px solid #f97316';setTimeout(()=>row.style.outline='',2500)
 },300)
}
function debtBanner(){
 const box=$('#debtAlert')
 if(!box)return
 box.innerHTML=$('#user').value==='Maia'?contaStatus.banner(source.at(-1)?.contas,'irConta'):''
}

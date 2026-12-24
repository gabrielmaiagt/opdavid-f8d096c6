// Resumo e relatórios da operação
let patternRequest
function openPatterns(el){
 if(!el.open||el.querySelector('select'))return
 const root=el.querySelector('#padroes')
 root.textContent='Carregando…'
 patternRequest??=get('analise-horarios')
 patternRequest.then(a=>{
  if(!root.isConnected)return
  mostrarPadroes(a)
  const sel=root.querySelector('select')
  if(sel){sel.value=$('#user').value;sel.onchange()}
 }).catch(()=>{patternRequest=null;root.textContent='Não foi possível carregar. Feche e abra para tentar novamente.'})
}
function notifications(){
 const box=$('#drawer')
 box.innerHTML='<form method="dialog"><button>Fechar '+glyph('close')+'</button></form><h2 id="drawerTitle">Notificações</h2><iframe title="Preferências de notificações"></iframe>'
 const frame=box.querySelector('iframe')
 frame.onload=()=>{
  const doc=frame.contentDocument
  const style=doc.createElement('style')
  style.textContent='body>main,body>header{display:none!important}body{background:#151519}#notifications{background:#151519;color:#eee;border:0}#notifications::backdrop{background:#151519}'
  doc.head.append(style)
  doc.querySelector('#notifications')?.addEventListener('close',()=>box.close())
  doc.querySelector('#bell')?.click()
 }
 frame.src='../'
 box.addEventListener('close',()=>frame.remove(),{once:true})
 box.showModal()
}
function extraReports(){
 const campaigns=days.flatMap(d=>d.campanhas)
 const moneyByType=type=>cash(totals(campaigns.filter(c=>c.tipo===type)).gasto)
 const part=kind?'':'<small>Venda '+moneyByType('Venda')+' · Aquecimento '+moneyByType('Aquecimento')+'</small>'
 const tableBlock=(title,headers,rows)=>rows.length?'<details><summary>'+title+'</summary>'+table(headers,rows)+'</details>':''
 const group=(arr,key)=>{
  const map=new Map()
  for(const x of arr){const label=x[key]||'Outras';if(!map.has(label))map.set(label,[]);map.get(label).push(x)}
  return Array.from(map,([label,rows])=>({label,...totals(rows)})).sort((a,b)=>b.lucro-a.lucro)
 }
 const metrics=r=>[r.vendas,r.pendentes,cash(r.fat),cash(r.gasto),cash(r.imposto),signed(r.lucro),multiple(r.roi),cash(r.cpa),cash(r.ticket)]
 const head='|Vendas|Pendentes|Receita|Gasto|Imposto|Lucro|ROI|CPA|Ticket'
 const grouped=(title,arr,key)=>tableBlock(title,'Nome'+head,group(arr,key).map(r=>[esc(r.label),...metrics(r)]))
 const accounts=days.flatMap(d=>d.contas)
 const last=new Map(accounts.map(a=>[a.conta,a]))
 const accountsTable=tableBlock('Contas e limites','Conta|Moeda|Limite|Status'+head,group(accounts,'conta').map(r=>{
  const a=last.get(r.label)
  return [esc(r.label),esc(a.moeda),a.dsl!=null?cash(a.dsl,a.moeda):esc(moedaPainel.text(a.limite)),esc(rowStatus({...a,accountStatus:a.status_meta,accountInfo:{moeda:a.moeda,saldo:a.saldo}})),...metrics(r)]
 }))
 const items=(key,title)=>tableBlock(title,'Data|Nome|Quantidade|Detalhe',days.flatMap(d=>(d[key]||[]).filter(x=>!filterAccount||x.conta===filterAccount).filter(x=>!kind||!x.tipo||x.tipo===kind).map(x=>[esc(d.d),esc(x.nome||x.estrutura||x.conta),esc(x.quantidade),esc(moedaPainel.text(x.detalhe))])))
 const ads=group(days.flatMap(d=>d.anuncios),'nome').filter(r=>r.vendas)
 const notes=days.map(d=>d.registro?'<details><summary>Registro de '+esc(d.d)+'</summary><p>'+esc(moedaPainel.text(d.registro))+'</p></details>':'').join('')
 const label=$('#user').value
 const sourceLabel=label==='David'?'Receita atribuída a David na UTMify. Gasto da conta David.':label+' · UTMify e Meta.'
 return '<article class="reports"><h3>Detalhes do período</h3>'+part+
 '<details ontoggle="closedDays(this)"><summary>Evolução diária</summary><div></div></details>'+
 grouped('Levas',campaigns,'leva')+grouped('Estruturas',campaigns,'estrutura')+accountsTable+
 tableBlock('Anúncios com vendas','Anúncio'+head,ads.map(r=>[esc(r.label),...metrics(r)]))+
 items('reprovados','Reprovados')+items('subidas','Movimentações')+notes+
 '<details><summary>Fontes e cálculos</summary><p>'+sourceLabel+' O lucro desconta o imposto. ROI é receita dividida pelo gasto. CPA é gasto por aprovação. Ticket é receita por aprovação.</p></details>'+
 '<button onclick="navigatePage(4)">Anotações e aprendizados</button></article>'+
 '<article class="reports"><details ontoggle="openPatterns(this)"><summary>Análise de horários e padrões</summary><div id="padroes"></div></details></article>'+
 '<article class="reports"><details ontoggle="openCountries(this)"><summary>Países · pedidos pagos com upsell</summary><div class="countryBody"></div></details></article>'
}
async function openCountries(el){
 if(!el.open||el.querySelector('table'))return
 const target=el.querySelector('.countryBody'),bag=days,end=bag.at(-1).d
 const addDays=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
 const u=$('#user').value.toLowerCase()
 target.textContent='Carregando…'
 const index=await get('index').catch(()=>null)
 if(!index?.[u]){target.textContent='Índice de dias indisponível. Reabra para tentar novamente.';return}
 const week=index[u].filter(d=>d>=addDays(end,-6)&&d<=end)
 const history=(await Promise.all(week.map(d=>bag.find(x=>x.d===d)||get(u+'/'+d).catch(()=>null)))).filter(x=>x?.paises)
 target.innerHTML=countrySection(bag,end,history)
 target.querySelectorAll('th[data-order]').forEach(th=>{
  th.onclick=()=>{
   const t=th.closest('table'),key=th.dataset.order,dir=th.getAttribute('aria-sort')==='descending'?1:-1
   t.querySelectorAll('th').forEach(c=>c.setAttribute('aria-sort','none'))
   th.setAttribute('aria-sort',dir===1?'ascending':'descending')
   const body=t.tBodies[0]
   body.append(...Array.from(body.rows).sort((a,b)=>{
    const x=a.dataset[key],y=b.dataset[key]
    if(!x||!y)return Number(!x)-Number(!y)
    return dir*(key==='p0'?x.localeCompare(y,'pt-BR'):Number(x)-Number(y))
   }))
  }
  th.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();th.click()}}
 })
}
function mostrarPadroes(a){
 const root=document.getElementById('padroes')
 if(!root||!a.dias.length)return
 const options=[...Object.keys(a.gestores),...a.cortes.map(x=>[x.gestor,x.tipo,x.nome].join(' · '))]
 const old=root.querySelector('select')?.value
 root.innerHTML=`<h2>Análise de horários e padrões</h2>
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
   return `<tr><th style="color:${x.sinal==='Pico'?'#62ffc6':x.sinal?'#ffb677':'inherit'}">${x.hora}h ${x.sinal||''}</th>${row.map((v,i)=>'<td>'+([3,6,7,9].includes(i)?cash(v):i===8?multiple(v):fmt(v))+'</td>').join('')}</tr>`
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

// Pedidos pagos, incluindo upsells, independentemente da visualização dos KPIs.
function countrySection(bag,end,history){
 const money=cash,box=(_,s)=>s
 const names=new Intl.DisplayNames('pt-BR',{type:'region'})
 const name=k=>({US:'EUA',GB:'Reino Unido',ZZ:'Sem país'}[k]||names.of(k))
 const sum=rows=>rows.reduce((s,r)=>{
  for(const k of ['f','u','a','b','cents'])s[k]+=r[k]
  return s
 },{f:0,u:0,a:0,b:0,cents:0})
 function group(list){
  const by={}
  for(const day of list)for(const [k,r] of Object.entries(day.paises||{})){
   by[k]=sum([by[k]||sum([]),r])
  }
  return Object.entries(by).map(([k,r])=>({...r,label:name(k)})).sort((a,b)=>b.f-a.f||b.cents-a.cents)
 }
 const rows=group(bag),total=sum(rows).f
 const pct=(r,n)=>n?Math.round(100*r.f/n)+'%':'—'
 const ratio=r=>r.f?(r.u/r.f).toFixed(2).replace('.',','):'—'
 function grid(list,fold){
  const labels=['País','Fronts','% das fronts','Upsells','Upsell por front','Action Plan / Blueprint','Fat. ('+moedaPainel.label()+')','Fat. por front']
  const head=labels.map((v,i)=>`<th data-order="p${i}" tabindex="0" aria-sort="${i===1?'descending':'none'}">${v}</th>`).join('')
  function line(r,other=false){
   const values=[r.label,r.f,pct(r,total),r.u,ratio(r),r.a+' / '+r.b,money(r.cents/100),r.f?money(r.cents/100/r.f):'—']
   const attrs=[r.label,r.f,r.f,r.u,r.f?r.u/r.f:'',r.a*1e6+r.b,r.cents,r.f?r.cents/r.f:''].map((v,i)=>`data-p${i}="${esc(String(v))}"`).join(' ')
   return `<tr ${attrs}>${values.map((v,i)=>'<td>'+(i===0&&other?'<details class="warm"><summary>'+esc(v)+'</summary></details>':esc(String(v)))+'</td>').join('')}</tr>`
  }
  const rest=fold?list.slice(6):[]
  const foot=rest.length?`<tfoot>${line({...sum(rest),label:'Outros ('+rest.length+(rest.length===1?' país':' países')+')'},true)}</tfoot>`:''
  return '<div class="t"><table><thead><tr>'+head+'</tr></thead><tbody>'+list.slice(0,list.length-rest.length).map(r=>line(r)).join('')+'</tbody>'+foot+'</table></div>'+(rest.length?'<div hidden>'+grid(rest,false)+'</div>':'')
 }
 const week=group(history)
 const n=sum(week).f
 const note=week.filter(r=>r.f).slice(0,3).map(r=>esc(r.label)+' '+pct(r,n)+' das fronts, upsell por front '+ratio(r)).join(' · ')
 return box('Países','<div class="countries">'+(rows.length?grid(rows,true):'<small>Sem registros.</small>')+(note?'<small>Últimos 7 dias · '+history.length+' de 7 dias disponíveis · '+note+'</small>':'')+'</div>')
}
document.addEventListener('toggle',e=>{
 if(e.target.matches('.countries details'))e.target.closest('.t').nextElementSibling.hidden=!e.target.open
},true)
async function closedDays(el){
 if(!el.open||el.querySelector('svg'))return
 const target=el.querySelector('div')
 target.textContent='Carregando…'
 const u=$('#user').value.toLowerCase(),on=include,acct=filterAccount,type=kind
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
 try{
 const dates=(await get('index'))[u].filter(d=>d<today)
 const history=await Promise.all(dates.map(async date=>{
  const d=upDay(await get(u+'/'+date),on)
  return {...(type||acct?totals(d.campanhas.filter(c=>keepCampaign(c,acct,type))):d.resumo),date}
 }))
 if(!history.length){target.textContent='Ainda não há dia completo.';return}
 const keys=['lucro','gasto','fat'],values=history.flatMap(r=>keys.map(k=>r[k])).filter(Number.isFinite)
 const lo=Math.min(0,...values),hi=Math.max(1,...values)
 const x=i=>15+570*i/Math.max(1,history.length-1),y=v=>166-146*(v-lo)/(hi-lo)
 const lines=keys.map((k,j)=>'<polyline fill="none" stroke-width="2" stroke="'+palette[j]+'" points="'+history.map((r,i)=>x(i)+','+y(r[k])).join(' ')+'"/>').join('')
 target.innerHTML='<small>Histórico até ontem · dias completos</small><svg viewBox="0 0 600 180" role="img" aria-label="Evolução diária de lucro, gasto e receita"><path stroke="#454550" d="M0 '+y(0)+'H600"/>'+lines+'</svg><div class="scroll">'+table('Data|Lucro|Gasto|Receita|ROI|Aprovadas|Pendentes',history.map(r=>[esc(r.date.slice(5).split('-').reverse().join('/')),signed(r.lucro),cash(r.gasto),cash(r.fat),multiple(r.roi),r.vendas,r.pendentes]))+'</div>'
 target.querySelectorAll('th').forEach((c,i)=>{if(i>0&&i<4)c.style.color=palette[i-1]})
 }catch{target.textContent='Não foi possível carregar os dias completos. Reabra para tentar novamente.'}
}

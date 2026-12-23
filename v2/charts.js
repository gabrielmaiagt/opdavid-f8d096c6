const palette=['#76ddc4','#b6a4e1','#96bbeb']
let series=[],axis=[],readingIndex=0
const chartKeys=["lucro","gasto","fat"],chartLabels=["Lucro","Gasto","Receita"]
function clockPoint(p){
 const [h,m,s]=String(p.hora).split(':').map(Number)
 return h*3600+m*60+(s||0)
}
function focusPoint(i){
 const p=series[i],tag=$('#reading')
 if(!p||!tag)return
 readingIndex=i
 tag.textContent=[p.label,...chartKeys.flatMap((k,j)=>Number.isFinite(p[k])&&$('#curve'+j)?.style.display!=='none'?[chartLabels[j]+' '+cash(p[k])]:[])].join('  /  ')
 const slider=$('#historyPlot')
 slider.setAttribute('aria-valuenow',i)
 slider.setAttribute('aria-valuetext',tag.textContent)
 $('#marker').setAttribute('transform','translate('+axis[i]+' 0)')
}
function pointAt(e){
 const box=e.currentTarget.getBoundingClientRect()
 const target=(e.clientX-box.left)/box.width*Number(e.currentTarget.getAttribute('width'))
 focusPoint(axis.reduce((j,x,i)=>Math.abs(target-x)<Math.abs(target-axis[j])?i:j,0))
}
function stepPoint(e){
 const to={ArrowLeft:readingIndex-1,ArrowRight:readingIndex+1,Home:0,End:series.length-1}[e.key]
 if(to==null)return
 e.preventDefault()
 focusPoint(Math.max(0,Math.min(to,series.length-1)))
}
function toggleCurve(el,index){
 const on=el.getAttribute('aria-pressed')==='true'
 if(index!==3&&on&&document.querySelectorAll('.key button:not(.compareToggle)[aria-pressed=true]').length===1)return
 el.setAttribute('aria-pressed',String(!on))
 $('#curve'+index).style.display=on?'none':''
 if(index===0&&$(".forecast"))$(".forecast").hidden=on
 focusPoint(readingIndex)
}
function plotWidth(){
 const view=$("#view")
 return Math.max(256,Math.floor(view.clientWidth-(innerWidth<=950?26:34)))
}
let resizePlotFrame
function resizeHistory(){
 cancelAnimationFrame(resizePlotFrame)
 resizePlotFrame=requestAnimationFrame(()=>{
 const svg=$("#historyPlot")
 if(!svg||Number(svg.getAttribute("width"))===plotWidth())return
 const panel=svg.closest(".history")
 const focus=document.activeElement
 const active=focus===svg?"plot":[...panel.querySelectorAll(".key button")].indexOf(focus)
 const hidden=[...panel.querySelectorAll(".key button")].map(el=>el.getAttribute("aria-pressed")==="false")
 const selected=readingIndex
 panel.outerHTML=graph()
 const buttons=document.querySelectorAll(".history .key button")
 buttons.forEach((btn,i)=>{if(hidden[i])btn.click()})
 focusPoint(selected)
 const target=active==="plot"?$("#historyPlot"):buttons[active]
 target?.focus({preventScroll:true})
 })
}
window.addEventListener("resize",resizeHistory)
function graph(){
 const daily=days.length>1
 series=daily?days.map(d=>({...d.resumo,label:d.d.slice(5).split('-').reverse().join('/'),t:Date.parse(d.d)})):days[0].horas.map(p=>({...p,label:p.hora.slice(0,5),t:clockPoint(p)}))
 if(!series.length)return '<p>Sem série horária para estes filtros.</p>'
 const width=plotWidth(),height=width<540?197:260
 const lastPoint=series.at(-1),start=series[0].t
 const today=new Date().toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"})
 const base=!daily&&days[0].d===today&&series.findLast(p=>p.t<=lastPoint.t-3600&&Number.isFinite(p.lucro))
 const project=base&&lastPoint.t<=82799&&lastPoint.t-base.t<=4500&&Number.isFinite(lastPoint.lucro)
 const end=lastPoint.t+(project?3600:0)
 const estimate=project?lastPoint.lucro+(lastPoint.lucro-base.lucro)*3600/(lastPoint.t-base.t):null
 axis=series.map(p=>52+(width-78)*(p.t-start)/(end-start||1))
 const keys=chartKeys.filter(k=>series.some(p=>Number.isFinite(p[k])))
 if(!keys.length)return '<article>Sem valores disponíveis para este período.</article>'
 const reference=!daily&&previous&&!filterAccount?byType(priorHours,kind).filter(p=>clockPoint(p)>=start&&clockPoint(p)<=end&&Number.isFinite(p.lucro)):[]
 const vals=series.flatMap(p=>keys.map(k=>p[k])).filter(Number.isFinite)
 if(project)vals.push(estimate)
 vals.push(...reference.map(p=>p.lucro))
 const min=Math.min(0,...vals),max=Math.max(1,...vals),y=v=>height-26-(height-44)*(v-min)/(max-min)
 const ticks=[...new Set([min,min/2,0,max/2,max])].sort((a,b)=>a-b).filter(v=>v===0||Math.abs(y(0)-y(v))>38)
 const labels=[]
 let last=-100
 axis.forEach((x,i)=>{if(x-last>Math.max(57,width/9)&&x<width-84){labels.push(i);last=x}})
 labels.push(series.length-1)
 const extension=project?`<path stroke-dasharray="1 5" d="M${axis.at(-1)} ${y(lastPoint.lucro)} L${width-26} ${y(estimate)}"/>`:""
 const projection=project?`<small class="forecast">Projeção +1h · ${cash(estimate)} se mantiver o ritmo da última hora</small>`:""
 const curves=keys.map(k=>{
 const j=chartKeys.indexOf(k)
 let connected=false,d=''
 series.forEach((p,i)=>{
 if(!Number.isFinite(p[k])){connected=false;return}
 if(i>0&&daily&&p.t-series[i-1].t>86400000)connected=false
 d+=(connected?'L':'M')+axis[i].toFixed(2)+' '+y(p[k]).toFixed(2)
 if(!connected)d+='h0.01'
 connected=true
 })
 return '<g id="curve'+j+'" stroke="'+palette[j]+'" stroke-width="2" stroke-linecap="round" fill="none"><path data-series="'+j+'" data-key="'+k+'" d="'+d+'" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke="'+palette[j]+'"/>'+(j===0?extension:'')+'</g>'
 }).join('')
 const comparePath=reference.length>1?'<path id="curve3" d="'+reference.map((p,i)=>(i?'L':'M')+(52+(width-78)*(clockPoint(p)-start)/(end-start||1))+' '+y(p.lucro)).join('')+'" fill="none" stroke="#899eb6" stroke-width="1.4" stroke-dasharray="5 5"/>':''
 const controls=keys.map(k=>{
 const j=chartKeys.indexOf(k)
 return '<button style="color:'+palette[j]+'" aria-pressed="true" onclick="toggleCurve(this,'+j+')">'+chartLabels[j]+'</button>'
 }).join('')
 const compareKey=comparePath?'<button class=compareToggle aria-label="Comparar lucro com o dia anterior" title="Lucro do dia anterior" aria-pressed="true" onclick="toggleCurve(this,3)">Lucro anterior</button>':''
 const missing=chartKeys.filter(k=>series.some(p=>!Number.isFinite(p[k]))).map(k=>chartLabels[chartKeys.indexOf(k)].toLowerCase())
 const note=missing.length?'<p class=chartMissing>Há horários sem dados de '+missing.join(' e ')+'. As linhas mostram apenas os valores disponíveis.</p>':''
 const scale=ticks.map(v=>'<text x="42" y="'+(y(v)+4)+'" text-anchor="end">'+Math.round(moedaPainel.convert(v)).toLocaleString('pt-BR')+'</text><path stroke="'+(v===0?"#74859a":"#303a46")+'" d="M48 '+y(v)+'H'+width+'"/>').join('')
 const times=labels.map(i=>'<text x="'+axis[i]+'" y="'+(height-4)+'" text-anchor="middle">'+esc(series[i].label)+'</text>').join('')
 return '<article class=history><h3>'+(daily?'Evolução diária':'Acumulado por hora')+'</h3><div class=key>'+controls+compareKey+'</div>'+
 '<svg id=historyPlot tabindex=0 role="slider" aria-label="Histórico em ' + moedaPainel.code + '" aria-valuemin="0" aria-valuemax="'+(series.length-1)+'" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" onkeydown="stepPoint(event)" onpointermove="pointAt(event)" onpointerdown="pointAt(event)">'+scale+comparePath+curves+times+
 '<g id=marker><path d="M0 12V'+(height-24)+'" stroke="#93a6b7" stroke-dasharray="3 3"/></g></svg><output id=reading></output>'+projection+note+'</article>'
}
function bars(){
 if(days.length!==1||!days[0].horas.length)return ''
 const samples=days[0].horas,byHour=new Map(samples.map(p=>[Number(p.hora.slice(0,2)),p]))
 return '<div class=split>'+['lucro','vendas'].map((k,j)=>{
 let previous=0
 const values=Array.from({length:24},(_,i)=>{
 const p=byHour.get(i)
 if(!p||!Number.isFinite(p[k])){previous=null;return null}
 const amount=previous==null?null:r2(p[k]-previous)
 previous=p[k]
 return amount
 })
 if(!values.some(Number.isFinite))return '<article><h3>'+(j?'Vendas':'Lucro')+' por hora</h3><p>Sem dados horários disponíveis.</p></article>'
 const high=Math.max(0,...values),low=Math.min(0,...values),range=high-low||1
 const base=100*Math.abs(low)/range

 const last=Number(samples.at(-1).hora.slice(0,2))
 const describe=(v,h)=>{
  const time=String(h).padStart(2,"0")+"h"
  const value=v==null?"Sem amostra":j?v+(v===1?" aprovação":" aprovações"):cash(v)
  return time+" — "+value
 }
 const columns=values.map((v,h)=>{
  const pos=v<0?base+100*v/range:base
  return `<button data-hour="${h}" aria-pressed="${h===last}" tabindex="${h===last?0:-1}" aria-label="${describe(v,h)}" ${v==null?"disabled":""} onpointerenter="if(event.pointerType==='mouse')readBar(this)" onclick="readBar(this)" onfocus="readBar(this)" onkeydown="barKey(event)"><span style="background:${v<0?"#df898d":palette[j]};height:${Math.abs(v)*100/range}%;bottom:${pos}%"></span></button>`
 }).join("")
 const labels=[0,4,8,12,16,20,23].map(h=>`<span data-tick="${h}" style="left:${(h+.5)*100/24}%">${h}h</span>`).join("")
 const scale=j?"Máximo "+high+(high===1?" venda":" vendas"):cash(low)+" a "+cash(high)
 return `<article class="byHour"><h3>${j?"Vendas":"Lucro"} por hora</h3><div class="hourScale"><small class="limits">${scale}</small><small class="clockNow"></small></div><div class="bars"><div class="timeMark" aria-hidden="true" hidden></div><div class="baseline"  style="bottom:${base}%"></div>${columns}</div><div class="hourLabels">${labels}</div><small class="futureKey" hidden></small><div class="hourRead"><output>${describe(values[last],last)}</output><button onclick="moveBar(this,-1)" aria-label="Hora anterior">${glyph("left")}</button><button onclick="moveBar(this,1)" aria-label="Próxima hora">${glyph("left")}</button></div></article>`
 }).join("")+"</div>"
}
function readBar(el){
 const hour=el.dataset.hour
 for(const chart of document.querySelectorAll(".byHour")){
 const target=chart.querySelector(`[data-hour="${hour}"]`)
 const old=chart.querySelector("[aria-pressed=true]")
 if(old){old.setAttribute("aria-pressed","false");old.tabIndex=-1}
 target.setAttribute("aria-pressed","true")
 target.tabIndex=0
 const available=[...chart.querySelectorAll(".bars button:enabled")]
 const [prev,next]=chart.querySelectorAll(".hourRead button")
 prev.disabled=!available.some(b=>+b.dataset.hour<+hour)
 next.disabled=!available.some(b=>+b.dataset.hour>+hour)
 if(target.disabled){
  const fallback=available.find(b=>+b.dataset.hour>+hour)||available.at(-1)
  if(fallback)fallback.tabIndex=0
 }
 chart.querySelector("output").textContent=target.getAttribute("aria-label")
 }
}
function moveBar(el,direction,focus=false){
 const chart=el.closest(".byHour")
 const selected=Number(chart.querySelector("[aria-pressed=true]").dataset.hour)
 const choices=[...chart.querySelectorAll(".bars button:enabled")]
 const next=direction<0?choices.filter(b=>+b.dataset.hour<selected).at(-1):choices.find(b=>+b.dataset.hour>selected)
 if(next){readBar(next);if(focus)next.focus({preventScroll:true})}
}
function barKey(event){
 if(!["ArrowLeft","ArrowRight"].includes(event.key))return
 event.preventDefault()
 moveBar(event.target,event.key==="ArrowLeft"?-1:1,true)
}
function funnel(){
 if($('#user').value!=='Maia')return ''
 const sums={click:0,ic:0},front=totals(days.map(d=>d.resumo))
 for(const d of days){
 const ids=new Set(d.campanhas.map(c=>c.campanha_id))
 for(const row of Object.values(d.metrics))if(ids.has(row.c)){sums.click+=row.click;sums.ic+=row.ic}
 }
 if(!sums.click)return ''

 if(missing.has("metrics"))return ""
 const fronts=front.vendas-front.up_v
 const stages=[["Cliques",sums.click],["ICs",sums.ic||null],["Fronts",fronts]]
 if(include)stages.push(["Upsells",front.up_v])
 const labels=stages.map(([k,v])=>`<div><small>${k}</small><b>${v==null?"—":v.toLocaleString("pt-BR")}</b><small>${v==null?"Sem dado":num(100*v/sums.click)+"%"}</small></div>`).join("")
 const note=sums.ic?"Cliques e inícios de checkout (ICs) vêm da Meta.":"A fonte não diferencia zero de ausência de eventos de início de checkout (ICs)."
 return `<article><h3>Funil de conversão da Meta</h3><div class="funnel" style="grid-template-columns:repeat(${stages.length},1fr)">${labels}</div><small>Percentuais sobre cliques. ${note} Vendas da UTMify.</small></article>`
}

// Local display clock only. Values still come from the last published sample.
function markCurrentHour(now=new Date()){
 const plots=document.querySelectorAll(".byHour")
 if(!plots.length)return
 const zone={timeZone:"America/Sao_Paulo"}
 const today=now.toLocaleDateString("sv-SE",zone)===days[0]?.d
 const time=now.toLocaleTimeString("pt-BR",{...zone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"})
 const [h,m]=time.split(":").map(Number)
 for(const chart of plots){
 const marker=chart.querySelector(".timeMark")
 const legend=chart.querySelector(".futureKey")
 legend.hidden=!today||h===23
 legend.textContent="Horas futuras a partir das "+String(h+1).padStart(2,"0")+"h"
 marker.hidden=!today
 marker.style.left=(h+m/60)*100/24+"%"
 chart.querySelector(".clockNow").textContent=today?"Agora "+time:""
 for(const tick of chart.querySelectorAll("[data-tick]"))tick.classList.toggle("future",today&&+tick.dataset.tick>h)
 for(const button of chart.querySelectorAll("[data-hour]")){
 const next=today&&+button.dataset.hour>h
 button.classList.toggle("future",next)
 if(button.disabled)button.setAttribute("aria-label",button.dataset.hour.padStart(2,"0")+"h — "+(next?"Hora futura":"Sem amostra"))
 }
 }
}
setInterval(()=>{if(!document.hidden)markCurrentHour()},60000)
document.addEventListener("visibilitychange",()=>{if(!document.hidden)markCurrentHour()})

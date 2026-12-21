const palette=['#7eb5ed','#b6a4e1','#c6d0df']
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
 if(on&&document.querySelectorAll('.key button[aria-pressed=true]').length===1)return
 el.setAttribute('aria-pressed',String(!on))
 $('#curve'+index).style.display=on?'none':''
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
 const start=series[0].t,end=series.at(-1).t
 axis=series.map(p=>52+(width-78)*(p.t-start)/(end-start||1))
 const keys=chartKeys.filter(k=>series.some(p=>Number.isFinite(p[k])))
 if(!keys.length)return '<article>Sem valores disponíveis para este período.</article>'
 const vals=series.flatMap(p=>keys.map(k=>p[k])).filter(Number.isFinite)
 const min=Math.min(0,...vals),max=Math.max(1,...vals),y=v=>height-26-(height-44)*(v-min)/(max-min)
 const ticks=[...new Set([min,min/2,0,max/2,max])].sort((a,b)=>a-b).filter(v=>v===0||Math.abs(y(0)-y(v))>38)
 const labels=[]
 let last=-100
 axis.forEach((x,i)=>{if(x-last>Math.max(57,width/9)&&x<width-84){labels.push(i);last=x}})
 labels.push(series.length-1)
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
 return '<path id="curve'+j+'" data-key="'+k+'" d="'+d+'" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke="'+palette[j]+'"/>'
 }).join('')
 const controls=keys.map(k=>{
 const j=chartKeys.indexOf(k)
 return '<button style="color:'+palette[j]+'" aria-pressed="true" onclick="toggleCurve(this,'+j+')">'+chartLabels[j]+'</button>'
 }).join('')
 const missing=chartKeys.filter(k=>series.some(p=>!Number.isFinite(p[k]))).map(k=>chartLabels[chartKeys.indexOf(k)].toLowerCase())
 const note=missing.length?'<p class=chartMissing>Há horários sem dados de '+missing.join(' e ')+'. As linhas mostram apenas os valores disponíveis.</p>':''
 const scale=ticks.map(v=>'<text x="42" y="'+(y(v)+4)+'" text-anchor="end">'+Math.round(v).toLocaleString('pt-BR')+'</text><path stroke="#344150" d="M48 '+y(v)+'H'+width+'"/>').join('')
 const times=labels.map(i=>'<text x="'+axis[i]+'" y="'+(height-4)+'" text-anchor="middle">'+esc(series[i].label)+'</text>').join('')
 return '<article class=history><h3>'+(daily?'Evolução diária':'Evolução acumulada por hora')+'</h3><div class=key>'+controls+'</div>'+
 '<svg id=historyPlot tabindex=0 role="slider" aria-label="Histórico em dólares" aria-valuemin="0" aria-valuemax="'+(series.length-1)+'" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" onkeydown="stepPoint(event)" onpointermove="pointAt(event)" onpointerdown="pointAt(event)">'+scale+curves+times+
 '<g id=marker><path d="M0 12V'+(height-24)+'" stroke="#93a6b7" stroke-dasharray="3 3"/></g></svg><output id=reading></output>'+note+'</article>'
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
 const describe=(v,h)=>String(h).padStart(2,'0')+'h — '+(v==null?'Sem amostra':j?v+(v===1?' aprovação':' aprovações'):cash(v))
 return '<article><h3>'+(j?'Vendas por hora':'Lucro por hora')+'</h3><small class=limits>'+(j?'Máximo '+high+' vendas':cash(low)+' a '+cash(high))+'</small><div class=bars><div class=baseline style="bottom:'+base+'%"></div>'+values.map((v,h)=>'<button '+(v===null?'disabled aria-label="'+describe(v,h)+'"':'aria-label="'+describe(v,h)+'" onpointerenter="readBar(this)" onclick="readBar(this)" onfocus="readBar(this)"')+'><span style="background:'+(v<0?'#df898d':palette[j])+';height:'+Math.abs(v)*100/range+'%;bottom:'+(v<0?base+100*v/range:base)+'%"></span></button>').join('')+'</div><div class=hourLabels>'+[0,4,8,12,16,20,23].map(h=>'<span>'+h+'h</span>').join('')+'</div><output>'+describe(values[Number(samples.at(-1).hora.slice(0,2))],Number(samples.at(-1).hora.slice(0,2)))+'</output></article>'
 }).join('')+'</div>'
}
function readBar(el){el.closest('article').querySelector('output').textContent=el.getAttribute('aria-label')}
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
 const stages=[["Cliques",sums.click],["ICs",sums.ic],["Fronts",fronts]]
 if(include)stages.push(["Upsells",front.up_v])
 const max=Math.max(...stages.map(([,v])=>v))
 const bands=stages.map(([,v])=>48*Math.sqrt(v/max))
 const width=100*bands.length
 function edge(sign){
  const ys=bands.map(h=>50+sign*h)
  let path="M0 "+ys[0]+" H50"
  for(let i=1;i<ys.length;i++)path+=` C${100*i} ${ys[i-1]} ${100*i} ${ys[i]} ${100*i+50} ${ys[i]}`
  return path+` H${width} V50 H0 Z`
 }
 const graphic=`<svg class="conversion" viewBox="0 0 ${width} 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="stages"><stop stop-color="#62b09e"/><stop offset="0.52" stop-color="#659c9c"/><stop offset="1" stop-color="#83a0b8"/></linearGradient></defs><path stroke="url(#stages)" stroke-width="0.55" fill="url(#stages)" d="${edge(-1)} ${edge(1)}"/></svg>`
 const labels=stages.map(([k,v])=>`<div><small>${k}</small><b>${v.toLocaleString("pt-BR")}</b><small>${num(100*v/sums.click)}%</small></div>`).join("")
 const note=fronts>sums.ic?" A Meta registrou menos inícios de checkout do que fronts aprovados.":""
 return `<article><h3>Funil de conversão da Meta</h3><div class="funnel" style="grid-template-columns:repeat(${stages.length},1fr)">${labels}</div>${graphic}<small>Percentuais sobre cliques. Altura em escala de raiz quadrada para mostrar volumes pequenos. Cliques e inícios de checkout (ICs) vêm da Meta. Vendas vêm da UTMify.${note}</small></article>`
}

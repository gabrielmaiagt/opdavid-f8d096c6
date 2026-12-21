const palette=['#7eb5ed','#b6a4e1','#c6d0df']
let series=[],axis=[]
function clockPoint(p){
 const [h,m,s]=String(p.hora).split(':').map(Number)
 return h*3600+m*60+(s||0)
}
function focusPoint(i){
 const p=series[i],tag=$('#reading')
 if(!p||!tag)return
 tag.textContent=p.label+'   /   Lucro '+cash(p.lucro)+'   /   Gasto '+cash(p.gasto)+'   /   Receita '+cash(p.fat)
 $('#marker').setAttribute('transform','translate('+axis[i]+' 0)')
}
function pointAt(e){
 const box=e.currentTarget.getBoundingClientRect()
 const target=(e.clientX-box.left)/box.width*Number(e.currentTarget.getAttribute('width'))
 focusPoint(axis.reduce((j,x,i)=>Math.abs(target-x)<Math.abs(target-axis[j])?i:j,0))
}
function graph(){
 const daily=days.length>1
 series=daily?days.map(d=>({...d.resumo,label:d.d.slice(5).split('-').reverse().join('/'),t:Date.parse(d.d)})):days[0].horas.map(p=>({...p,label:p.hora.slice(0,5),t:clockPoint(p)}))
 if(!series.length)return '<p>Sem série horária para estes filtros.</p>'
 const width=Math.max(256,Math.floor($('#view').clientWidth-36)),height=width<540?197:260
 const start=series[0].t,end=series.at(-1).t
 axis=series.map(p=>52+(width-78)*(p.t-start)/(end-start||1))
 const keys=['lucro','gasto','fat']
 const vals=series.flatMap(p=>keys.map(k=>p[k])).filter(Number.isFinite)
 const min=Math.min(0,...vals),max=Math.max(1,...vals),y=v=>height-26-(height-44)*(v-min)/(max-min)
 const ticks=[...new Set([min,max,0])].sort((a,b)=>a-b).filter((v,i,a)=>v===0||Math.abs(y(0)-y(v))>18)
 const labels=[]
 let last=-100
 axis.forEach((x,i)=>{if(x-last>Math.max(57,width/9)&&x<width-84){labels.push(i);last=x}})
 labels.push(series.length-1)
 return '<article class=history><h3>'+(daily?'Evolução diária':'Evolução acumulada por hora')+'</h3><div class=key>'+['Lucro','Gasto','Receita'].map((v,i)=>'<span style="color:'+palette[i]+'">'+v+'</span>').join('')+'</div><svg role="img" aria-label="Histórico em dólares" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" onpointermove="pointAt(event)" onpointerdown="pointAt(event)">'+ticks.map(v=>'<text x="42" y="'+(y(v)+4)+'" text-anchor="end">'+Math.round(v).toLocaleString('pt-BR')+'</text><path stroke="#344150" d="M48 '+y(v)+'H'+width+'"/>').join('')+keys.map((k,j)=>'<polyline fill="none" stroke-width="2" stroke="'+palette[j]+'" points="'+series.map((p,i)=>axis[i]+','+y(p[k])).join(' ')+'"/>').join('')+labels.map(i=>'<text x="'+axis[i]+'" y="'+(height-4)+'" text-anchor="middle">'+esc(series[i].label)+'</text>').join('')+'<g id=marker><path d="M0 12V'+(height-24)+'" stroke="#93a6b7" stroke-dasharray="3 3"/></g></svg><output id=reading></output></article>'
}
function bars(){
 if(days.length!==1||!days[0].horas.length)return ''
 const samples=days[0].horas,byHour=new Map(samples.map(p=>[Number(p.hora.slice(0,2)),p]))
 return '<div class=split>'+['lucro','vendas'].map((k,j)=>{
 let previous=0
 const values=Array.from({length:24},(_,i)=>{
 const p=byHour.get(i)
 if(!p)return null
 const amount=r2(p[k]-previous)
 previous=p[k]
 return amount
 })
 const high=Math.max(0,...values),low=Math.min(0,...values),range=high-low||1
 const base=100*Math.abs(low)/range
 const describe=(v,h)=>String(h).padStart(2,'0')+'h — '+(j?v+' aprovações':cash(v))
 return '<article><h3>'+(j?'Vendas por hora':'Lucro por hora')+'</h3><div class=bars><div class=baseline style="bottom:'+base+'%"></div>'+values.map((v,h)=>'<button '+(v===null?'disabled':'aria-label="'+describe(v,h)+'" onpointerenter="readBar(this)" onclick="readBar(this)" onfocus="readBar(this)"')+'><span style="background:'+(v<0?'#df898d':palette[j])+';height:'+Math.abs(v)*100/range+'%;bottom:'+(v<0?base+100*v/range:base)+'%"></span></button>').join('')+'</div><div class=hourLabels>'+[0,4,8,12,16,20,23].map(h=>'<span>'+h+'h</span>').join('')+'</div><output>'+describe(values[Number(samples.at(-1).hora.slice(0,2))],Number(samples.at(-1).hora.slice(0,2)))+'</output></article>'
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
 return '<article><h3>Funil de conversão da Meta</h3><div class=funnel>'+[['Cliques',sums.click],['ICs',sums.ic],['Fronts',front.vendas-front.up_v],['Upsells',front.up_v]].map(([k,v])=>'<div><small>'+k+'</small><b>'+v.toLocaleString('pt-BR')+'</b><small>'+num(100*v/sums.click)+'%</small></div>').join('')+'</div><small>Participação sobre cliques. ICs informados pela Meta, vendas pela UTMify.</small></article>'
}
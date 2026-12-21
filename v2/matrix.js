// A matriz usa a mesma lista filtrada de campanhas que a aba Meta.
let matrixMetric='lucro',matrixGroup='leva',matrixBM='',matrixOnly=true
let currentMatrix=[]
const groupTitle={leva:'Leva',estrutura:'Estrutura'}
const metricTitle={lucro:'Lucro',roi:'ROI',gasto:'Gasto',fat:'Receita',vendas:'Vendas',up_f:'Upsell'}
const bmOf=name=>name?.match(/CA(\d+)/)?.[1]||''
function metricText(t){
 const n=t[matrixMetric]
 if(matrixMetric==='roi')return num(n)
 if(matrixMetric==='vendas')return String(n)
 return cash(n)
}
function matrixName(c){
 const key=c[matrixGroup]||'Outras'
 if(matrixGroup==='leva'&&key==='Outras'&&/VENCEDORES/i.test(c.campanha))return 'Vencedores'
 return key
}
function matrixCell(rows,heading,label){
 if(!rows.length)return '<td class=blank>—</td>'
 const t=totals(rows),value=t[matrixMetric]
 const tone=matrixMetric==='lucro'&&value?(value>0?'pos':'neg'):''
 const id=currentMatrix.push({rows,t,label})-1
 const detail=t.vendas?(t.vendas-t.up_v)+' front'+(t.up_v?' + '+t.up_v+' up':''):''
 return '<td class="'+(heading?'matrixTotal':'')+'"><button data-cell="'+id+'" onclick="cellInfo('+id+')" title="'+esc(label)+'" class="'+tone+'">'+metricText(t)+(detail?'<small>'+detail+'</small>':'')+'</button></td>'
}
function cellInfo(id){
 const {rows,t,label}=currentMatrix[id]
 const drawer=$('#drawer')
 const figures=[['Gasto',cash(t.gasto)],['Receita',cash(t.fat)],['Lucro',cash(t.lucro)],['ROI',num(t.roi)],['Aprovadas',t.vendas],['Upsell',cash(t.up_f)]]
 const map=new Map()
 for(const r of rows){
 const key=r.campanha_id||r.campanha
 if(!map.has(key))map.set(key,[])
 map.get(key).push(r)
 }
 drawer.innerHTML='<form method=dialog><button>Fechar ×</button></form><h2>'+esc(label)+'</h2><div class=cellStats>'+figures.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div><h3>Campanhas</h3>'+[...map.values()].map(list=>[list.at(-1),totals(list)]).sort((a,b)=>b[1].lucro-a[1].lucro).map(([c,v])=>'<article><div>'+esc(c.campanha)+'</div><p>'+esc(c.conta)+' / '+esc(c.status)+'</p><span class="'+(v.lucro<0?'neg':v.lucro>0?'pos':'')+'">'+cash(v.lucro)+'</span> de lucro / ROI '+num(v.roi)+'</article>').join('')
 drawer.showModal()
}
function repaintMatrix(){
 const panel=$('#matrix')
 panel.innerHTML=matrixBody()
}
function matrixBody(){
 currentMatrix=[]
 const maia=$('#user').value==='Maia'
 const available=days.flatMap(d=>d.campanhas)
 const bms=[...new Set(available.map(c=>bmOf(c.conta)).filter(Boolean))].sort()
 if(!maia||!bms.includes(matrixBM))matrixBM=''
 const filtered=available.filter(c=>(!matrixBM||bmOf(c.conta)===matrixBM)&&(!matrixOnly||c.gasto||c.vendas||c.up_f))
 const accounts=[...new Set(filtered.map(c=>c.conta))].sort((a,b)=>String(a).localeCompare(String(b),'pt-BR',{numeric:true}))
 const entries=new Map()
 for(const c of filtered){
 const label=matrixName(c)
 if(!entries.has(label))entries.set(label,[])
 entries.get(label).push(c)
 }
 function select(label,key,values,value){
 return '<label>'+label+'<select onchange="'+key+'=this.value;repaintMatrix()">'+Object.entries(values).map(([k,text])=>'<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>'
 }
 const controls='<div class=matrixControls>'+select('Agrupar por','matrixGroup',groupTitle,matrixGroup)+select('Métrica','matrixMetric',metricTitle,matrixMetric)+(maia?select('BM','matrixBM',Object.fromEntries([['','Todas'],...bms.map(x=>[x,'BM '+x])]),matrixBM):'')+'<label class=check><input type=checkbox '+(matrixOnly?'checked':'')+' onchange="matrixOnly=this.checked;repaintMatrix()">Com atividade</label></div>'
 if(!accounts.length)return controls+'<p>Nenhuma campanha para esta seleção.</p>'
 const headings=accounts.map(name=>'<th>'+esc(String(name).replace(/^GM /,''))+'</th>').join('')
 const groups=[...entries].map(([k,v])=>[k,v,totals(v)]).sort((a,b)=>(b[2][matrixMetric]??-Infinity)-(a[2][matrixMetric]??-Infinity))
 function row(name,rows,summary){
 return '<tr><td>'+esc(name)+'</td>'+matrixCell(rows,true,name+' / Todas as contas')+accounts.map(account=>matrixCell(rows.filter(r=>r.conta===account),summary,name+' / '+account)).join('')+'</tr>'
 }
 return controls+'<div class="scroll matrixScroll"><table class=matrix><thead><tr><th>'+groupTitle[matrixGroup]+'</th><th>Total</th>'+headings+'</tr></thead><tbody>'+row('Total',filtered,true)+groups.map(([k,list])=>row(k,list,false)).join('')+'</tbody></table></div><small>Valores das campanhas com detalhamento. Selecione um valor para ver as campanhas.</small>'
}
function matrix(){
 return '<article id=matrixPanel><h3>Resultado por conta</h3><div id=matrix>'+matrixBody()+'</div></article>'
}
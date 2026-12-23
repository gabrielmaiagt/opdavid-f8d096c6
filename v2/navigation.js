const routeNames=['resumo','meta','vendas','vendas-meta','anotacoes']
const periodNames=['hoje','ontem','7d','30d','mes','data','intervalo','mes-passado','historico']
function currentRoute(){
 const params=new URLSearchParams()
 const user=$('#user').value.toLowerCase(),idx=$('#period').selectedIndex
 if(user!=='maia')params.set('painel',user)
 if(idx>0)params.set('periodo',periodNames[idx])
 if(idx===5||idx===6)params.set('de',$('#date').value)
 if(idx===6)params.set('ate',$('#endDate').value)
 if(page===2&&statusFilter!=="Todos")params.set("status",statusFilter)
 if(page===2&&orderStage)params.set("tipo",orderStage)
 if(!include)params.set('upsell','0')
 if(page===1&&level!==1)params.set('nivel',String(level))
 return '#'+routeNames[page]+(params.size?'?'+params:'')
}
function replaceRoute(){
 const state={route:true,level,account,campaign,selectedSet,kind,filterAccount,showSpent,showProfit,statusFilter,orderStage}
 if(page===1)Object.assign(state,{parents,grid:gridSnapshot()})
 const route=currentRoute()
 document.title=pages[page]+' — '+$('#user').value+' | Dash V2'
 const target=route==='#resumo'&&!location.hash?location.pathname+location.search:route
 if(location.hash!==route||!history.state||JSON.stringify(history.state)!==JSON.stringify(state)){
 try{history.replaceState(state,'',target)}catch{}
 }
}
function navigatePage(index){
 if(page!==index)history.pushState(null,'','#'+routeNames[index])
 go(index)
 window.scrollTo({top:0,left:0})
}
function startRoute(){
 const [path,query]=location.hash.slice(1).split('?')
 const params=new URLSearchParams(query)
 const user=params.get('painel')
 $('#user').selectedIndex=Math.max(0,['maia','abade','david','tiktok'].indexOf(user))
 $('#period').selectedIndex=Math.max(0,periodNames.indexOf(params.get('periodo')))
 $('#date').value=params.get('de')||''
 $('#endDate').value=params.get('ate')||''
 include=params.get('upsell')!=='0'
 page=Math.max(0,routeNames.indexOf(path))
 const previous=history.state?.route?history.state:{}
 parents=previous.parents||[];gridView=previous.grid?.gridView||freshView()
 filterAccount=previous.filterAccount||''
 kind=['Venda','Aquecimento'].includes(previous.kind)?previous.kind:''
 showSpent=!!previous.showSpent
 showProfit=!!previous.showProfit
 const level=page===1?(['0','1','2','3'].includes(params.get('nivel'))?Number(params.get('nivel')):1):0
 if($('#drawer').open)$('#drawer').close()
 const statusFilter=["Aprovados","Pendentes","Upsells"].find(x=>page===2&&x===params.get("status"))||"Todos"
 const orderStage=statusFilter==="Pendentes"&&params.get("tipo")==="front"?"front":statusFilter==="Aprovados"&&params.get("tipo")==="up"?"up":""
 return load({...previous,route:true,level,statusFilter,orderStage})
}
window.addEventListener('popstate',startRoute)

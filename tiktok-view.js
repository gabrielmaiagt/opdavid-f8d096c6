function tikTokView(list){
 const sum=rows=>rows.reduce((a,r)=>{for(const k in a)a[k]+=r[k]||0;return a},{front:0,upsell:0,pendentes:0,fat:0})
 const total=sum(list.map(x=>x.resumo))
 const usd=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'USD'})
 const block=(k,title)=>{
  const map=new Map()
  for(const day of list)for(const [name,row] of Object.entries(day.grupos[k])){
   map.set(name,sum([map.get(name)||{},row]))
  }
  if(!map.size)return ''
  const rows=[...map].sort(([a,x],[b,y])=>k==='hora'?a.localeCompare(b):y.fat-x.fat)
  return '<article><h3>'+title+'</h3>'+rows.map(([name,r])=>'<div class="ttRow"><div><b>'+esc(name)+(k==='hora'?'h':'')+'</b><br><small>'+r.front+' fronts · '+r.upsell+' upsells · '+r.pendentes+' pendentes</small></div><strong>'+usd(r.fat)+'</strong></div>').join('')+'</article>'
 }
 return `<section class="ttSales"><style>
 .ttSales{min-width:0;display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))}
 .ttSales article,.ttStats>div{min-width:0;padding:16px;border:1px solid #8398a638;border-radius:16px;background:var(--card,#8398a60d)}
 .ttSales h3{margin:0 0 12px;font-size:17px}.ttSales small{font-size:12px;opacity:.84}
 .ttStats,.ttSales>h2{grid-column:1/-1;margin:0}.ttStats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
 .ttStats b{display:block;margin-top:8px;font-size:clamp(17px,2vw,26px)}
 .ttRow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid #8398a631;font-size:14px;overflow-wrap:anywhere}
 .ttRow strong{white-space:nowrap;font-size:14px}
 @media(max-width:760px){.ttStats{grid-template-columns:repeat(2,1fr)}.ttStats>div{padding:10px}.ttRow strong{font-size:12px}}
 </style><h2>TikTok · Vendas</h2><div class="ttStats">${[['Fronts',total.front],['Upsells',total.upsell],['Pendentes',total.pendentes],['Faturamento',usd(total.fat)]].map(([label,n])=>'<div>'+label+'<b>'+n+'</b></div>').join('')}</div>
 ${block('hora','Por hora · Brasília')}${block('pais','Por país')}${block('campanha','Campanhas')}${block('anuncio','Anúncios')}</section>`
}

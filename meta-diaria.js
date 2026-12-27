const faixasDiarias = [[3150,46],[4630,93],[9260,278],[18520,926]]

function metaDiaria(fat, dia, v2=false, historico) {
  if (!Number.isFinite(fat)) return ''
  const usd = n => 'US$ '+n.toLocaleString('pt-BR',{maximumFractionDigits:2})
  const atual = faixasDiarias.findLastIndex(([meta])=>fat>=meta)
  const mes = new Date(dia+'T12:00:00Z').toLocaleString('pt-BR',{month:'long',timeZone:'UTC'})
  const contagem = faixasDiarias.map(()=>0)
  for(const [data,registro] of Object.entries(historico||{})){
    if(data>=dia || data.slice(0,7)!==dia.slice(0,7)) continue
    const valor=v2?registro:registro?.resumo?.fat
    if(!Number.isFinite(valor)) continue
    const faixa=faixasDiarias.findLastIndex(([meta])=>valor>=meta)
    if(faixa>=0) contagem[faixa]++
  }
  if(atual>=0) contagem[atual]++
  const dias=contagem.reduce((a,b)=>a+b,0)
  const detalhe=contagem.map((n,i)=>n?n+' × '+usd(faixasDiarias[i][0]):'').filter(Boolean).join(' · ')
  const maxima = atual===faixasDiarias.length-1
  const [meta, premio] = faixasDiarias[maxima?atual:atual+1]
  const pct = maxima?100:Math.min(99.9,Math.floor(Math.max(0,fat)*1000/meta)/10)
  const hoje = new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
  const quando = dia===hoje?'hoje':'em '+dia.slice(5).split('-').reverse().join('/')
  const tag=v2?'article':'section', heading=v2?'h3':'h2'
  return `<${tag} class="daily-goal" aria-label="Meta diária e progresso">
  <style>
  .daily-goal{--earned:var(--mint,var(--m));--quiet:var(--muted,var(--s));--edge:var(--rule,var(--b));--gap:var(--space-3,12px)}
  .daily-goal .dg-month{margin-top:10px;padding-top:8px;border-top:1px solid var(--edge);font-size:13px}
  .daily-goal .dg-row{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:4px var(--gap)}
  .daily-goal .dg-copy{font-size:16px;font-weight:600;line-height:1.4}
  .daily-goal .dg-earned{color:var(--earned)}
  .daily-goal .dg-track{height:5px;border-radius:5px;background:var(--edge);overflow:hidden;margin:9px 0 var(--gap)}
  .daily-goal .dg-track div{height:100%;background:var(--earned);border-radius:inherit}
  .daily-goal .dg-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-2,8px);margin-bottom:var(--gap)}
  .daily-goal .dg-step{border:1px solid var(--edge);border-radius:var(--radius-control,12px);padding:8px var(--gap);color:var(--quiet);font-size:13px}
  .daily-goal .dg-step.dg-now{border-color:var(--earned);background:color-mix(in srgb,var(--earned) 8%,transparent);color:inherit}
  .daily-goal .dg-label{font-weight:600;font-size:14px}
  .daily-goal .dg-status,.daily-goal .dg-note{font-size:12px}
  .daily-goal .dg-note{color:var(--quiet);text-wrap:balance}
  .daily-goal .dg-copy span{white-space:nowrap}
  .daily-goal .dg-earned b{display:inline;font:inherit;font-weight:700;margin:0}
  @media(max-width:760px){
    .daily-goal .dg-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
    .daily-goal .dg-step{padding:7px 9px;font-size:12px}
    .daily-goal .dg-copy{font-size:15px}
  }
  </style>
  <${heading}>Meta diária e progresso</${heading}>
  <div class="dg-row">
    <div class="dg-copy">${maxima?'Meta máxima batida — comissão '+usd(premio):
      'Faltam '+usd(meta-fat)+' para '+usd(meta)+' <span>(comissão '+usd(premio)+')</span>'}</div>
    <div class="dg-earned">${usd(fat)} · ${pct.toLocaleString('pt-BR')}%</div>
  </div>
  <div class="dg-track"><div style="width:${pct}%"></div></div>
  <div class="dg-grid">${faixasDiarias.map(([m,c],i)=>`
    <div class="dg-step${i===atual?' dg-now':''}">
      <div class="dg-row"><span class="dg-label">${usd(m)}</span>
      ${i<=atual?`<span class="dg-earned dg-status">✓ ${i===atual?'Atual':'Atingida'}</span>`:''}</div>
      Comissão ${usd(c)}
    </div>`).join('')}</div>
  <div class="dg-row"><div class="dg-earned">Comissão garantida ${quando}: <b>${usd(faixasDiarias[atual]?.[1]??0)}</b></div>
  <div class="dg-note">Plano padrão — vale somente a maior faixa atingida no dia</div></div>
  ${historico?`<div class="dg-row dg-month"><span>${mes[0].toUpperCase()+mes.slice(1)}: ${dias} ${dias===1?'dia':'dias'} com meta batida</span><span class="dg-note">${detalhe}</span></div>`:'<div class="dg-note">Histórico mensal indisponível</div>'}
  </${tag}>`
}

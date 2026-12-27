const faixasDiarias = [[3150,46],[4630,93],[9260,278],[18520,926]]

function metaDiaria(fat, dia) {
  if (!Number.isFinite(fat)) return ''
  const usd = n => 'US$ '+n.toLocaleString('pt-BR',{maximumFractionDigits:2})
  const atual = faixasDiarias.findLastIndex(([meta])=>fat>=meta)
  const maxima = atual===faixasDiarias.length-1
  const [meta, premio] = faixasDiarias[maxima?atual:atual+1]
  const pct = maxima?100:Math.min(99.9,Math.floor(Math.max(0,fat)*1000/meta)/10)
  const hoje = new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
  const quando = dia===hoje?'hoje':'em '+dia.slice(5).split('-').reverse().join('/')
  return `<div class="daily-goal" role="region" aria-label="Meta diária e progresso">
  <style>
  .daily-goal{grid-column:1/-1;margin:12px 0 18px;padding:clamp(14px,2vw,24px);background:linear-gradient(115deg,#12232c,#17172c);border:1px solid #344052;border-radius:18px;color:#bdc9dc;font:13px/1.45 system-ui;font-variant-numeric:tabular-nums}
  .daily-goal strong{display:block;margin:0;letter-spacing:normal;color:#f7f8ff;font-size:17px}
  .daily-goal .dg-line{margin:14px 0 9px;font-size:clamp(18px,2vw,24px);line-height:1.28}
  .daily-goal .dg-track{background:#354055;height:9px;border-radius:10px;overflow:hidden;margin:6px 0 16px}
  .daily-goal .dg-track div{height:100%;background:linear-gradient(90deg,#9365ff,#c5acff)}
  .daily-goal .dg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:14px}
  .daily-goal .dg-grid>div{padding:10px;background:#09152188;border:1px solid #354055;border-radius:12px}
  .daily-goal .dg-grid .dg-now{background:#9365ff24;border-color:#b58aff}
  .daily-goal .dg-earned{color:#69efbe;font-weight:650}
  .daily-goal .dg-grid span{display:inline-block;font-size:12px}
  </style>
  <strong>Meta diária e progresso</strong>Plano padrão — vale somente a maior faixa atingida no dia
  <strong class="dg-line">${maxima?'Meta máxima batida — comissão '+usd(premio):
    'Faltam '+usd(meta-fat)+' para a próxima meta de '+usd(meta)+' (comissão '+usd(premio)+')'}</strong>
  ${usd(fat)} de ${usd(meta)} <span style="float:right;color:#cfbaff">${pct.toLocaleString('pt-BR')}%</span>
  <div class="dg-track"><div style="width:${pct}%"></div></div>
  <div class="dg-grid">${faixasDiarias.map(([m,c],i)=>`
    <div class="${i===atual?'dg-now':''}"><strong>${usd(m)}</strong>Comissão ${usd(c)}
    ${i<=atual?`<span class="dg-earned">✓ ${i===atual?'faixa atual':'atingida'}</span>`:''}</div>`).join('')}</div>
  <strong class="dg-earned">Comissão garantida ${quando}: ${usd(faixasDiarias[atual]?.[1]??0)}</strong></div>`
}

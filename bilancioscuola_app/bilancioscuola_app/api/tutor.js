// ============================================================================
// BilancioScuola App v1.0 — Revisore & Tutor AI Bilancio (Gemini + Fallback Offline)
// ============================================================================

function buildOfflineReview(ctx) {
  const k = ctx.kpi || {};
  const lines = [];
  lines.push(`📊 **Analisi Didattica Automatica — ${ctx.ragione_sociale || 'Azienda'} (${ctx.forma_giuridica || ''})**`);

  const roe = Number(k.roe || 0);
  const roi = Number(k.roi || 0);
  const rod = Number(k.rod || 0);
  const ros = Number(k.ros || 0);
  const lev = Number(k.leverage || 0);
  const pcn = Number(k.pcn || 0);
  const cr = Number(k.currentRatio || 0);

  if (roe >= 8) lines.push(`- **Redditività del Capitale Proprio (ROE ${roe.toFixed(2)}%):** ottima remunerazione per i soci/azionisti, superiore ai rendimenti privi di rischio.`);
  else if (roe > 0) lines.push(`- **Redditività del Capitale Proprio (ROE ${roe.toFixed(2)}%):** positiva ma migliorabile; verifica l'incidenza degli oneri finanziari e fiscali.`);
  else lines.push(`- **Redditività del Capitale Proprio (ROE ${roe.toFixed(2)}%):** negativa; occorre analizzare le cause della perdita nella gestione caratteristica o finanziaria.`);

  if (roi > rod && roi > 0) {
    lines.push(`- **Effetto Leva Finanziaria POSITIVO (ROI ${roi.toFixed(2)}% > ROD ${rod.toFixed(2)}%):** il rendimento del capitale investito supera il costo dell'indebitamento; l'indebitamento amplifica il ROE (purché il Leverage resti sostenibile).`);
  } else if (rod > 0) {
    lines.push(`- **Effetto Leva Finanziaria NEGATIVO (ROI ${roi.toFixed(2)}% ≤ ROD ${rod.toFixed(2)}%):** il costo del debito supera la redditività operativa; conviene ridurre l'indebitamento o migliorare il ROS (${ros.toFixed(2)}%).`);
  }

  if (pcn >= 0 && cr >= 1.5) {
    lines.push(`- **Equilibrio Finanziario a breve (PCN € ${pcn.toLocaleString('it-IT', { minimumFractionDigits: 2 })}, Current Ratio ${cr.toFixed(2)}):** solido! L'attivo corrente copre agevolmente i debiti a breve scadenza.`);
  } else if (pcn >= 0) {
    lines.push(`- **Equilibrio Finanziario a breve (PCN € ${pcn.toLocaleString('it-IT', { minimumFractionDigits: 2 })}, Current Ratio ${cr.toFixed(2)}):** sufficiente ma vicino alla soglia minima (target ≥ 1,5). Monitora tempi di incasso clienti e giacenze di magazzino.`);
  } else {
    lines.push(`- **Tensione di Liquidità (PCN negativo € ${pcn.toLocaleString('it-IT', { minimumFractionDigits: 2 })}):** le passività correnti superano l'attivo corrente; segnala squilibrio finanziario nel breve periodo.`);
  }

  if (lev > 0) {
    lines.push(`- **Struttura Finanziaria (Leverage ${lev.toFixed(2)}):** ${lev <= 2 ? 'ben capitalizzata (basso indebitamento).' : (lev <= 3 ? 'equilibrata ma da presidiare.' : 'elevato indebitamento (> 3): consigliabile ricapitalizzazione o autofinanziamento.')}`);
  }

  lines.push(`\n💡 **Spunto per la Relazione (stile Seconda Prova ITE):** collega sempre la redditività (ROE/ROI/ROS) alla struttura finanziaria (Leverage, Margine di struttura, PCN) e proponi almeno due azioni manageriali concrete per l'esercizio successivo.`);
  return lines.join('\n');
}

function buildOfflineEsgReview(ctx) {
  const items = Array.isArray(ctx.esg_items) ? ctx.esg_items : [];
  const filled = items.filter((i) => i.valoreN !== '' && i.valoreN !== null && i.valoreN !== undefined);
  const byDim = { E: 0, S: 0, G: 0 };
  filled.forEach((i) => { if (byDim[i.dim] !== undefined) byDim[i.dim]++; });
  const improved = filled.filter((i) => {
    const n = Number(i.valoreN), p = Number(i.valoreN1);
    if (i.valoreN1 === '' || i.valoreN1 === null || isNaN(n) || isNaN(p)) return false;
    return i.better === 'lower' ? n <= p : n >= p;
  });

  const lines = [];
  lines.push(`🌿 **Valutazione Didattica Bilancio di Sostenibilità (ESG / CSRD) — ${ctx.ragione_sociale || 'Azienda'}**`);
  lines.push(`- **Copertura rendicontazione:** compilati **${filled.length}/${items.length}** indicatori (Ambientali E: ${byDim.E} · Sociali S: ${byDim.S} · Governance G: ${byDim.G}).`);
  if (improved.length) {
    lines.push(`- **Trend positivo rispetto all'anno precedente:** miglioramento rilevato su **${improved.length}** KPI, tra cui *${improved.slice(0, 3).map((x) => x.nome).join(', ')}*.`);
  }
  if (byDim.E === 0 || byDim.S === 0 || byDim.G === 0) {
    lines.push(`- **Area da completare:** per una rendicontazione coerente con la Direttiva CSRD / standard ESRS, compila almeno 2 indicatori per ciascuna dimensione (E, S, G) indicando anche l'obiettivo target.`);
  }
  lines.push(`- **Collegamento al Bilancio Civilistico:** evidenzia in Nota Integrativa / Relazione sulla Gestione (Art. 2428 c.c.) come gli investimenti sostenibili (es. fotovoltaico, formazione, filiera corta) migliorano nel medio termine sia il posizionamento competitivo sia l'accesso al credito bancario (criteri ESG).`);
  return lines.join('\n');
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const mode = String(body.mode || 'bilancio');
  const ctx = body.context || {};
  const question = String(body.question || 'Commenta lo stato di salute economica, patrimoniale e finanziaria del bilancio.').slice(0, 1200);

  if (!apiKey) {
    const reply = mode === 'esg' ? buildOfflineEsgReview(ctx) : buildOfflineReview(ctx);
    return res.status(200).json({ ok: true, engine: 'offline', reply });
  }

  try {
    const prompt = mode === 'esg'
      ? [
          'Sei un docente esperto di Economia Aziendale e Rendicontazione di Sostenibilità (ESG / Direttiva CSRD / ESRS) in un Istituto Tecnico Economico italiano.',
          'Analizza gli indicatori ESG forniti per lo studente in italiano chiaro (max 220 parole), evidenziando punti di forza, criticità e 2-3 azioni concrete di sostenibilità collegate alla gestione aziendale.',
          `Contesto ESG: ${JSON.stringify(ctx).slice(0, 3500)}`,
          `Richiesta: ${question}`
        ].join('\n\n')
      : [
          'Sei un docente esperto di Economia Aziendale in un Istituto Tecnico Economico (ITE AFM / Turismo) italiano.',
          'Rispondi in italiano chiaro, rigoroso ma accessibile a studenti di 4ª e 5ª superiore, citando se utile gli articoli del Codice Civile (2423, 2423-bis, 2424, 2425, 2426, 2427 c.c.) e i principi OIC.',
          'Non inventare numeri diversi da quelli forniti nel contesto. Dai feedback costruttivo e 2-3 suggerimenti pratici.',
          `Contesto Azienda: ${JSON.stringify(ctx).slice(0, 3500)}`,
          `Richiesta studente: ${question}`
        ].join('\n\n');

    const model = 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 750 }
      })
    });
    const data = await r.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Risposta vuota da Gemini');
    return res.status(200).json({ ok: true, engine: 'gemini', reply: text });
  } catch (_) {
    const reply = mode === 'esg' ? buildOfflineEsgReview(ctx) : buildOfflineReview(ctx);
    return res.status(200).json({ ok: true, engine: 'offline', reply });
  }
};

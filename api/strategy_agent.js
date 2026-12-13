// ============================================================================
// BilancioScuola App v1.2 — Agente IA "CFO Strategico & Controllo Interno di Gestione"
// Integra Bilancio Civilistico (2424-2425 c.c.), Riclassificazione & Indici,
// Co.An. (BEP/Scostamenti/Make-or-Buy), Rendiconto OIC 10 e Bilancio ESG.
// ============================================================================

const CONTASCUOLA_TUTOR_BRIDGE = 'https://contascuola-app.vercel.app/api/tutor';

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function extractJson(text) {
  const raw = String(text || '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  const s = candidate.indexOf('{');
  const e = candidate.lastIndexOf('}');
  if (s === -1 || e <= s) return null;
  try { return JSON.parse(candidate.slice(s, e + 1)); } catch (_) { return null; }
}

async function callGeminiStrategy(prompt) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (apiKey) {
    const models = Array.from(new Set([process.env.GEMINI_MODEL || '', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'].filter(Boolean)));
    for (const mdl of models) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 1600, responseMimeType: 'application/json' }
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          const txt = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('\n');
          const parsed = extractJson(txt);
          if (parsed) return { parsed, engine: `gemini-direct:${mdl}` };
        }
      } catch (_) {}
    }
  }

  // Bridge automatico verso /api/tutor di ContaScuola se GEMINI_API_KEY non e impostata su BilancioScuola
  try {
    const res = await fetch(CONTASCUOLA_TUTOR_BRIDGE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stile: 'semplice',
        contesto: 'Modalita JSON CFO Strategico & Controllo Interno di Gestione (5a AFM): restituisci solo JSON valido.',
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.risposta) {
      const parsed = extractJson(data.risposta);
      if (parsed) return { parsed, engine: `gemini-bridge:${data.model || 'contascuola'}` };
    }
  } catch (_) {}

  return { parsed: null, engine: 'deterministic-cfo' };
}

function evaluateInternalControl(ctx) {
  const k = ctx.kpi || {};
  const m = ctx.margini || {};
  const b = ctx.bilancio || {};
  const oic = ctx.rendiconto || {};
  const esg = ctx.esg || {};

  const roe = Number(k.roe || 0);
  const roi = Number(k.roi || 0);
  const rod = Number(k.rod || 0);
  const ros = Number(k.ros || 0);
  const lev = Number(k.leverage || 0);
  const cr = Number(k.currentRatio || 0);
  const pcn = Number(m.pcn || 0);
  const utile = Number(b.utile || 0);
  const cashOp = Number(oic.op || 0);
  const esgFilled = Number(esg.compilati || 0);
  const esgTot = Number(esg.totali || 12);

  const semRed = (roe >= 7 && ros >= 6 && utile > 0) ? 'verde' : (utile > 0 ? 'giallo' : 'rosso');
  const semLeva = (roi > rod && lev > 0 && lev <= 2.8) ? 'verde' : ((roi >= rod && lev <= 3.5) ? 'giallo' : 'rosso');
  const semLiq = (pcn >= 0 && cr >= 1.5) ? 'verde' : ((pcn >= 0 && cr >= 1.1) ? 'giallo' : 'rosso');
  const semCash = (cashOp > 0) ? 'verde' : (cashOp === 0 ? 'giallo' : 'rosso');
  const semEsg = (esgFilled >= 6) ? 'verde' : (esgFilled >= 2 ? 'giallo' : 'rosso');

  const semafori = [
    { area: 'Redditività & Margini Operativi', stato: semRed, nota: `ROE ${roe.toFixed(2)}% · ROI ${roi.toFixed(2)}% · ROS ${ros.toFixed(2)}% (Utile € ${utile.toLocaleString('it-IT', { minimumFractionDigits: 2 })})` },
    { area: 'Leva Finanziaria & Solidità', stato: semLeva, nota: `ROI ${roi.toFixed(2)}% vs ROD ${rod.toFixed(2)}% · Leverage ${lev.toFixed(2)} (${roi > rod ? 'leva positiva' : 'leva negativa/neutra'})` },
    { area: 'Liquidità & Equilibrio Breve', stato: semLiq, nota: `PCN € ${pcn.toLocaleString('it-IT', { minimumFractionDigits: 2 })} · Current Ratio ${cr.toFixed(2)} (target ≥ 1,50)` },
    { area: 'Cash Flow & Controllo Interno (OIC 10)', stato: semCash, nota: `Flusso gestione operativa € ${cashOp.toLocaleString('it-IT', { minimumFractionDigits: 2 })} · Controllo scostamenti e BEP` },
    { area: 'Sostenibilità ESG & CSRD', stato: semEsg, nota: `${esgFilled}/${esgTot} indicatori ESG rendicontati (target almeno 2 per area E, S, G)` }
  ];

  let score = 100;
  semafori.forEach((s) => {
    if (s.stato === 'rosso') score -= 18;
    else if (s.stato === 'giallo') score -= 8;
  });
  score = Math.max(25, Math.min(98, score));
  return { score, semafori };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') return res.status(200).json({ ok: true, agent: 'CFO Strategico & Controllo Interno (BilancioScuola)' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const ctx = body.context || {};
    const obiettivo = String(body.obiettivo || 'Crescita equilibrata, efficienza operativa e controllo rischi').slice(0, 150);
    const note = String(body.note || '').trim().slice(0, 300);
    const azienda = String(ctx.ragione_sociale || 'Azienda Simulata').slice(0, 100);
    const anno = parseInt(ctx.anno, 10) || 2026;

    const evalCtrl = evaluateInternalControl(ctx);
    const k = ctx.kpi || {};
    const b = ctx.bilancio || {};
    const coan = ctx.coan || {};

    const prompt = [
      'Sei l’Agente IA "CFO Strategico & Controller di Gestione" di BilancioScuola (5ª AFM / Esame di Stato).',
      `Azienda: "${azienda}" (${ctx.forma_giuridica || 'S.r.l.'}) · Anno base: ${anno} · Obiettivo CdA: "${obiettivo}".`,
      note ? `Vincoli / note management: ${note}` : '',
      `BILANCIO: Ricavi/Valore Prod. € ${round2(b.totA)}, Costi Prod. € ${round2(b.totB)}, Utile € ${round2(b.utile)}, Tot. Attivo € ${round2(b.totAttivo)}, PN € ${round2(b.totPN)}.`,
      `INDICI: ROE ${round2(k.roe)}%, ROI ${round2(k.roi)}%, ROD ${round2(k.rod)}%, ROS ${round2(k.ros)}%, Leverage ${round2(k.leverage)}, Current Ratio ${round2(k.currentRatio)}, PCN € ${round2(ctx.margini?.pcn)}.`,
      `CO.AN. & OIC 10: ${JSON.stringify({ coan, rendiconto: ctx.rendiconto, esg: ctx.esg })}`,
      `SEMAFORI CONTROLLO INTERNO (Score ${evalCtrl.score}/100): ${JSON.stringify(evalCtrl.semafori)}`,
      'Compito: elabora una relazione di Pianificazione Strategica Triennale e Controllo Interno di Gestione rigorosa, chiara e utilizzabile in stile Seconda Prova ITE.',
      'Rispondi ESCLUSIVAMENTE con JSON valido:',
      `{"diagnosi_executive":"3 frasi chiare collegando redditività, leva finanziaria, liquidità e controllo interno","swot":{"s":"...","w":"...","o":"...","t":"..."},"azioni_controllo_interno":[{"area":"...","criticita":"...","azione_correttiva":"...","kpi_monitoraggio":"..."}],"piano_triennale":[{"anno":${anno + 1},"focus":"...","target_ricavi_delta":"+6%","target_ros":"...","azione_chiave":"..."},{"anno":${anno + 2},"focus":"...","target_ricavi_delta":"+8%","target_ros":"...","azione_chiave":"..."},{"anno":${anno + 3},"focus":"...","target_ricavi_delta":"+10%","target_ros":"...","azione_chiave":"..."}],"target_coan":{"cf_target":${Math.max(10000, Math.round((Number(coan.cf) || 60000) * 0.95))},"prezzo_target":${Math.max(10, Math.round((Number(coan.prezzo) || 120) * 1.04))},"cv_target":${Math.max(5, Math.round((Number(coan.cv) || 65) * 0.96))},"motivazione":"..."}}`
    ].filter(Boolean).join('\n');

    const ai = await callGeminiStrategy(prompt);
    const cfBase = Number(coan.cf) || 60000;
    const pBase = Number(coan.prezzo) || 120;
    const cvBase = Number(coan.cv) || 65;

    const fallback = {
      diagnosi_executive: `"${azienda}" chiude l'esercizio ${anno} con un Indice di Salute del Controllo Interno pari a ${evalCtrl.score}/100 (ROE ${round2(k.roe)}%, ROI ${round2(k.roi)}%, ROD ${round2(k.rod)}%, Current Ratio ${round2(k.currentRatio)}). Per perseguire l'obiettivo "${obiettivo}", il management deve integrare il controllo mensile degli scostamenti di Co.An. con la gestione attiva del capitale circolante e della leva finanziaria.`,
      swot: {
        s: Number(k.roe) >= 7 ? `Buona redditività del capitale proprio (ROE ${round2(k.roe)}%) e capacità di autofinanziamento.` : 'Impianto contabile e riclassificazione già strutturati per il monitoraggio dei margini.',
        w: Number(k.currentRatio) < 1.5 ? `Equilibrio finanziario a breve da rafforzare (Current Ratio ${round2(k.currentRatio)} < 1,50).` : 'Esposizione ai costi fissi di struttura da monitorare tramite Break-Even e Margine di Sicurezza.',
        o: 'Espansione su linee/servizi a più alto Margine di Contribuzione e accesso a crediti agevolati legati agli obiettivi ESG/CSRD.',
        t: 'Aumento del costo del denaro (ROD) e tensione sui prezzi delle materie prime/energia.'
      },
      azioni_controllo_interno: [
        { area: 'Budget & Variance Analysis', criticita: 'Rischio deriva costi variabili e inefficienze di volume', azione_correttiva: 'Attivare controllo mensile degli scostamenti (volume, efficienza, prezzo) nella scheda Co.An. con soglia di allarme ±5%.', kpi_monitoraggio: 'Scostamento globale < 5%' },
        { area: 'Tesoreria & Capitale Circolante', criticita: `PCN € ${round2(ctx.margini?.pcn).toLocaleString('it-IT')} e tempi medi di incasso`, azione_correttiva: 'Ridurre i giorni medi di incasso clienti (DSO) e sincronizzare le scadenze fornitori col flusso operativo OIC 10.', kpi_monitoraggio: 'Current Ratio ≥ 1,60 · Cash Flow Op. > 0' },
        { area: 'Leva Finanziaria & Investimenti', criticita: `Differenziale ROI (${round2(k.roi)}%) vs ROD (${round2(k.rod)}%)`, azione_correttiva: 'Finanziare nuovi investimenti solo se il ROI atteso supera il ROD di almeno 2 punti percentuali, mantenendo il Leverage ≤ 2,5.', kpi_monitoraggio: 'ROI − ROD ≥ +2% · Leverage ≤ 2,5' },
        { area: 'Sostenibilità ESG & Compliance', criticita: 'Rendicontazione parziale rispetto agli standard europei ESRS', azione_correttiva: 'Completare almeno 2 KPI per ciascuna area (E, S, G) legando l’efficienza energetica alla riduzione dei costi fissi.', kpi_monitoraggio: 'Copertura ESG ≥ 80%' }
      ],
      piano_triennale: [
        { anno: anno + 1, focus: 'Controllo Costi & Riequilibrio Finanziario', target_ricavi_delta: '+6%', target_ros: `${Math.max(7, round2(Number(k.ros) + 1.5))}%`, azione_chiave: 'Riduzione del 4% dei costi variabili/sprechi e taglio dei tempi di incasso clienti.' },
        { anno: anno + 2, focus: 'Crescita Selettiva & Mix Prodotti (Co.An.)', target_ricavi_delta: '+9%', target_ros: `${Math.max(9, round2(Number(k.ros) + 3))}%`, azione_chiave: 'Spinta commerciale sulle linee con Margine di Contribuzione unitario più elevato e valutazione Make or Buy.' },
        { anno: anno + 3, focus: 'Consolidamento Patrimoniale & Leadership ESG', target_ricavi_delta: '+10%', target_ros: `${Math.max(11, round2(Number(k.ros) + 4.5))}%`, azione_chiave: 'Autofinanziamento investimenti green/digitali, miglioramento rating bancario ESG e dividendi sostenibili.' }
      ],
      target_coan: {
        cf_target: Math.max(5000, Math.round(cfBase * 0.95)),
        prezzo_target: Math.max(5, round2(pBase * 1.04)),
        cv_target: Math.max(1, round2(cvBase * 0.96)),
        motivazione: 'Scenario target controllato: −5% costi fissi per efficienza energetica, −4% costi variabili anti-spreco e +4% riposizionamento prezzo/qualità per abbassare il Punto di Pareggio (BEP).'
      }
    };

    const plan = (ai.parsed && ai.parsed.diagnosi_executive && Array.isArray(ai.parsed.piano_triennale)) ? ai.parsed : fallback;
    return res.status(200).json({
      ok: true,
      azienda,
      anno,
      obiettivo,
      engine: ai.engine,
      health_score: evalCtrl.score,
      semafori: evalCtrl.semafori,
      piano: plan
    });
  } catch (err) {
    return res.status(500).json({ error: 'Errore Agente Strategia & Controllo: ' + (err?.message || String(err)) });
  }
};

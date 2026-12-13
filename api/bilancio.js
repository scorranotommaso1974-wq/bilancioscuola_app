// ============================================================================
// BilancioScuola App v1.0 — Vercel Serverless Proxy: /api/bilancio
// Legge in tempo reale i dati da ContaScuola (schema contascuola_app)
// e salva Nota Integrativa, Indici e Contabilità Analitica su Supabase
// ============================================================================

const SCHEMA = 'contascuola_app';

function getSbConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  return { url, key, configured: Boolean(url && key) };
}

function getTeacherPin() {
  return String(process.env.DOCENTE_PIN || '2026').trim();
}

function buildHeaders(key) {
  const headers = {
    'Content-Type': 'application/json',
    'apikey': key,
    'Accept-Profile': SCHEMA,
    'Content-Profile': SCHEMA,
    'Prefer': 'return=representation'
  };
  if (key.startsWith('eyJ')) {
    headers['Authorization'] = 'Bearer ' + key;
  }
  return headers;
}

async function sbFetch(cfg, table, method = 'GET', query = '', body = null) {
  const endpoint = `${cfg.url}/rest/v1/${table}${query ? '?' + query : ''}`;
  const res = await fetch(endpoint, {
    method,
    headers: buildHeaders(cfg.key),
    body: body !== null ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase ${res.status}: ${text.slice(0, 240)}`);
  }
  return text ? JSON.parse(text) : [];
}

function uid() {
  return Date.now() * 1000 + Math.floor(Math.random() * 999);
}

function cleanCode(v) {
  return String(v || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const cfg = getSbConfig();

  if (req.method === 'GET') {
    if (!cfg.configured) {
      return res.status(200).json({ ok: true, configured: false, schema: SCHEMA });
    }
    try {
      await sbFetch(cfg, 'operazioni', 'GET', 'select=id&limit=1');
      let bilancioReady = true;
      try {
        await sbFetch(cfg, 'bil_progetti', 'GET', 'select=id&limit=1');
      } catch (_) {
        bilancioReady = false;
      }
      return res.status(200).json({
        ok: true,
        configured: true,
        connected: true,
        contascuola_ready: true,
        bilancio_tables_ready: bilancioReady,
        schema: SCHEMA
      });
    } catch (err) {
      return res.status(200).json({
        ok: true,
        configured: true,
        connected: false,
        contascuola_ready: false,
        bilancio_tables_ready: false,
        schema: SCHEMA,
        error: err.message
      });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });
  if (!cfg.configured) {
    return res.status(503).json({ error: 'Database Supabase non configurato su Vercel (SUPABASE_URL e SUPABASE_KEY).' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const action = String(body.action || '');
    const codiceClasse = cleanCode(body.codice_classe);
    const codiceStudente = cleanCode(body.codice_studente);
    const teacherPin = body.teacher_pin ? String(body.teacher_pin).trim() : '';

    // 1. CARICA WORKSPACE STUDENTE (DATI LIVE CONTASCUOLA + PROGETTI BILANCIO/COAN)
    if (action === 'load_student_workspace') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Codice Classe e Codice Studente sono obbligatori.' });
      }
      const qBase = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const qConti = `or=(codice_classe.eq.STANDARD,codice_classe.eq.${encodeURIComponent(codiceClasse)})`;

      const [aziende, operazioni, conti, progetti, analitiche] = await Promise.all([
        sbFetch(cfg, 'aziende', 'GET', `${qBase}&order=id.asc`).catch(() => []),
        sbFetch(cfg, 'operazioni', 'GET', `${qBase}&order=data_operazione.asc,id.asc`).catch(() => []),
        sbFetch(cfg, 'conti', 'GET', qConti).catch(() => []),
        sbFetch(cfg, 'bil_progetti', 'GET', `${qBase}&order=updated_at.desc`).catch(() => []),
        sbFetch(cfg, 'bil_analitica', 'GET', `${qBase}&order=updated_at.desc`).catch(() => [])
      ]);

      return res.status(200).json({ ok: true, aziende, operazioni, conti, progetti, analitiche });
    }

    // 2. SALVA PROGETTO BILANCIO (PARAMETRI, NOTA INTEGRATIVA, RELAZIONE INDICI)
    if (action === 'save_progetto') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });
      }
      const p = body.progetto || {};
      const azKey = String(p.azienda_key || '').trim().slice(0, 80);
      const anno = String(p.anno || '2026').slice(0, 10);
      if (!azKey) return res.status(400).json({ error: 'azienda_key mancante.' });

      const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}&azienda_key=eq.${encodeURIComponent(azKey)}&anno=eq.${encodeURIComponent(anno)}`;
      const existing = await sbFetch(cfg, 'bil_progetti', 'GET', q);

      const payload = {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_key: azKey,
        ragione_sociale: String(p.ragione_sociale || 'Azienda').slice(0, 120),
        forma_giuridica: String(p.forma_giuridica || 'S.r.l.').slice(0, 40),
        anno,
        parametri: p.parametri || {},
        nota_integrativa: p.nota_integrativa || {},
        relazione_indici: String(p.relazione_indici || '').slice(0, 12000),
        kpi_snapshot: p.kpi_snapshot || {},
        updated_at: new Date().toISOString()
      };

      const saved = existing && existing.length
        ? await sbFetch(cfg, 'bil_progetti', 'PATCH', q, payload)
        : await sbFetch(cfg, 'bil_progetti', 'POST', '', { id: uid(), ...payload });

      return res.status(200).json({ ok: true, progetto: Array.isArray(saved) ? saved[0] : saved });
    }

    // 3. SALVA CONTABILITA' ANALITICA (CO.AN.)
    if (action === 'save_analitica') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });
      }
      const a = body.analitica || {};
      const azKey = String(a.azienda_key || '').trim().slice(0, 80);
      if (!azKey) return res.status(400).json({ error: 'azienda_key mancante.' });

      const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}&azienda_key=eq.${encodeURIComponent(azKey)}`;
      const existing = await sbFetch(cfg, 'bil_analitica', 'GET', q);

      const payload = {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_key: azKey,
        dati_coan: a.dati_coan || {},
        updated_at: new Date().toISOString()
      };

      const saved = existing && existing.length
        ? await sbFetch(cfg, 'bil_analitica', 'PATCH', q, payload)
        : await sbFetch(cfg, 'bil_analitica', 'POST', '', { id: uid(), ...payload });

      return res.status(200).json({ ok: true, analitica: Array.isArray(saved) ? saved[0] : saved });
    }

    // 4. CONSOLE DOCENTE (PROTETTA DA PIN)
    if (action === 'teacher_overview') {
      if (teacherPin !== getTeacherPin()) {
        return res.status(401).json({ error: 'PIN Docente non valido.' });
      }
      if (!codiceClasse) return res.status(400).json({ error: 'Specifica il Codice Classe.' });

      const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}`;
      const [progetti, analitiche, aziende, operazioni] = await Promise.all([
        sbFetch(cfg, 'bil_progetti', 'GET', `${q}&order=updated_at.desc`).catch(() => []),
        sbFetch(cfg, 'bil_analitica', 'GET', `${q}&order=updated_at.desc`).catch(() => []),
        sbFetch(cfg, 'aziende', 'GET', `select=codice_studente,ragione_sociale,forma_giuridica&${q}`).catch(() => []),
        sbFetch(cfg, 'operazioni', 'GET', `select=codice_studente&${q}`).catch(() => [])
      ]);

      return res.status(200).json({ ok: true, progetti, analitiche, aziende, operazioni_count: (operazioni || []).length });
    }

    return res.status(400).json({ error: `Azione non riconosciuta: ${action}` });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Errore interno del server BilancioScuola' });
  }
};

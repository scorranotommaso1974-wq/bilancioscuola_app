/* ============================================================================
 * BilancioScuola App v1.0 — Controller Principale
 * Legge i dati live da ContaScuola + 3 Casi d'Esame + Nota Integrativa + Indici + Co.An.
 * ============================================================================ */
(function () {
  'use strict';

  const API_URL = '/api/bilancio';
  const TUTOR_URL = '/api/tutor';
  const STORAGE_KEY = 'bilancioscuola_session_v1';
  const E = window.BilancioEngine;
  const A = window.BilancioAvanzati;

  const state = {
    codiceClasse: '',
    codiceStudente: '',
    teacherPin: '',
    csAziende: [],
    csOperazioni: [],
    csConti: [],
    savedProgetti: [],
    savedAnalitiche: [],
    selectedSourceKey: 'caso_industriale_spa',
    selectedAnno: '2026',
    formato: 'ordinario',
    ceRiclassMode: 'va',
    activeTab: 'bilancio',
    currentBilN: null,
    currentBilN1: null,
    currentMeta: { ragione_sociale: '', forma_giuridica: 'S.r.l.', isCase: true },
    currentRiclass: null,
    rendRows: [],
    esgSettore: 'generale',
    esgDimFilter: 'ALL',
    esgItems: [],
    quizAnswers: {},
    coanLines: [
      { nome: 'Linea A — Standard', qta: 1200, prezzo: 110, cv: 62, cfSpec: 18000, ore: 1400 },
      { nome: 'Linea B — Premium', qta: 650, prezzo: 195, cv: 105, cfSpec: 24000, ore: 1100 },
      { nome: 'Linea C — Entry', qta: 900, prezzo: 75, cv: 52, cfSpec: 9000, ore: 700 }
    ],
    docenteData: { progetti: [], analitiche: [], aziende: [], operazioni_count: 0 }
  };

  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function eur(n) {
    return '€ ' + (Number(n) || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function pct(n) {
    return (Number(n) || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
  }

  function toast(msg, type = 'ok') {
    const box = $('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  async function api(action, extra = {}) {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        codice_classe: extra.codice_classe || state.codiceClasse,
        codice_studente: extra.codice_studente || state.codiceStudente,
        teacher_pin: extra.teacher_pin !== undefined ? extra.teacher_pin : state.teacherPin,
        ...extra
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(data.error || `Errore server (${res.status})`);
    return data;
  }

  function showView(id) {
    ['view-auth', 'view-app', 'view-docente'].forEach((v) => $(v).classList.toggle('hidden', v !== id));
    const logged = Boolean(state.codiceClasse && state.codiceStudente);
    $('top-user-pill').classList.toggle('hidden', !logged);
    $('btn-logout').classList.toggle('hidden', !logged);
    if (logged) $('top-user-pill').textContent = `👤 ${state.codiceStudente} · ${state.codiceClasse}`;
  }

  function openModal(html) {
    $('modal-content').innerHTML = html;
    $('modal-backdrop').classList.remove('hidden');
  }
  function closeModal() {
    $('modal-backdrop').classList.add('hidden');
    $('modal-content').innerHTML = '';
  }

  // ---- HEALTH CHECK ----
  async function checkHealth() {
    try {
      const r = await fetch(API_URL);
      const d = await r.json();
      const b = $('db-status-banner');
      if (!d.configured) {
        b.innerHTML = '⚠️ <strong>Supabase non configurato su Vercel:</strong> imposta <code>SUPABASE_URL</code> e <code>SUPABASE_KEY</code> (le stesse di ContaScuola). Puoi comunque testare subito i 3 Casi d\'Esame in locale!';
        b.classList.remove('hidden');
      } else if (!d.bilancio_tables_ready) {
        b.innerHTML = 'ℹ️ <strong>Connesso a ContaScuola!</strong> Per salvare Nota Integrativa e Co.An. anche sul cloud (oltre che in locale), esegui <code>supabase/schema_bilancioscuola.sql</code> nel tuo Supabase SQL Editor.';
        b.classList.remove('hidden');
      } else {
        b.classList.add('hidden');
      }
    } catch (_) {}
  }

  // ---- CARICAMENTO WORKSPACE DA CONTASCUOLA ----
  async function loadWorkspace() {
    try {
      const data = await api('load_student_workspace');
      state.csAziende = data.aziende || [];
      state.csOperazioni = data.operazioni || [];
      state.csConti = data.conti || [];
      state.savedProgetti = data.progetti || [];
      state.savedAnalitiche = data.analitiche || [];
    } catch (err) {
      toast('Modalità locale/offline: ' + err.message, 'err');
      state.csAziende = [];
      state.csOperazioni = [];
    }

    populateSourceSelector();
    recomputeActiveSource();
    showView('view-app');
  }

  function populateSourceSelector() {
    const sel = $('sel-source');
    const optLive = state.csAziende.map((a) => {
      const nOps = state.csOperazioni.filter((o) => Number(o.azienda_id || state.csAziende[0]?.id || 1) === Number(a.id)).length;
      return `<option value="az_${a.id}">📒 [ContaScuola Live] ${esc(a.ragione_sociale)} (${esc(a.forma_giuridica)}) — ${nOps} scritture</option>`;
    }).join('');
    const optCases = E.CASI_ESAME.map((c) =>
      `<option value="${esc(c.id)}">🎓 [Caso Esame] ${esc(c.ragione_sociale)} — ${esc(c.settore)}</option>`
    ).join('');

    sel.innerHTML =
      (optLive ? `<optgroup label="Aziende Live da ContaScuola (${esc(state.codiceStudente)})">${optLive}</optgroup>` : '') +
      `<optgroup label="Casi d'Esame & Simulazioni Pronte (Seconda Prova ITE)">${optCases}</optgroup>`;

    // Seleziona prima azienda ContaScuola se ha operazioni, altrimenti primo Caso d'Esame
    if (state.csAziende.length && state.csOperazioni.length) {
      const preferred = `az_${state.csAziende[0].id}`;
      if (!state.selectedSourceKey || !Array.from(sel.options).some((o) => o.value === state.selectedSourceKey)) {
        state.selectedSourceKey = preferred;
      }
    } else if (!Array.from(sel.options).some((o) => o.value === state.selectedSourceKey)) {
      state.selectedSourceKey = E.CASI_ESAME[0].id;
    }
    sel.value = state.selectedSourceKey;
  }

  function recomputeActiveSource() {
    const key = $('sel-source').value || state.selectedSourceKey;
    state.selectedSourceKey = key;
    state.selectedAnno = $('sel-anno').value || '2026';
    state.formato = $('sel-formato').value || 'ordinario';

    const annoN = state.selectedAnno === 'TUTTI' ? '2026' : state.selectedAnno;
    const annoN1 = String(Number(annoN) - 1);

    if (key.startsWith('az_')) {
      const azId = Number(key.replace('az_', ''));
      const az = state.csAziende.find((a) => Number(a.id) === azId) || { id: azId, ragione_sociale: 'Azienda ContaScuola', forma_giuridica: 'S.r.l.' };
      const firstId = Number(state.csAziende[0]?.id || azId);
      const azOps = state.csOperazioni.filter((o) => Number(o.azienda_id || firstId) === azId);

      state.currentMeta = { ragione_sociale: az.ragione_sociale, forma_giuridica: az.forma_giuridica, isCase: false };
      state.currentBilN = E.buildBilancioFromOperazioni(azOps, state.csConti, state.selectedAnno);
      state.currentBilN1 = state.selectedAnno === 'TUTTI'
        ? E.buildBilancioFromOperazioni([], state.csConti, annoN1)
        : E.buildBilancioFromOperazioni(azOps, state.csConti, annoN1);

      $('source-meta-bar').innerHTML = `🔗 <strong>Dati live da ContaScuola:</strong> ${esc(az.ragione_sociale)} (${esc(az.forma_giuridica)}) · ${state.currentBilN.opsCount} operazioni contabilizzate nell'esercizio ${esc(state.selectedAnno)}.`;
    } else {
      const cs = E.CASI_ESAME.find((c) => c.id === key) || E.CASI_ESAME[0];
      state.currentMeta = { ragione_sociale: cs.ragione_sociale, forma_giuridica: cs.forma_giuridica, isCase: true, caseObj: cs };
      state.currentBilN = cs.bilancioN;
      state.currentBilN1 = cs.bilancioN1;

      $('source-meta-bar').innerHTML = `🎓 <strong>Caso d'Esame Precaricato:</strong> ${esc(cs.ragione_sociale)} (${esc(cs.settore)}) · Bilancio completo con confronto Anno N e Anno N-1 pronto per Analisi per Indici e Nota Integrativa.`;
    }

    // Ripristina parametri, Nota Integrativa, Relazione e Co.An. salvati (cloud o localStorage)
    restoreSavedProgetto();
    renderAllPanels();
  }

  function restoreSavedProgetto() {
    const key = state.selectedSourceKey;
    const anno = state.selectedAnno;
    let saved = state.savedProgetti.find((p) => p.azienda_key === key && String(p.anno) === String(anno));
    if (!saved) {
      try {
        const local = localStorage.getItem(`bil_proj_${state.codiceClasse}_${state.codiceStudente}_${key}_${anno}`);
        if (local) saved = JSON.parse(local);
      } catch (_) {}
    }

    const defP = state.currentMeta.isCase
      ? state.currentMeta.caseObj.defaultParams
      : { credOltre12: 0, debOltre12: state.currentBilN.sp.pasDFin, tfrBreve: 0, dividendiBreve: 0, dipendenti: 5 };
    const p = { ...defP, ...(saved?.parametri || {}) };

    $('par-cred12').value = p.credOltre12 ?? 0;
    $('par-deb12').value = p.debOltre12 ?? 0;
    $('par-tfr-breve').value = p.tfrBreve ?? 0;
    $('par-dividendi').value = p.dividendiBreve ?? 0;
    $('par-dipendenti').value = p.dipendenti ?? 10;

    const ni = saved?.nota_integrativa || {};
    $('ni-criteri').value = ni.criteri || '';
    $('ni-immob').value = ni.immob || '';
    $('ni-crediti-debiti').value = ni.creditiDebiti || '';
    $('ni-pn').value = ni.pn || '';
    $('ni-personale').value = ni.personale || '';
    $('ni-destinazione').value = ni.destinazione || '';
    $('rel-indici-text').value = saved?.relazione_indici || '';

    // Rendiconto OIC 10 (ripristina righe salvate o calcola automaticamente da N vs N-1)
    const autoRend = E.computeRendicontoOIC10(state.currentBilN, state.currentBilN1);
    state.rendRows = Array.isArray(saved?.parametri?.rendiconto) && saved.parametri.rendiconto.length
      ? saved.parametri.rendiconto.map((x) => ({ ...x }))
      : autoRend.rows.map((x) => ({ ...x }));

    // ESG / CSRD (ripristina o inizializza per settore)
    const nomeLow = (state.currentMeta.ragione_sociale + ' ' + (state.currentMeta.caseObj?.settore || '')).toLowerCase();
    const guessSec = /hotel|resort|turis|alberg|b&b/.test(nomeLow) ? 'turismo'
      : (/agritur|agricol|tenuta|azienda agr/.test(nomeLow) ? 'agricoltura'
        : (/meccan|industr|manifatt|produz/.test(nomeLow) ? 'industria' : 'generale'));
    if (saved?.parametri?.esg && Array.isArray(saved.parametri.esg.items) && saved.parametri.esg.items.length) {
      state.esgSettore = saved.parametri.esg.settore || guessSec;
      state.esgItems = saved.parametri.esg.items.map((x) => ({ ...x }));
    } else {
      state.esgSettore = guessSec;
      state.esgItems = A.buildEsgTemplate(guessSec, state.currentMeta.isCase ? state.selectedSourceKey : null);
    }
    $('sel-esg-settore').value = state.esgSettore;
    $('esg-ai-box').classList.add('hidden');

    // Co.An.
    let savedCo = state.savedAnalitiche.find((a) => a.azienda_key === key);
    if (!savedCo) {
      try {
        const local = localStorage.getItem(`bil_coan_${state.codiceClasse}_${state.codiceStudente}_${key}`);
        if (local) savedCo = JSON.parse(local);
      } catch (_) {}
    }
    if (savedCo?.dati_coan?.coanLines?.length) {
      state.coanLines = savedCo.dati_coan.coanLines;
    }
  }

  function readParams() {
    return {
      credOltre12: Number($('par-cred12').value) || 0,
      debOltre12: Number($('par-deb12').value) || 0,
      tfrBreve: Number($('par-tfr-breve').value) || 0,
      dividendiBreve: Number($('par-dividendi').value) || 0,
      dipendenti: Math.max(1, parseInt($('par-dipendenti').value, 10) || 1)
    };
  }

  function renderAllPanels() {
    state.currentRiclass = E.computeRiclassificazioneEIndici(state.currentBilN, readParams());
    renderBilancioCivilistico();
    renderNotaIntegrativaTabelle();
    renderRiclassificazioneEIndici();
    renderCoanAll();
    renderRendicontoOIC10();
    renderEsgPanel();
    renderPrincipiPanel();
  }

  // ---- TAB 1: BILANCIO CIVILISTICO (ARTT. 2424 - 2425 c.c.) ----
  function renderBilancioCivilistico() {
    const bN = state.currentBilN;
    const b1 = state.currentBilN1;
    const sp = bN.sp;
    const sp1 = b1.sp;
    const ce = bN.ce;
    const ce1 = b1.ce;
    const abbr = state.formato === 'abbreviato';
    const annoLbl = state.selectedAnno === 'TUTTI' ? 'Cumulato' : state.selectedAnno;
    const annoPrev = state.selectedAnno === 'TUTTI' ? '—' : String(Number(state.selectedAnno) - 1);

    $('th-sp-a-n').textContent = `Es. ${annoLbl}`;
    $('th-sp-a-n1').textContent = `Es. ${annoPrev}`;
    $('th-sp-p-n').textContent = `Es. ${annoLbl}`;
    $('th-sp-p-n1').textContent = `Es. ${annoPrev}`;
    $('th-ce-n').textContent = `Es. ${annoLbl}`;
    $('th-ce-n1').textContent = `Es. ${annoPrev}`;

    const quadra = Math.abs(sp.quadraturaDiff) < 0.05;
    $('bil-quad-badge').className = quadra ? 'badge badge-ok' : 'badge badge-danger';
    $('bil-quad-badge').textContent = quadra
      ? `⚖️ Bilancio in Quadratura (${eur(sp.totAttivo)})`
      : `⚠️ Sbilancio: ${eur(sp.quadraturaDiff)}`;

    $('bil-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Totale Attivo (Art. 2424)</div><div class="kpi-value">${eur(sp.totAttivo)}</div><div class="kpi-sub">Immob. ${eur(sp.attB)} · Circ. ${eur(sp.attC)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Patrimonio Netto (A)</div><div class="kpi-value">${eur(sp.pasA)}</div><div class="kpi-sub">Cap. ${eur(sp.pasACap)} · Ris. ${eur(sp.pasARis)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Valore Produzione (A)</div><div class="kpi-value">${eur(ce.totA)}</div><div class="kpi-sub">Diff. A − B: ${eur(ce.diffAB)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Utile / Perdita (21)</div><div class="kpi-value" style="color:${ce.utile >= 0 ? 'var(--ok)' : 'var(--danger)'};">${eur(ce.utile)}</div><div class="kpi-sub">RAI ${eur(ce.rai)} − Imposte ${eur(ce.imp20)}</div></div>
    `;

    // Stato Patrimoniale Attivo
    const row = (lbl, vN, v1, cls = '') =>
      `<tr class="${cls}"><td>${lbl}</td><td class="num">${eur(vN)}</td><td class="num">${eur(v1)}</td></tr>`;

    $('sp-attivo-body').innerHTML = [
      row('A) Crediti verso soci per versamenti ancora dovuti', sp.attA, sp1.attA, 'row-macro'),
      row('B) IMMOBILIZZAZIONI (al netto dei fondi amm.to)', sp.attB, sp1.attB, 'row-macro'),
      !abbr ? row('&nbsp;&nbsp;I — Immobilizzazioni immateriali', sp.attBI, sp1.attBI) : '',
      !abbr ? row('&nbsp;&nbsp;II — Immobilizzazioni materiali', sp.attBII, sp1.attBII) : '',
      !abbr ? row('&nbsp;&nbsp;III — Immobilizzazioni finanziarie', sp.attBIII, sp1.attBIII) : '',
      row('C) ATTIVO CIRCOLANTE', sp.attC, sp1.attC, 'row-macro'),
      row('&nbsp;&nbsp;I — Rimanenze', sp.attCI, sp1.attCI),
      row('&nbsp;&nbsp;II — Crediti (al netto fondo svalutazione)', sp.attCII, sp1.attCII),
      !abbr ? row('&nbsp;&nbsp;III — Attività finanziarie non immobilizzate', sp.attCIII, sp1.attCIII) : '',
      row('&nbsp;&nbsp;IV — Disponibilità liquide', sp.attCIV, sp1.attCIV),
      row('D) Ratei e risconti attivi', sp.attD, sp1.attD, 'row-macro'),
      row('TOTALE ATTIVO', sp.totAttivo, sp1.totAttivo, 'row-total')
    ].join('');

    // Stato Patrimoniale Passivo
    $('sp-passivo-body').innerHTML = [
      row('A) PATRIMONIO NETTO', sp.pasA, sp1.pasA, 'row-macro'),
      row('&nbsp;&nbsp;I — Capitale / Patrimonio Netto', sp.pasACap, sp1.pasACap),
      row('&nbsp;&nbsp;II–VII — Riserve (legale, statutaria, altre)', sp.pasARis, sp1.pasARis),
      row('&nbsp;&nbsp;VIII — Utili (perdite) portati a nuovo', sp.pasAAnuovo, sp1.pasAAnuovo),
      row('&nbsp;&nbsp;IX — Utile (perdita) dell\'esercizio', sp.pasAUtile, sp1.pasAUtile, 'row-sub'),
      row('B) Fondi per rischi e oneri', sp.pasB, sp1.pasB, 'row-macro'),
      row('C) Trattamento di fine rapporto (TFR)', sp.pasC, sp1.pasC, 'row-macro'),
      row('D) DEBITI (entro e oltre esercizio successivo)', sp.pasD, sp1.pasD, 'row-macro'),
      !abbr ? row('&nbsp;&nbsp;1–4) Debiti finanziari (mutui, obblig., soci)', sp.pasDFin, sp1.pasDFin) : '',
      !abbr ? row('&nbsp;&nbsp;6–7) Debiti verso fornitori e acconti', sp.pasDForn, sp1.pasDForn) : '',
      !abbr ? row('&nbsp;&nbsp;12) Debiti tributari', sp.pasDTrib, sp1.pasDTrib) : '',
      !abbr ? row('&nbsp;&nbsp;13) Debiti v/istituti di previdenza', sp.pasDPrev, sp1.pasDPrev) : '',
      !abbr ? row('&nbsp;&nbsp;14) Altri debiti', sp.pasDAlt, sp1.pasDAlt) : '',
      row('E) Ratei e risconti passivi', sp.pasE, sp1.pasE, 'row-macro'),
      row('TOTALE PASSIVO E PATRIMONIO NETTO', sp.totPassivo, sp1.totPassivo, 'row-total')
    ].join('');

    // Conto Economico Art. 2425
    const ceRow = (lbl, vN, v1, cls = '') => {
      const varPct = Math.abs(v1) > 0.01 ? (((vN - v1) / Math.abs(v1)) * 100).toFixed(1) + '%' : '—';
      return `<tr class="${cls}"><td>${lbl}</td><td class="num">${eur(vN)}</td><td class="num">${eur(v1)}</td><td class="num">${varPct}</td></tr>`;
    };

    $('ce-body').innerHTML = [
      ceRow('A) VALORE DELLA PRODUZIONE', ce.totA, ce1.totA, 'row-macro'),
      ceRow('&nbsp;&nbsp;1) Ricavi delle vendite e delle prestazioni', ce.A1, ce1.A1),
      ceRow('&nbsp;&nbsp;2) Variazioni rimanenze prodotti in corso / finiti', ce.A2, ce1.A2),
      ceRow('&nbsp;&nbsp;5) Altri ricavi e proventi', ce.A5, ce1.A5),
      ceRow('B) COSTI DELLA PRODUZIONE', ce.totB, ce1.totB, 'row-macro'),
      ceRow('&nbsp;&nbsp;6) Per materie prime, sussidiarie, di consumo e merci', ce.B6, ce1.B6),
      ceRow('&nbsp;&nbsp;7) Per servizi', ce.B7, ce1.B7),
      ceRow('&nbsp;&nbsp;8) Per godimento di beni di terzi', ce.B8, ce1.B8),
      ceRow('&nbsp;&nbsp;9) Per il personale (salari, oneri sociali, TFR)', ce.B9, ce1.B9, 'row-sub'),
      !abbr ? ceRow('&nbsp;&nbsp;&nbsp;&nbsp;a) Salari e stipendi', ce.B9a, ce1.B9a) : '',
      !abbr ? ceRow('&nbsp;&nbsp;&nbsp;&nbsp;b) Oneri sociali', ce.B9b, ce1.B9b) : '',
      !abbr ? ceRow('&nbsp;&nbsp;&nbsp;&nbsp;c) Trattamento di fine rapporto (TFR)', ce.B9c, ce1.B9c) : '',
      ceRow('&nbsp;&nbsp;10) Ammortamenti e svalutazioni', ce.B10, ce1.B10, 'row-sub'),
      ceRow('&nbsp;&nbsp;11) Variazioni rimanenze di merci e materie prime (EI − RF)', ce.B11, ce1.B11),
      ceRow('&nbsp;&nbsp;12) Accantonamenti per rischi', ce.B12, ce1.B12),
      ceRow('&nbsp;&nbsp;14) Oneri diversi di gestione', ce.B14, ce1.B14),
      ceRow('DIFFERENZA TRA VALORE E COSTI DELLA PRODUZIONE (A − B)', ce.diffAB, ce1.diffAB, 'row-sub'),
      ceRow('C) PROVENTI E ONERI FINANZIARI (16 − 17)', ce.totC, ce1.totC, 'row-macro'),
      ceRow('&nbsp;&nbsp;16) Altri proventi finanziari', ce.C16, ce1.C16),
      ceRow('&nbsp;&nbsp;17) Interessi e altri oneri finanziari', ce.C17, ce1.C17),
      ceRow('RISULTATO PRIMA DELLE IMPOSTE (A − B ± C ± D)', ce.rai, ce1.rai, 'row-sub'),
      ceRow('20) Imposte sul reddito dell\'esercizio (IRES / IRAP)', ce.imp20, ce1.imp20),
      ceRow('21) UTILE (PERDITA) DELL\'ESERCIZIO', ce.utile, ce1.utile, 'row-total')
    ].join('');

    // Tabella Raccordo
    const racc = bN.raccordo || [];
    $('raccordo-count').textContent = `${racc.length} conti Co.Ge.`;
    $('raccordo-body').innerHTML = racc.length
      ? racc.map((x) => `
          <tr>
            <td><strong>${esc(x.conto)}</strong></td>
            <td class="num">${eur(x.dare)}</td>
            <td class="num">${eur(x.avere)}</td>
            <td class="num"><strong>${eur(x.saldo)} (${x.segno})</strong></td>
            <td><span class="badge badge-info">${esc(x.voce)}</span></td>
          </tr>`).join('')
      : '<tr><td colspan="5" style="color:var(--muted);text-align:center;padding:14px;">Caso d\'Esame precaricato (saldi già aggregati nelle voci civilistiche). Seleziona una tua azienda da ContaScuola per vedere il raccordo conto per conto!</td></tr>';
  }

  // ---- TAB 2: NOTA INTEGRATIVA ----
  function renderNotaIntegrativaTabelle() {
    const sp = state.currentBilN.sp;
    const ce = state.currentBilN.ce;
    const p = readParams();
    $('nota-tabelle-auto').innerHTML = `
      <div class="split-2">
        <div>
          <h4 style="margin:0 0 6px;font-size:0.88rem;color:var(--brand);">Prospetto Immobilizzazioni & Fondi Amm.to</h4>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Classe</th><th class="num">Costo Storico</th><th class="num">Fondo Amm.to</th><th class="num">Valore Netto</th></tr></thead>
              <tbody>
                <tr><td>B.I) Immateriali</td><td class="num">${eur(sp.attBI_lordo)}</td><td class="num">${eur(sp.attBI_fdo)}</td><td class="num"><strong>${eur(sp.attBI)}</strong></td></tr>
                <tr><td>B.II) Materiali</td><td class="num">${eur(sp.attBII_lordo)}</td><td class="num">${eur(sp.attBII_fdo)}</td><td class="num"><strong>${eur(sp.attBII)}</strong></td></tr>
                <tr class="row-sub"><td>Totale B.I + B.II</td><td class="num">${eur(sp.attBI_lordo + sp.attBII_lordo)}</td><td class="num">${eur(sp.attBI_fdo + sp.attBII_fdo)}</td><td class="num"><strong>${eur(sp.attBI + sp.attBII)}</strong></td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <h4 style="margin:0 0 6px;font-size:0.88rem;color:var(--brand);">Sintesi Patrimonio Netto, TFR & Scadenze</h4>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Elemento Art. 2427 c.c.</th><th class="num">Importo / Valore</th></tr></thead>
              <tbody>
                <tr><td>Capitale / Riserve / Utile es.</td><td class="num"><strong>${eur(sp.pasA)}</strong></td></tr>
                <tr><td>Fondo TFR (quota annua ${eur(ce.B9c)})</td><td class="num"><strong>${eur(sp.pasC)}</strong></td></tr>
                <tr><td>Debiti oltre 12 mesi / Totale Debiti</td><td class="num"><strong>${eur(p.debOltre12)}</strong> / ${eur(sp.pasD)}</td></tr>
                <tr><td>Numero medio dipendenti</td><td class="num"><strong>${p.dipendenti}</strong></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function autofillNotaIntegrativa() {
    const sp = state.currentBilN.sp;
    const ce = state.currentBilN.ce;
    const p = readParams();
    const risLeg5 = ce.utile > 0 ? E.r2(ce.utile * 0.05) : 0;
    const resUtile = ce.utile > 0 ? E.r2(ce.utile - risLeg5) : 0;

    $('ni-criteri').value = `Il bilancio dell'esercizio ${state.selectedAnno} di ${state.currentMeta.ragione_sociale} (${state.currentMeta.forma_giuridica}) è redatto secondo i principi di chiarezza, veridicità e correttezza (Art. 2423 c.c.) e prudenza/competenza economica (Art. 2423-bis c.c.). Le immobilizzazioni sono iscritte al costo storico al netto dei fondi ammortamento; le rimanenze al minore tra costo e valore di realizzo; i crediti al presunto valore di realizzo (Art. 2426 c.c.).`;
    $('ni-immob').value = `Le immobilizzazioni immateriali nette ammontano a ${eur(sp.attBI)} (costo storico ${eur(sp.attBI_lordo)}, fondo ${eur(sp.attBI_fdo)}); le immobilizzazioni materiali nette ammontano a ${eur(sp.attBII)} (costo storico ${eur(sp.attBII_lordo)}, fondo ${eur(sp.attBII_fdo)}). Gli ammortamenti dell'esercizio ammontano complessivamente a ${eur(ce.B10a + ce.B10b)}.`;
    $('ni-crediti-debiti').value = `I crediti iscritti nell'Attivo Circolante (${eur(sp.attCII)}) sono esposti al netto del Fondo svalutazione crediti (${eur(sp.attCII_fdo)}), di cui ${eur(p.credOltre12)} esigibili oltre 12 mesi. I debiti totali (${eur(sp.pasD)}) comprendono ${eur(p.debOltre12)} con scadenza oltre l'esercizio successivo. Ratei e risconti attivi: ${eur(sp.attD)}; passivi: ${eur(sp.pasE)}.`;
    $('ni-pn').value = `Il Patrimonio Netto complessivo è pari a ${eur(sp.pasA)}, composto da Capitale (${eur(sp.pasACap)}), Riserve (${eur(sp.pasARis)}), Utili/Perdite a nuovo (${eur(sp.pasAAnuovo)}) e Risultato d'esercizio (${eur(sp.pasAUtile)}).`;
    $('ni-personale').value = `L'organico medio nell'esercizio è stato di ${p.dipendenti} dipendenti. Il costo complessivo del personale (B.9) è pari a ${eur(ce.B9)}, di cui ${eur(ce.B9c)} per quota TFR annua (Art. 2120 c.c.). Il Fondo TFR residuo al 31/12 ammonta a ${eur(sp.pasC)}.`;
    $('ni-destinazione').value = ce.utile >= 0
      ? `A fronte di un utile d'esercizio di ${eur(ce.utile)}, si propone all'Assemblea l'accantonamento obbligatorio del 5% a Riserva legale ex Art. 2430 c.c. (${eur(risLeg5)}) e la destinazione del residuo (${eur(resUtile)}) tra riserve disponibili / distribuzione ai soci (${eur(p.dividendiBreve)}).`
      : `A fronte di una perdita d'esercizio di ${eur(Math.abs(ce.utile))}, si propone all'Assemblea la copertura mediante utilizzo di riserve disponibili o il rinvio a nuovo nel rispetto dell'Art. 2446 c.c.`;

    toast('Bozza Nota Integrativa (Art. 2427 c.c.) compilata dai dati di bilancio!', 'ok');
  }

  // ---- TAB 3: RICLASSIFICAZIONE & INDICI ----
  function renderRiclassificazioneEIndici() {
    const r = state.currentRiclass;
    const sf = r.spFin;
    const ti = sf.Ti || 1;

    $('sp-riclass-table').innerHTML = `
      <div class="split-2">
        <div class="table-wrap">
          <table>
            <thead><tr><th>IMPIEGHI (Attivo Finanziario)</th><th class="num">Importo</th><th class="num">%</th></tr></thead>
            <tbody>
              <tr class="row-macro"><td>Attivo Immobilizzato (Im)</td><td class="num">${eur(sf.Im)}</td><td class="num">${pct((sf.Im / ti) * 100)}</td></tr>
              <tr class="row-macro"><td>Attivo Corrente (Ac)</td><td class="num">${eur(sf.Ac)}</td><td class="num">${pct((sf.Ac / ti) * 100)}</td></tr>
              <tr><td>&nbsp;&nbsp;Rimanenze (Rm)</td><td class="num">${eur(sf.Rm)}</td><td class="num">${pct((sf.Rm / ti) * 100)}</td></tr>
              <tr><td>&nbsp;&nbsp;Liquidità Differite (Ld)</td><td class="num">${eur(sf.Ld)}</td><td class="num">${pct((sf.Ld / ti) * 100)}</td></tr>
              <tr><td>&nbsp;&nbsp;Liquidità Immediate (Li)</td><td class="num">${eur(sf.Li)}</td><td class="num">${pct((sf.Li / ti) * 100)}</td></tr>
              <tr class="row-total"><td>TOTALE IMPIEGHI (Ti)</td><td class="num">${eur(sf.Ti)}</td><td class="num">100,00%</td></tr>
            </tbody>
          </table>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>FONTI (Passivo Finanziario)</th><th class="num">Importo</th><th class="num">%</th></tr></thead>
            <tbody>
              <tr class="row-macro"><td>Patrimonio Netto / Capitale Proprio (Cp)</td><td class="num">${eur(sf.Cp)}</td><td class="num">${pct((sf.Cp / ti) * 100)}</td></tr>
              <tr class="row-macro"><td>Passività Consolidate (Pc — medio/lungo)</td><td class="num">${eur(sf.Pc)}</td><td class="num">${pct((sf.Pc / ti) * 100)}</td></tr>
              <tr class="row-macro"><td>Passività Correnti (Pb — breve termine)</td><td class="num">${eur(sf.Pb)}</td><td class="num">${pct((sf.Pb / ti) * 100)}</td></tr>
              <tr><td>&nbsp;&nbsp;Capitale di Debito Totale (Pc + Pb)</td><td class="num">${eur(sf.Cd)}</td><td class="num">${pct((sf.Cd / ti) * 100)}</td></tr>
              <tr class="row-total"><td>TOTALE FONTI (Tf)</td><td class="num">${eur(sf.Cp + sf.Pc + sf.Pb)}</td><td class="num">100,00%</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    const pIm = (sf.Im / ti) * 100, pAc = (sf.Ac / ti) * 100;
    const pCp = (sf.Cp / ti) * 100, pPc = (sf.Pc / ti) * 100, pPb = (sf.Pb / ti) * 100;
    $('sp-riclass-bars').innerHTML = `
      <div>
        <div style="font-size:0.78rem;font-weight:700;margin-bottom:4px;">Composizione Impieghi (Rigidità ${pIm.toFixed(1)}% vs Elasticità ${pAc.toFixed(1)}%)</div>
        <div class="stacked-bar">
          <div class="stacked-seg" style="width:${pIm}%;background:#1e3a8a;">Im ${pIm.toFixed(0)}%</div>
          <div class="stacked-seg" style="width:${pAc}%;background:#0ea5e9;">Ac ${pAc.toFixed(0)}%</div>
        </div>
      </div>
      <div>
        <div style="font-size:0.78rem;font-weight:700;margin-bottom:4px;">Composizione Fonti (Cp ${pCp.toFixed(1)}% · Pc ${pPc.toFixed(1)}% · Pb ${pPb.toFixed(1)}%)</div>
        <div class="stacked-bar">
          <div class="stacked-seg" style="width:${pCp}%;background:#15803d;">Cp ${pCp.toFixed(0)}%</div>
          <div class="stacked-seg" style="width:${pPc}%;background:#0f766e;">Pc ${pPc.toFixed(0)}%</div>
          <div class="stacked-seg" style="width:${pPb}%;background:#d97706;">Pb ${pPb.toFixed(0)}%</div>
        </div>
      </div>
    `;

    // CE Riclassificato
    $('btn-ce-va').className = state.ceRiclassMode === 'va' ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';
    $('btn-ce-cv').className = state.ceRiclassMode === 'cv' ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';
    const va = r.ceVa;
    const cv = r.ceCv;
    const vpBase = va.Vp || 1;
    if (state.ceRiclassMode === 'va') {
      $('ce-riclass-table').innerHTML = `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Conto Economico a Valore Aggiunto</th><th class="num">Importo</th><th class="num">% su Vp</th></tr></thead>
            <tbody>
              <tr class="row-macro"><td>Valore della Produzione (Vp)</td><td class="num">${eur(va.Vp)}</td><td class="num">100,00%</td></tr>
              <tr><td>− Consumi di materie, merci e servizi esterni</td><td class="num">− ${eur(va.consumiEsterni)}</td><td class="num">${pct((va.consumiEsterni / vpBase) * 100)}</td></tr>
              <tr class="row-sub"><td>= VALORE AGGIUNTO CARATTERISTICO (Va)</td><td class="num">${eur(va.Va)}</td><td class="num">${pct((va.Va / vpBase) * 100)}</td></tr>
              <tr><td>− Costo del Personale (B.9)</td><td class="num">− ${eur(state.currentBilN.ce.B9)}</td><td class="num">${pct((state.currentBilN.ce.B9 / vpBase) * 100)}</td></tr>
              <tr class="row-sub"><td>= MARGINE OPERATIVO LORDO (MOL / EBITDA)</td><td class="num">${eur(va.MOL)}</td><td class="num">${pct((va.MOL / vpBase) * 100)}</td></tr>
              <tr><td>− Ammortamenti, svalutazioni e accantonamenti</td><td class="num">− ${eur(state.currentBilN.ce.B10 + state.currentBilN.ce.B12)}</td><td class="num">${pct(((state.currentBilN.ce.B10 + state.currentBilN.ce.B12) / vpBase) * 100)}</td></tr>
              <tr class="row-macro"><td>= REDDITO OPERATIVO (Ro / EBIT)</td><td class="num">${eur(va.Ro)}</td><td class="num">${pct((va.Ro / vpBase) * 100)}</td></tr>
              <tr><td>± Risultato della Gestione Finanziaria (C)</td><td class="num">${eur(va.gestFin)}</td><td class="num">${pct((va.gestFin / vpBase) * 100)}</td></tr>
              <tr class="row-sub"><td>= RISULTATO PRIMA DELLE IMPOSTE (RAI)</td><td class="num">${eur(va.rai)}</td><td class="num">${pct((va.rai / vpBase) * 100)}</td></tr>
              <tr><td>− Imposte dell'esercizio (IRES / IRAP)</td><td class="num">− ${eur(va.imposte)}</td><td class="num">${pct((va.imposte / vpBase) * 100)}</td></tr>
              <tr class="row-total"><td>= UTILE (PERDITA) NETTO D'ESERCIZIO (Rn)</td><td class="num">${eur(va.Rn)}</td><td class="num">${pct((va.Rn / vpBase) * 100)}</td></tr>
            </tbody>
          </table>
        </div>`;
    } else {
      const rvBase = cv.RicaviVendita || 1;
      $('ce-riclass-table').innerHTML = `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Conto Economico a Ricavi e Costo del Venduto</th><th class="num">Importo</th><th class="num">% su Ricavi</th></tr></thead>
            <tbody>
              <tr class="row-macro"><td>Ricavi Netti di Vendita (Rv)</td><td class="num">${eur(cv.RicaviVendita)}</td><td class="num">100,00%</td></tr>
              <tr><td>− Costo del Venduto (stima industriale/merci)</td><td class="num">− ${eur(cv.CostoVenduto)}</td><td class="num">${pct((cv.CostoVenduto / rvBase) * 100)}</td></tr>
              <tr class="row-sub"><td>= MARGINE LORDO INDUSTRIALE</td><td class="num">${eur(cv.MargineLordoInd)}</td><td class="num">${pct((cv.MargineLordoInd / rvBase) * 100)}</td></tr>
              <tr><td>− Costi commerciali, amministrativi e generali</td><td class="num">− ${eur(cv.CostiCommAmm)}</td><td class="num">${pct((cv.CostiCommAmm / rvBase) * 100)}</td></tr>
              <tr><td>+ Altri ricavi e variazioni prodotti</td><td class="num">+ ${eur(cv.altriRicavi)}</td><td class="num">${pct((cv.altriRicavi / rvBase) * 100)}</td></tr>
              <tr class="row-total"><td>= REDDITO OPERATIVO (Ro / EBIT)</td><td class="num">${eur(cv.Ro)}</td><td class="num">${pct((cv.Ro / rvBase) * 100)}</td></tr>
            </tbody>
          </table>
        </div>`;
    }

    // Indici Cards
    const ind = r.indici;
    const mg = r.margini;
    const card = (title, formula, valStr, status, note) => {
      const bCls = status === 'ok' ? 'badge-ok' : (status === 'warn' ? 'badge-warn' : 'badge-danger');
      const bTxt = status === 'ok' ? '🟢 Ottimale' : (status === 'warn' ? '🟡 Da monitorare' : '🔴 Critico');
      return `
        <div class="ratio-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:0.86rem;">${title}</strong>
            <span class="badge ${bCls}">${bTxt}</span>
          </div>
          <div style="font-size:1.32rem;font-weight:800;color:var(--brand);">${valStr}</div>
          <div class="mono" style="font-size:0.72rem;color:var(--muted);">${formula}</div>
          <div style="font-size:0.76rem;color:#334155;">${note}</div>
        </div>`;
    };

    const levaPos = ind.roi > ind.rod;
    $('indici-redd-grid').innerHTML = [
      card('ROE (Return on Equity)', 'Rn / Cp × 100', pct(ind.roe), ind.roe >= 8 ? 'ok' : (ind.roe > 0 ? 'warn' : 'danger'), 'Redditività netta del capitale proprio investito dai soci.'),
      card('ROI (Return on Investment)', 'Ro / Ti × 100', pct(ind.roi), ind.roi >= 7 ? 'ok' : (ind.roi > 3 ? 'warn' : 'danger'), 'Redditività operativa del capitale investito nella gestione.'),
      card('ROS (Return on Sales)', 'Ro / Rv × 100', pct(ind.ros), ind.ros >= 6 ? 'ok' : (ind.ros > 2 ? 'warn' : 'danger'), 'Margine operativo medio generato su ogni € 100 di vendite.'),
      card('ROD (Costo del Debito)', 'Of / Cd × 100', pct(ind.rod), ind.rod <= 4.5 ? 'ok' : (ind.rod <= 7 ? 'warn' : 'danger'), levaPos ? '✅ Leva finanziaria POSITIVA (ROI > ROD)!' : '⚠️ Leva finanziaria NEGATIVA (ROI ≤ ROD).'),
      card('Rotazione Impieghi', 'Rv / Ti', ind.rotazioneImpieghi.toFixed(2) + '×', ind.rotazioneImpieghi >= 1 ? 'ok' : 'warn', 'Quante volte il capitale investito si rinnova tramite le vendite.')
    ].join('');

    $('indici-fin-grid').innerHTML = [
      card('PCN & Current Ratio', 'Ac − Pb  |  Ac / Pb', `${eur(mg.pcn)} (${ind.currentRatio.toFixed(2)})`, ind.currentRatio >= 1.5 ? 'ok' : (ind.currentRatio >= 1 ? 'warn' : 'danger'), 'Capacità di far fronte ai debiti a breve con l\'attivo corrente.'),
      card('Margine Tesoreria & Quick Ratio', '(Li+Ld) − Pb  |  (Li+Ld)/Pb', `${eur(mg.margineTesoreria)} (${ind.quickRatio.toFixed(2)})`, ind.quickRatio >= 1 ? 'ok' : (ind.quickRatio >= 0.7 ? 'warn' : 'danger'), 'Liquidità immediata/differita senza dipendere dalla vendita di scorte.'),
      card('Liquidità Immediata', 'Li / Pb', `${ind.liquiditaImmediata.toFixed(2)}×`, ind.liquiditaImmediata >= 0.2 ? 'ok' : (ind.liquiditaImmediata >= 0.1 ? 'warn' : 'danger'), 'Copertura immediata dei debiti a breve con cassa e banche.'),
      card('Margine Struttura Primario', 'Cp − Im  |  Cp / Im', `${eur(mg.margineStrutturaPrim)} (${ind.autocoperturaIm.toFixed(2)})`, ind.autocoperturaIm >= 0.7 ? 'ok' : (ind.autocoperturaIm >= 0.4 ? 'warn' : 'danger'), 'Quota di immobilizzazioni finanziata con solo capitale proprio.'),
      card('Margine Struttura Secondario', '(Cp+Pc) − Im  |  (Cp+Pc)/Im', `${eur(mg.margineStrutturaSec)} (${ind.coperturaGlobaleIm.toFixed(2)})`, ind.coperturaGlobaleIm >= 1 ? 'ok' : 'danger', 'Equilibrio fonti permanenti vs impieghi fissi (target ≥ 1,00).'),
      card('Leverage & Indipendenza Fin.', 'Ti / Cp  |  Cp / Ti', `${ind.leverage.toFixed(2)} (${pct(ind.indipendenzaFin)})`, ind.leverage <= 2.5 ? 'ok' : (ind.leverage <= 3.5 ? 'warn' : 'danger'), 'Grado di indebitamento (ottimale ≤ 2,5; attenzione > 3,5).')
    ].join('');

    $('indici-prod-grid').innerHTML = [
      card('Ricavi per Dipendente', 'Rv / N. Dipendenti', eur(ind.ricaviPerDip), 'ok', `Su ${sf.dipendenti} dipendenti medi nell'esercizio.`),
      card('Valore Aggiunto / Dipendente', 'Va / N. Dipendenti', eur(ind.vaPerDip), ind.vaPerDip >= 40000 ? 'ok' : 'warn', 'Ricchezza netta prodotta mediamente da ciascun addetto.'),
      card('Rotazione del Magazzino', 'Costo Venduto / Rimanenze', ind.rotazioneMag > 0 ? `${ind.rotazioneMag.toFixed(2)}×` : '—', ind.rotazioneMag >= 4 ? 'ok' : (ind.rotazioneMag > 0 ? 'warn' : 'ok'), 'Quante volte le scorte si rinnovano nell\'anno.'),
      card('Giorni Medi Incasso Clienti (DSO)', 'Crediti / (Rv×1,22) × 365', `${ind.ggCrediti} gg`, ind.ggCrediti <= 60 ? 'ok' : (ind.ggCrediti <= 90 ? 'warn' : 'danger'), 'Dilazione media concessa ai clienti.'),
      card('Giorni Medi Pagamento Fornitori', 'Deb.Forn / (Acq×1,22) × 365', `${ind.ggDebiti} gg`, ind.ggDebiti >= ind.ggCrediti ? 'ok' : 'warn', 'Dilazione media ottenuta dai fornitori.')
    ].join('');
  }

  // ---- TAB 4: CONTABILITA' ANALITICA (CO.AN.) ----
  function renderCoanAll() {
    renderDirectFullCosting();
    renderBreakEven();
    renderScostamenti();
    renderMakeOrBuy();
  }

  function renderDirectFullCosting() {
    const costiComuni = Number($('coan-costi-comuni').value) || 0;
    const baseKey = $('coan-base-riparto').value || 'ore';

    $('coan-dc-editor').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Linea / Reparto</th><th>Qtà</th><th>Prezzo €</th><th>Costo Var. Unit. €</th><th>Costi Fissi Spec. €</th><th>Ore Dirette</th></tr></thead>
          <tbody>
            ${state.coanLines.map((l, i) => `
              <tr>
                <td><input data-co-i="${i}" data-co-f="nome" value="${esc(l.nome)}" style="width:100%;padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;" /></td>
                <td><input data-co-i="${i}" data-co-f="qta" type="number" value="${l.qta}" style="width:76px;padding:5px;border:1px solid #cbd5e1;border-radius:6px;" /></td>
                <td><input data-co-i="${i}" data-co-f="prezzo" type="number" step="0.5" value="${l.prezzo}" style="width:76px;padding:5px;border:1px solid #cbd5e1;border-radius:6px;" /></td>
                <td><input data-co-i="${i}" data-co-f="cv" type="number" step="0.5" value="${l.cv}" style="width:76px;padding:5px;border:1px solid #cbd5e1;border-radius:6px;" /></td>
                <td><input data-co-i="${i}" data-co-f="cfSpec" type="number" step="100" value="${l.cfSpec}" style="width:90px;padding:5px;border:1px solid #cbd5e1;border-radius:6px;" /></td>
                <td><input data-co-i="${i}" data-co-f="ore" type="number" step="10" value="${l.ore}" style="width:76px;padding:5px;border:1px solid #cbd5e1;border-radius:6px;" /></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

    const calc = state.coanLines.map((l) => {
      const ricavi = l.qta * l.prezzo;
      const cvTot = l.qta * l.cv;
      const mdc1 = ricavi - cvTot;
      const mdc2 = mdc1 - l.cfSpec;
      const baseVal = baseKey === 'ore' ? l.ore : (baseKey === 'ricavi' ? ricavi : cvTot);
      return { ...l, ricavi, cvTot, mdc1, mdc2, mdcUnit: l.prezzo - l.cv, baseVal };
    });
    const totBase = calc.reduce((s, x) => s + x.baseVal, 0) || 1;
    const rows = calc.map((x) => {
      const quotaCom = costiComuni * (x.baseVal / totBase);
      const costoPieno = x.cvTot + x.cfSpec + quotaCom;
      const risFull = x.ricavi - costoPieno;
      return { ...x, quotaCom, costoPieno, costoUnitFull: x.qta > 0 ? costoPieno / x.qta : 0, risFull };
    });

    const totRic = rows.reduce((s, x) => s + x.ricavi, 0);
    const totMdc1 = rows.reduce((s, x) => s + x.mdc1, 0);
    const totMdc2 = rows.reduce((s, x) => s + x.mdc2, 0);
    const totRis = rows.reduce((s, x) => s + x.risFull, 0);

    $('coan-dc-results').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Linea / Reparto</th>
              <th class="num">Ricavi</th>
              <th class="num">MdC I Liv. (Unit.)</th>
              <th class="num">MdC II Liv.</th>
              <th class="num">Quota Costi Comuni</th>
              <th class="num">Costo Pieno Unit.</th>
              <th class="num">Risultato Economico</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((x) => `
              <tr>
                <td><strong>${esc(x.nome)}</strong></td>
                <td class="num">${eur(x.ricavi)}</td>
                <td class="num">${eur(x.mdc1)} <small style="color:var(--muted);">(${eur(x.mdcUnit)})</small></td>
                <td class="num"><strong>${eur(x.mdc2)}</strong></td>
                <td class="num">${eur(x.quotaCom)}</td>
                <td class="num">${eur(x.costoUnitFull)}</td>
                <td class="num"><strong style="color:${x.risFull >= 0 ? 'var(--ok)' : 'var(--danger)'};">${eur(x.risFull)}</strong></td>
              </tr>`).join('')}
            <tr class="row-total">
              <td>TOTALE AZIENDA</td>
              <td class="num">${eur(totRic)}</td>
              <td class="num">${eur(totMdc1)}</td>
              <td class="num">${eur(totMdc2)}</td>
              <td class="num">${eur(costiComuni)}</td>
              <td class="num">—</td>
              <td class="num">${eur(totRis)}</td>
            </tr>
          </tbody>
        </table>
      </div>`;
  }

  function renderBreakEven() {
    const cf = Math.max(0, Number($('bep-cf').value) || 0);
    const p = Math.max(0.01, Number($('bep-p').value) || 1);
    const cv = Math.max(0, Number($('bep-cv').value) || 0);
    const qmax = Math.max(1, Number($('bep-qmax').value) || 1000);
    const qatt = Math.max(0, Number($('bep-qatt').value) || 0);

    const mdc = p - cv;
    const bepQ = mdc > 0 ? Math.ceil(cf / mdc) : 0;
    const bepRic = bepQ * p;
    const gradoSfrutt = qmax > 0 ? (bepQ / qmax) * 100 : 0;
    const margineSic = qatt > 0 ? ((qatt - bepQ) / qatt) * 100 : 0;
    const utileAtt = qatt * mdc - cf;

    $('bep-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">BEP Quantità (Pareggio)</div><div class="kpi-value">${mdc > 0 ? bepQ.toLocaleString('it-IT') + ' u.' : 'Impossibile'}</div><div class="kpi-sub">CF / (p − cv) · MdC unit. ${eur(mdc)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Fatturato di Pareggio</div><div class="kpi-value">${eur(bepRic)}</div><div class="kpi-sub">Ricavo minimo senza perdita</div></div>
      <div class="kpi-card"><div class="kpi-label">Grado di Sfruttamento</div><div class="kpi-value">${gradoSfrutt.toFixed(1)}%</div><div class="kpi-sub">su Qmax (${qmax.toLocaleString('it-IT')})</div></div>
      <div class="kpi-card"><div class="kpi-label">Margine di Sicurezza & Utile</div><div class="kpi-value" style="color:${utileAtt >= 0 ? 'var(--ok)' : 'var(--danger)'};">${eur(utileAtt)}</div><div class="kpi-sub">Margine sicurezza: ${margineSic.toFixed(1)}%</div></div>
    `;

    // Diagramma SVG interattivo di Redditività
    const W = 640, H = 260, padL = 62, padR = 24, padT = 20, padB = 34;
    const maxQ = Math.max(qmax, bepQ * 1.25, qatt * 1.15, 10);
    const maxY = Math.max(maxQ * p, cf + maxQ * cv, 100);
    const x = (q) => padL + (q / maxQ) * (W - padL - padR);
    const y = (v) => H - padB - (v / maxY) * (H - padT - padB);

    const x0 = x(0), y0 = y(0), xM = x(maxQ);
    const yCf = y(cf), yRtM = y(maxQ * p), yCtM = y(cf + maxQ * cv);
    const xBep = mdc > 0 ? x(Math.min(bepQ, maxQ)) : x0;
    const yBep = mdc > 0 ? y(Math.min(bepQ, maxQ) * p) : yCf;

    $('bep-svg-wrap').innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:740px;height:auto;display:block;margin:0 auto;">
        <!-- Area Perdita -->
        ${mdc > 0 && bepQ <= maxQ ? `<polygon points="${x0},${yCf} ${x0},${y0} ${xBep},${yBep}" fill="rgba(239,68,68,0.14)" />` : ''}
        <!-- Area Utile -->
        ${mdc > 0 && bepQ <= maxQ ? `<polygon points="${xBep},${yBep} ${xM},${yRtM} ${xM},${yCtM}" fill="rgba(34,197,94,0.16)" />` : ''}
        <!-- Assi -->
        <line x1="${x0}" y1="${padT}" x2="${x0}" y2="${y0}" stroke="#334155" stroke-width="1.5" />
        <line x1="${x0}" y1="${y0}" x2="${xM}" y2="${y0}" stroke="#334155" stroke-width="1.5" />
        <!-- Costi Fissi -->
        <line x1="${x0}" y1="${yCf}" x2="${xM}" y2="${yCf}" stroke="#64748b" stroke-dasharray="5,4" stroke-width="1.5" />
        <text x="${x0 + 6}" y="${yCf - 5}" font-size="11" fill="#475569" font-weight="700">CF (${eur(cf)})</text>
        <!-- Costi Totali -->
        <line x1="${x0}" y1="${yCf}" x2="${xM}" y2="${yCtM}" stroke="#dc2626" stroke-width="2.5" />
        <text x="${xM - 68}" y="${yCtM + 14}" font-size="11" fill="#dc2626" font-weight="700">Costi Totali</text>
        <!-- Ricavi Totali -->
        <line x1="${x0}" y1="${y0}" x2="${xM}" y2="${yRtM}" stroke="#15803d" stroke-width="2.5" />
        <text x="${xM - 74}" y="${yRtM - 6}" font-size="11" fill="#15803d" font-weight="700">Ricavi Totali</text>
        <!-- Punto BEP -->
        ${mdc > 0 && bepQ <= maxQ ? `
          <line x1="${xBep}" y1="${yBep}" x2="${xBep}" y2="${y0}" stroke="#1e3a8a" stroke-dasharray="4,3" stroke-width="1.4" />
          <circle cx="${xBep}" cy="${yBep}" r="5.5" fill="#1e3a8a" />
          <text x="${xBep + 8}" y="${yBep - 6}" font-size="11.5" fill="#1e3a8a" font-weight="800">BEP (${bepQ} u.)</text>
        ` : ''}
        <text x="${W / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#475569">Quantità prodotta e venduta (Q)</text>
      </svg>`;
  }

  function renderScostamenti() {
    const vStd = Number($('sco-v-std').value) || 0;
    const vEff = Number($('sco-v-eff').value) || 0;
    const qStd = Number($('sco-q-std').value) || 0;
    const qEff = Number($('sco-q-eff').value) || 0;
    const pStd = Number($('sco-p-std').value) || 0;
    const pEff = Number($('sco-p-eff').value) || 0;

    const cBudget = vStd * qStd * pStd;
    const cFlex = vEff * qStd * pStd;
    const cEffStdP = vEff * qEff * pStd;
    const cCons = vEff * qEff * pEff;

    const scGlob = cCons - cBudget; // >0 sfavorevole per i costi
    const scVol = cFlex - cBudget;
    const scEff = cEffStdP - cFlex;
    const scPrez = cCons - cEffStdP;

    const tag = (v) => v <= 0
      ? '<span class="badge badge-ok">Favorevole</span>'
      : '<span class="badge badge-danger">Sfavorevole</span>';

    $('sco-results').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Componente di Scostamento Costi</th><th class="num">Importo</th><th>Esito</th></tr></thead>
          <tbody>
            <tr><td>Costo di Budget (Vstd × Qstd × Pstd)</td><td class="num">${eur(cBudget)}</td><td>—</td></tr>
            <tr><td>Costo Consuntivo (Veff × Qeff × Peff)</td><td class="num">${eur(cCons)}</td><td>—</td></tr>
            <tr><td>1) Scostamento di Volume</td><td class="num"><strong>${eur(scVol)}</strong></td><td>${tag(scVol)}</td></tr>
            <tr><td>2) Scostamento di Efficienza (Quantità)</td><td class="num"><strong>${eur(scEff)}</strong></td><td>${tag(scEff)}</td></tr>
            <tr><td>3) Scostamento di Prezzo</td><td class="num"><strong>${eur(scPrez)}</strong></td><td>${tag(scPrez)}</td></tr>
            <tr class="row-sub"><td>SCOSTAMENTO GLOBALE (Consuntivo − Budget)</td><td class="num"><strong>${eur(scGlob)}</strong></td><td>${tag(scGlob)}</td></tr>
          </tbody>
        </table>
      </div>`;
  }

  function renderMakeOrBuy() {
    const q = Number($('mob-q').value) || 0;
    const cv = Number($('mob-cv').value) || 0;
    const cfElim = Number($('mob-cf-elim').value) || 0;
    const pBuy = Number($('mob-p-buy').value) || 0;
    const extraBuy = Number($('mob-extra-buy').value) || 0;

    const totMake = q * cv + cfElim;
    const totBuy = q * pBuy + extraBuy;
    const diff = totMake - totBuy; // >0 conviene BUY, <0 conviene MAKE

    $('mob-results').innerHTML = `
      <div class="table-wrap" style="margin-bottom:10px;">
        <table>
          <tbody>
            <tr><td><strong>MAKE (Costi cessanti produzione interna)</strong></td><td class="num"><strong>${eur(totMake)}</strong></td></tr>
            <tr><td><strong>BUY (Costi emergenti acquisto esterno)</strong></td><td class="num"><strong>${eur(totBuy)}</strong></td></tr>
            <tr class="row-sub"><td>Differenza netta (MAKE − BUY)</td><td class="num"><strong>${eur(Math.abs(diff))}</strong></td></tr>
          </tbody>
        </table>
      </div>
      <div class="${diff > 0 ? 'privacy-banner' : 'info-banner'}" style="margin:0;">
        ${diff > 0
          ? `✅ <strong>Conviene BUY (Acquistare all'esterno):</strong> risparmio netto di <strong>${eur(diff)}</strong> annui.`
          : `✅ <strong>Conviene MAKE (Produrre internamente):</strong> risparmio netto di <strong>${eur(Math.abs(diff))}</strong> annui.`}
      </div>`;
  }

  // ---- TAB 5: RENDICONTO FINANZIARIO (OIC 10 — METODO INDIRETTO) ----
  function computeRendTotals() {
    const sum = (area) => E.r2(state.rendRows.filter((x) => x.area === area).reduce((s, x) => s + (Number(x.importo) || 0), 0));
    const op = sum('operativa');
    const inv = sum('investimento');
    const fin = sum('finanziaria');
    const netto = E.r2(op + inv + fin);
    const liqIniz = E.r2(Number(state.currentBilN1?.sp?.attCIV) || 0);
    const liqFin = E.r2(Number(state.currentBilN?.sp?.attCIV) || 0);
    const deltaLiq = E.r2(liqFin - liqIniz);
    return { op, inv, fin, netto, liqIniz, liqFin, deltaLiq, diff: E.r2(netto - deltaLiq) };
  }

  function renderRendicontoOIC10() {
    const t = computeRendTotals();
    const ok = Math.abs(t.diff) < 0.05;

    $('rend-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">A) Flusso Attività Operativa</div><div class="kpi-value" style="color:${t.op >= 0 ? 'var(--ok)' : 'var(--danger)'};">${eur(t.op)}</div><div class="kpi-sub">Generazione cassa gestione tipica</div></div>
      <div class="kpi-card"><div class="kpi-label">B) Flusso Attività Investimento</div><div class="kpi-value" style="color:${t.inv >= 0 ? 'var(--ok)' : '#b45309'};">${eur(t.inv)}</div><div class="kpi-sub">Capex / disinvestimenti immobilizz.</div></div>
      <div class="kpi-card"><div class="kpi-label">C) Flusso Attività Finanziamento</div><div class="kpi-value" style="color:var(--brand);">${eur(t.fin)}</div><div class="kpi-sub">Mutui, capitale e dividendi</div></div>
      <div class="kpi-card"><div class="kpi-label">Variazione Liquidità (A + B + C)</div><div class="kpi-value" style="color:${t.netto >= 0 ? 'var(--ok)' : 'var(--danger)'};">${eur(t.netto)}</div><div class="kpi-sub">Liq. Iniz. ${eur(t.liqIniz)} → Fin. ${eur(t.liqFin)}</div></div>
    `;

    $('rend-quad-banner').innerHTML = ok
      ? `<div class="privacy-banner" style="margin:0;"><span>✅</span><div><strong>Quadratura OIC 10 verificata al centesimo!</strong> Il flusso netto <strong>${eur(t.netto)}</strong> coincide esattamente con la variazione delle Disponibilità Liquide in Stato Patrimoniale (<code>C.IV</code>: ${eur(t.liqFin)} − ${eur(t.liqIniz)} = <strong>${eur(t.deltaLiq)}</strong>).</div></div>`
      : `<div class="warn-banner" style="margin:0;">⚠️ <strong>Scostamento rispetto a Δ Disponibilità Liquide (${eur(t.deltaLiq)}):</strong> differenza di <strong>${eur(t.diff)}</strong> (hai modificato manualmente una riga o manca il bilancio N-1). Premi <em>Rigenera da SP/CE</em> per riallineare.</div>`;

    const aree = [
      { key: 'operativa', title: 'A) Flussi finanziari derivanti dall\'attività operativa (Metodo Indiretto)', tot: t.op },
      { key: 'investimento', title: 'B) Flussi finanziari derivanti dall\'attività di investimento', tot: t.inv },
      { key: 'finanziaria', title: 'C) Flussi finanziari derivanti dall\'attività di finanziamento', tot: t.fin }
    ];

    $('rend-tables').innerHTML = aree.map((ar) => {
      const items = state.rendRows.filter((x) => x.area === ar.key);
      return `
        <div style="margin-bottom:14px;">
          <div class="table-wrap">
            <table>
              <thead>
                <tr class="row-macro"><th colspan="2">${ar.title}</th><th class="num">Flusso (€)</th></tr>
              </thead>
              <tbody>
                ${items.map((x) => `
                  <tr>
                    <td class="mono" style="width:54px;color:var(--muted);">${esc(x.codice)}</td>
                    <td>${esc(x.voce)}</td>
                    <td class="num" style="width:140px;">
                      <input type="number" step="0.01" class="inline-num-input" data-rend-id="${esc(x.id)}" value="${Number(x.importo || 0).toFixed(2)}" />
                    </td>
                  </tr>`).join('')}
                <tr class="row-sub"><td colspan="2">TOTALE ${ar.title.slice(0, 2)}</td><td class="num">${eur(ar.tot)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>`;
    }).join('');
  }

  // ---- TAB 6: RENDICONTO SOCIALE E AMBIENTALE (ESG / CSRD) ----
  function renderEsgPanel() {
    const all = state.esgItems;
    const filled = all.filter((i) => i.valoreN !== '' && i.valoreN !== null && i.valoreN !== undefined);
    const dimCount = (d) => filled.filter((i) => i.dim === d).length;
    const dimTot = (d) => all.filter((i) => i.dim === d).length;
    const pctComp = all.length ? Math.round((filled.length / all.length) * 100) : 0;

    $('esg-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Completezza ESG / CSRD</div><div class="kpi-value">${pctComp}%</div><div class="kpi-sub">${filled.length} su ${all.length} KPI compilati</div></div>
      <div class="kpi-card"><div class="kpi-label">🌿 Environmental (E)</div><div class="kpi-value">${dimCount('E')} / ${dimTot('E')}</div><div class="kpi-sub">Energia, CO₂, acqua, rifiuti</div></div>
      <div class="kpi-card"><div class="kpi-label">👥 Social (S)</div><div class="kpi-value">${dimCount('S')} / ${dimTot('S')}</div><div class="kpi-sub">Personale, sicurezza, territorio</div></div>
      <div class="kpi-card"><div class="kpi-label">⚖️ Governance (G)</div><div class="kpi-value">${dimCount('G')} / ${dimTot('G')}</div><div class="kpi-sub">Etica, fornitori, GDPR</div></div>
    `;

    document.querySelectorAll('#esg-filter-bar [data-esg-dim]').forEach((b) => {
      b.className = b.dataset.esgDim === state.esgDimFilter ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm';
    });

    const list = state.esgDimFilter === 'ALL' ? all : all.filter((i) => i.dim === state.esgDimFilter);
    const dimLabel = { E: '🌿 Environmental', S: '👥 Social', G: '⚖️ Governance' };
    let lastGroup = '';

    $('esg-table-wrap').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Indicatore ESG</th>
              <th style="width:68px;">U.M.</th>
              <th class="num" style="width:105px;">Anno N</th>
              <th class="num" style="width:105px;">Anno N-1</th>
              <th style="width:74px;text-align:center;">Trend</th>
              <th class="num" style="width:100px;">Obiettivo</th>
              <th>Note / Azioni</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((ind) => {
              const idx = all.indexOf(ind);
              const grp = `${ind.dim}|${ind.cat}`;
              let hdrRow = '';
              if (grp !== lastGroup) {
                lastGroup = grp;
                hdrRow = `<tr class="row-macro"><td colspan="7">${dimLabel[ind.dim] || ind.dim} — ${esc(ind.cat)}</td></tr>`;
              }
              let trendHtml = '<span style="color:var(--muted);">—</span>';
              if (ind.valoreN !== '' && ind.valoreN !== null && ind.valoreN1 !== '' && ind.valoreN1 !== null) {
                const n = Number(ind.valoreN), p = Number(ind.valoreN1);
                if (!isNaN(n) && !isNaN(p)) {
                  const up = n > p;
                  const eq = n === p;
                  const good = eq ? true : (ind.better === 'lower' ? n < p : n > p);
                  const arrow = eq ? '=' : (up ? '▲' : '▼');
                  trendHtml = `<span class="badge ${good ? 'badge-ok' : 'badge-danger'}">${arrow}</span>`;
                }
              }
              return hdrRow + `
                <tr>
                  <td><strong>${esc(ind.nome)}</strong></td>
                  <td class="mono" style="font-size:0.76rem;color:var(--muted);">${esc(ind.um)}</td>
                  <td class="num"><input type="number" step="0.1" class="inline-num-input" style="width:92px;" data-esg-i="${idx}" data-esg-f="valoreN" value="${ind.valoreN ?? ''}" placeholder="—" /></td>
                  <td class="num"><input type="number" step="0.1" class="inline-num-input" style="width:92px;" data-esg-i="${idx}" data-esg-f="valoreN1" value="${ind.valoreN1 ?? ''}" placeholder="—" /></td>
                  <td style="text-align:center;">${trendHtml}</td>
                  <td class="num"><input type="number" step="0.1" class="inline-num-input" style="width:88px;" data-esg-i="${idx}" data-esg-f="obiettivo" value="${ind.obiettivo ?? ''}" placeholder="—" /></td>
                  <td><input type="text" class="inline-txt-input" data-esg-i="${idx}" data-esg-f="note" value="${esc(ind.note || '')}" placeholder="Azioni o fonte dato..." /></td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function openAddEsgModal() {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;">🌿 Aggiungi Indicatore ESG Personalizzato</h3>
        <button class="btn btn-outline btn-sm" id="m-esg-close">✕</button>
      </div>
      <form id="m-esg-form">
        <div class="split-2">
          <div class="field"><label>Dimensione</label><select name="dim"><option value="E">🌿 Environmental (E)</option><option value="S">👥 Social (S)</option><option value="G">⚖️ Governance (G)</option></select></div>
          <div class="field"><label>Categoria</label><input name="cat" required placeholder="Es. Mobilità sostenibile" /></div>
        </div>
        <div class="field"><label>Nome Indicatore</label><input name="nome" required placeholder="Es. Veicoli aziendali elettrici/ibridi" /></div>
        <div class="split-2">
          <div class="field"><label>Unità di Misura</label><input name="um" required value="%" /></div>
          <div class="field"><label>Direzione Miglioramento</label><select name="better"><option value="higher">Più alto è meglio (▲)</option><option value="lower">Più basso è meglio (▼)</option></select></div>
        </div>
        <div class="field"><label>Obiettivo Target</label><input name="ob" type="number" step="0.1" placeholder="Es. 50" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">➕ Aggiungi Indicatore</button>
      </form>
    `);
    $('m-esg-close').onclick = closeModal;
    $('m-esg-form').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      state.esgItems.push({
        id: 'custom_' + Date.now(),
        dim: String(fd.get('dim') || 'E'),
        cat: String(fd.get('cat') || 'Altro').trim(),
        nome: String(fd.get('nome') || '').trim(),
        um: String(fd.get('um') || '%').trim(),
        better: String(fd.get('better') || 'higher'),
        valoreN: '',
        valoreN1: '',
        obiettivo: fd.get('ob') ? Number(fd.get('ob')) : '',
        note: ''
      });
      closeModal();
      renderEsgPanel();
      toast('Indicatore ESG aggiunto!', 'ok');
    };
  }

  async function askEsgAiReview() {
    const box = $('esg-ai-box');
    box.classList.remove('hidden');
    box.textContent = '⏳ Analisi ESG / CSRD in corso...';
    try {
      const res = await fetch(TUTOR_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'esg',
          context: {
            ragione_sociale: state.currentMeta.ragione_sociale,
            settore_esg: state.esgSettore,
            anno: state.selectedAnno,
            esg_items: state.esgItems.slice(0, 24)
          },
          question: 'Commenta i risultati ESG (Environmental, Social, Governance) di questa impresa e proponi 3 azioni concrete di miglioramento coerenti con la Direttiva CSRD.'
        })
      });
      const data = await res.json();
      box.textContent = data.reply || 'Analisi ESG completata.';
    } catch (err) {
      box.textContent = 'Errore analisi ESG: ' + err.message;
    }
  }

  // ---- TAB 7: PRINCIPI & POSTULATI DI REDAZIONE DEL BILANCIO ----
  function renderPrincipiPanel() {
    const P = A.PRINCIPI_DATA;

    $('principi-piramide').innerHTML = P.piramide.map((lv) => `
      <div class="piramide-card">
        <div style="font-size:0.74rem;font-weight:700;color:var(--brand);text-transform:uppercase;">${esc(lv.livello)}</div>
        <div class="badge badge-neutral" style="margin:6px 0;">${esc(lv.norma)}</div>
        <div style="font-weight:800;font-size:0.93rem;margin-bottom:5px;">${esc(lv.titolo)}</div>
        <div style="font-size:0.81rem;color:#334155;line-height:1.45;">${esc(lv.desc)}</div>
      </div>`).join('');

    $('principi-postulati').innerHTML = P.postulati.map((p) => `
      <div class="postulato-card">
        <div style="display:flex;align-items:center;gap:9px;">
          <span class="postulato-num">${esc(p.num)}</span>
          <div>
            <div style="font-weight:800;font-size:0.95rem;color:var(--brand);">${esc(p.nome)}</div>
            <div style="font-size:0.74rem;color:var(--muted);">${esc(p.norma)}</div>
          </div>
        </div>
        <div style="font-size:0.83rem;color:#1e293b;line-height:1.45;">${esc(p.sintesi)}</div>
        <div class="postulato-example"><strong>💡 Esempio pratico:</strong> ${esc(p.esempio)}</div>
        <div style="font-size:0.78rem;color:#475569;"><strong>🔎 In BilancioScuola:</strong> ${esc(p.controllo)}</div>
      </div>`).join('');

    // Diagnostica Live sul Bilancio Caricato
    const diag = A.buildPrincipiDiagnostic(state.currentBilN, state.currentBilN1, state.currentRiclass);
    const okCount = diag.filter((d) => d.ok).length;
    $('principi-diag-badge').className = okCount >= 5 ? 'badge badge-ok' : 'badge badge-warn';
    $('principi-diag-badge').textContent = `${okCount} / ${diag.length} verifiche coerenti (${state.currentMeta.ragione_sociale})`;
    $('principi-diag-list').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Postulato / Principio</th><th style="width:110px;">Esito Live</th><th>Riscontro sui numeri del bilancio caricato</th></tr></thead>
          <tbody>
            ${diag.map((d) => `
              <tr>
                <td><strong>${esc(d.postulato)}</strong></td>
                <td><span class="badge ${d.ok ? 'badge-ok' : 'badge-warn'}">${d.ok ? '✅ Verificato' : '⚠️ Controlla'}</span></td>
                <td style="font-size:0.82rem;">${esc(d.msg)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

    // Tabella Sinottica Criteri di Valutazione (Art. 2426 c.c.)
    $('principi-criteri-wrap').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Voce di Bilancio</th><th>Criterio di Valutazione Civilistico</th><th style="width:155px;">Riferimento</th></tr></thead>
          <tbody>
            ${P.criteri2426.map((c) => `
              <tr>
                <td><strong>${esc(c.voce)}</strong></td>
                <td style="font-size:0.82rem;">${esc(c.criterio)}</td>
                <td><span class="badge badge-info">${esc(c.norma)}</span></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

    // Mini-Quiz Interattivo
    renderPrincipiQuiz();
  }

  function renderPrincipiQuiz() {
    const quiz = A.PRINCIPI_DATA.quiz;
    const answered = Object.keys(state.quizAnswers).length;
    const correct = quiz.filter((q, i) => state.quizAnswers[i] === q.ans).length;
    const badge = $('quiz-score-badge');
    badge.textContent = answered
      ? `Punteggio: ${correct} / ${quiz.length} (${answered} risposte)`
      : `0 / ${quiz.length} risposte`;
    badge.className = answered === quiz.length
      ? (correct >= 6 ? 'badge badge-ok' : 'badge badge-warn')
      : 'badge badge-neutral';

    $('principi-quiz-wrap').innerHTML = quiz.map((q, qi) => {
      const chosen = state.quizAnswers[qi];
      const hasAns = chosen !== undefined;
      return `
        <div class="quiz-item">
          <div style="font-weight:700;font-size:0.89rem;color:#0f172a;">${qi + 1}. ${esc(q.q)}</div>
          ${q.opts.map((opt, oi) => {
            let cls = 'quiz-opt';
            if (hasAns) {
              if (oi === q.ans) cls += ' correct';
              else if (oi === chosen) cls += ' wrong';
            }
            return `<div class="${cls}" data-quiz-q="${qi}" data-quiz-o="${oi}"><span>${String.fromCharCode(65 + oi)})</span><span>${esc(opt)}</span></div>`;
          }).join('')}
          ${hasAns ? `<div class="quiz-exp">${chosen === q.ans ? '✅ <strong>Esatto!</strong> ' : '❌ <strong>Non corretto.</strong> '}${esc(q.exp)}</div>` : ''}
        </div>`;
    }).join('');
  }

  // ---- SALVATAGGIO CLOUD + LOCALE ----
  async function saveProgettoCloud() {
    const r = state.currentRiclass;
    const sp = state.currentBilN.sp;
    const ni = {
      criteri: $('ni-criteri').value,
      immob: $('ni-immob').value,
      creditiDebiti: $('ni-crediti-debiti').value,
      pn: $('ni-pn').value,
      personale: $('ni-personale').value,
      destinazione: $('ni-destinazione').value
    };
    const notaFilled = Object.values(ni).filter((v) => String(v || '').trim().length > 20).length;
    const progetto = {
      azienda_key: state.selectedSourceKey,
      ragione_sociale: state.currentMeta.ragione_sociale,
      forma_giuridica: state.currentMeta.forma_giuridica,
      anno: state.selectedAnno,
      parametri: {
        ...readParams(),
        rendiconto: state.rendRows,
        esg: { settore: state.esgSettore, items: state.esgItems }
      },
      nota_integrativa: ni,
      relazione_indici: $('rel-indici-text').value,
      kpi_snapshot: {
        tot_attivo: sp.totAttivo,
        utile: state.currentBilN.ce.utile,
        roe: r.indici.roe,
        roi: r.indici.roi,
        ros: r.indici.ros,
        rod: r.indici.rod,
        leverage: r.indici.leverage,
        pcn: r.margini.pcn,
        nota_sezioni: notaFilled,
        has_relazione: $('rel-indici-text').value.trim().length > 30
      }
    };
    try {
      localStorage.setItem(`bil_proj_${state.codiceClasse}_${state.codiceStudente}_${progetto.azienda_key}_${progetto.anno}`, JSON.stringify(progetto));
    } catch (_) {}

    try {
      await api('save_progetto', { progetto });
      toast('Progetto Bilancio, Nota, OIC 10, ESG e Indici salvati sul Cloud!', 'ok');
    } catch (err) {
      toast('Salvato in locale (Cloud: ' + err.message + ')', 'err');
    }
  }

  async function saveCoanCloud() {
    const analitica = {
      azienda_key: state.selectedSourceKey,
      dati_coan: {
        costiComuni: Number($('coan-costi-comuni').value) || 0,
        baseRiparto: $('coan-base-riparto').value,
        coanLines: state.coanLines
      }
    };
    try {
      localStorage.setItem(`bil_coan_${state.codiceClasse}_${state.codiceStudente}_${analitica.azienda_key}`, JSON.stringify(analitica));
    } catch (_) {}
    try {
      await api('save_analitica', { analitica });
      toast('Simulazione Contabilità Analitica salvata sul Cloud!', 'ok');
    } catch (err) {
      toast('Salvato in locale (Cloud: ' + err.message + ')', 'err');
    }
  }

  // ---- REVISIONE GUIDATA AI / OFFLINE ----
  async function askAiReview() {
    const box = $('ai-review-box');
    box.classList.remove('hidden');
    box.textContent = '⏳ Elaborazione revisione didattica degli indici in corso...';
    const r = state.currentRiclass;
    try {
      const res = await fetch(TUTOR_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: {
            ragione_sociale: state.currentMeta.ragione_sociale,
            forma_giuridica: state.currentMeta.forma_giuridica,
            anno: state.selectedAnno,
            utile: state.currentBilN.ce.utile,
            tot_attivo: state.currentBilN.sp.totAttivo,
            kpi: { ...r.indici, pcn: r.margini.pcn },
            relazione_studente: $('rel-indici-text').value.slice(0, 1200)
          },
          question: 'Valuta lo stato di salute economica, finanziaria e patrimoniale di questa azienda e segnala punti di forza e criticità per la relazione dello studente.'
        })
      });
      const data = await res.json();
      box.textContent = data.reply || 'Revisione completata.';
    } catch (err) {
      box.textContent = 'Errore revisione: ' + err.message;
    }
  }

  // ---- STAMPA FASCICOLO DI BILANCIO UFFICIALE ----
  function printFascicoloBilancio() {
    const m = state.currentMeta;
    const ind = state.currentRiclass.indici;
    const mg = state.currentRiclass.margini;
    const rt = computeRendTotals();
    const esgFilled = state.esgItems.filter((i) => i.valoreN !== '' && i.valoreN !== null && i.valoreN !== undefined);

    $('areaStampaFascicolo').innerHTML = `
      <div style="border-bottom:2px solid #1e3a8a;padding-bottom:10px;margin-bottom:16px;">
        <h1 style="margin:0;font-size:18pt;color:#1e3a8a;">FASCICOLO DI BILANCIO D'ESERCIZIO — ${esc(state.selectedAnno)}</h1>
        <div><strong>${esc(m.ragione_sociale)}</strong> (${esc(m.forma_giuridica)}) · Classe ${esc(state.codiceClasse)} · Studente ${esc(state.codiceStudente)}</div>
        <div style="font-size:9pt;color:#475569;">Redatto ai sensi degli Artt. 2423, 2424, 2425, 2425-ter e 2427 c.c. (OIC 10 / 11) — BilancioScuola (I.T.E. Economia)</div>
      </div>
      <h2>1. Stato Patrimoniale (Art. 2424 c.c.) — Attivo</h2>
      <table><thead><tr><th>Voce</th><th class="num">Es. N</th><th class="num">Es. N-1</th></tr></thead><tbody>${$('sp-attivo-body').innerHTML}</tbody></table>
      <h2>1. Stato Patrimoniale (Art. 2424 c.c.) — Passivo e Patrimonio Netto</h2>
      <table><thead><tr><th>Voce</th><th class="num">Es. N</th><th class="num">Es. N-1</th></tr></thead><tbody>${$('sp-passivo-body').innerHTML}</tbody></table>
      <div class="page-break"></div>
      <h2>2. Conto Economico (Art. 2425 c.c.)</h2>
      <table><thead><tr><th>Voce</th><th class="num">Es. N</th><th class="num">Es. N-1</th><th class="num">Var.%</th></tr></thead><tbody>${$('ce-body').innerHTML}</tbody></table>
      <h2>3. Rendiconto Finanziario — OIC 10 (Metodo Indiretto)</h2>
      <table>
        <thead><tr><th>Area</th><th class="num">Flusso di Cassa (€)</th></tr></thead>
        <tbody>
          <tr><td>A) Flusso finanziario dell'attività operativa</td><td class="num">${eur(rt.op)}</td></tr>
          <tr><td>B) Flusso finanziario dell'attività di investimento</td><td class="num">${eur(rt.inv)}</td></tr>
          <tr><td>C) Flusso finanziario dell'attività di finanziamento</td><td class="num">${eur(rt.fin)}</td></tr>
          <tr><td><strong>Incremento / (Decremento) Disponibilità Liquide (A+B+C)</strong></td><td class="num"><strong>${eur(rt.netto)}</strong></td></tr>
        </tbody>
      </table>
      <div class="page-break"></div>
      <h2>4. Nota Integrativa (Art. 2427 c.c.)</h2>
      <p><strong>Criteri di valutazione (Art. 2426 c.c.):</strong> ${esc($('ni-criteri').value || 'Non compilato')}</p>
      <p><strong>Immobilizzazioni & Ammortamenti:</strong> ${esc($('ni-immob').value || 'Non compilato')}</p>
      <p><strong>Crediti, Debiti > 12 mesi & Ratei/Risconti:</strong> ${esc($('ni-crediti-debiti').value || 'Non compilato')}</p>
      <p><strong>Patrimonio Netto:</strong> ${esc($('ni-pn').value || 'Non compilato')}</p>
      <p><strong>Personale & TFR:</strong> ${esc($('ni-personale').value || 'Non compilato')}</p>
      <p><strong>Proposta destinazione utile / copertura perdita:</strong> ${esc($('ni-destinazione').value || 'Non compilato')}</p>
      <h2>5. Riepilogo Indici di Bilancio & Relazione</h2>
      <table>
        <thead><tr><th>ROE</th><th>ROI</th><th>ROS</th><th>ROD</th><th>Leverage</th><th>Current Ratio</th><th>PCN</th></tr></thead>
        <tbody><tr><td>${pct(ind.roe)}</td><td>${pct(ind.roi)}</td><td>${pct(ind.ros)}</td><td>${pct(ind.rod)}</td><td>${ind.leverage.toFixed(2)}</td><td>${ind.currentRatio.toFixed(2)}</td><td>${eur(mg.pcn)}</td></tr></tbody>
      </table>
      <p>${esc($('rel-indici-text').value || '')}</p>
      ${esgFilled.length ? `
        <h2>6. Sintesi Rendiconto Sociale e Ambientale (ESG / CSRD)</h2>
        <table>
          <thead><tr><th>Dim.</th><th>Indicatore</th><th>U.M.</th><th class="num">Anno N</th><th class="num">Anno N-1</th><th class="num">Obiettivo</th></tr></thead>
          <tbody>${esgFilled.map((x) => `<tr><td>${esc(x.dim)}</td><td>${esc(x.nome)}</td><td>${esc(x.um)}</td><td class="num">${esc(x.valoreN)}</td><td class="num">${esc(x.valoreN1 ?? '—')}</td><td class="num">${esc(x.obiettivo ?? '—')}</td></tr>`).join('')}</tbody>
        </table>` : ''}
    `;
    setTimeout(() => window.print(), 120);
  }

  // ---- CONSOLE DOCENTE ----
  function openDocenteModal() {
    if (state.teacherPin) return loadDocenteData();
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;">🎓 Accesso Console Docente</h3>
        <button class="btn btn-outline btn-sm" id="m-close">✕</button>
      </div>
      <form id="m-doc-form">
        <div class="field"><label>Codice Classe</label><input name="classe" required value="${esc(state.codiceClasse || 'DEVITI-3A')}" /></div>
        <div class="field"><label>PIN Docente</label><input name="pin" type="password" required placeholder="Predefinito: 2026" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">🔓 Entra in Console Docente</button>
      </form>
    `);
    $('m-close').onclick = closeModal;
    $('m-doc-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const cls = String(fd.get('classe') || '').trim().toUpperCase();
      const pin = String(fd.get('pin') || '').trim();
      try {
        const res = await api('teacher_overview', { codice_classe: cls, teacher_pin: pin });
        state.teacherPin = pin;
        $('doc-classe-inp').value = cls;
        state.docenteData = res;
        closeModal();
        renderDocenteTable();
        showView('view-docente');
      } catch (err) {
        toast(err.message, 'err');
      }
    };
  }

  async function loadDocenteData() {
    const cls = ($('doc-classe-inp').value || state.codiceClasse || 'DEVITI-3A').trim().toUpperCase();
    $('doc-classe-inp').value = cls;
    try {
      state.docenteData = await api('teacher_overview', { codice_classe: cls, teacher_pin: state.teacherPin });
      renderDocenteTable();
      showView('view-docente');
    } catch (err) {
      toast(err.message, 'err');
    }
  }

  function renderDocenteTable() {
    const projs = state.docenteData.progetti || [];
    const anals = state.docenteData.analitiche || [];
    $('doc-kpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Fascicoli Salvati</div><div class="kpi-value">${projs.length}</div><div class="kpi-sub">Classe ${esc($('doc-classe-inp').value)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Analisi Co.An. Salvate</div><div class="kpi-value">${anals.length}</div><div class="kpi-sub">BEP / Direct & Full Costing</div></div>
      <div class="kpi-card"><div class="kpi-label">Scritture Co.Ge. Classe</div><div class="kpi-value">${state.docenteData.operazioni_count || 0}</div><div class="kpi-sub">Da ContaScuola</div></div>
    `;
    $('doc-table-body').innerHTML = projs.length
      ? projs.map((p) => {
          const k = p.kpi_snapshot || {};
          return `
            <tr>
              <td><strong>${esc(p.codice_studente)}</strong></td>
              <td>${esc(p.ragione_sociale)} <small style="color:var(--muted);">(${esc(p.forma_giuridica)})</small></td>
              <td>${esc(p.anno)}</td>
              <td class="num">${eur(k.tot_attivo)}</td>
              <td class="num"><strong>${eur(k.utile)}</strong></td>
              <td class="num">${pct(k.roe)}</td>
              <td class="num">${pct(k.roi)}</td>
              <td class="num">${Number(k.leverage || 0).toFixed(2)}</td>
              <td><span class="badge ${(k.nota_sezioni || 0) >= 4 ? 'badge-ok' : 'badge-warn'}">${k.nota_sezioni || 0}/6 sez.</span></td>
              <td>${k.has_relazione ? '<span class="badge badge-ok">✅ Presente</span>' : '<span class="badge badge-neutral">Vuota</span>'}</td>
            </tr>`;
        }).join('')
      : '<tr><td colspan="10" style="text-align:center;color:var(--muted);padding:16px;">Nessun fascicolo di bilancio ancora salvato sul cloud per questa classe.</td></tr>';
  }

  function exportDocenteCsv() {
    const projs = state.docenteData.progetti || [];
    if (!projs.length) return toast('Nessun dato da esportare.', 'err');
    const hdr = ['Studente', 'Azienda', 'Forma', 'Anno', 'TotAttivo', 'Utile', 'ROE%', 'ROI%', 'Leverage', 'SezioniNota', 'Relazione'];
    const rows = projs.map((p) => {
      const k = p.kpi_snapshot || {};
      return [p.codice_studente, p.ragione_sociale, p.forma_giuridica, p.anno, k.tot_attivo || 0, k.utile || 0, k.roe || 0, k.roi || 0, k.leverage || 0, k.nota_sezioni || 0, k.has_relazione ? 'SI' : 'NO']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';');
    });
    const blob = new Blob(['\uFEFF' + [hdr.join(';'), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Report_BilancioScuola_${$('doc-classe-inp').value}.csv`;
    a.click();
  }

  // ---- EVENTS ----
  function wireEvents() {
    $('form-login').onsubmit = async (e) => {
      e.preventDefault();
      state.codiceClasse = $('inp-classe').value.trim().toUpperCase();
      state.codiceStudente = $('inp-studente').value.trim().toUpperCase();
      if (!state.codiceClasse || !state.codiceStudente) return;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ codiceClasse: state.codiceClasse, codiceStudente: state.codiceStudente })); } catch (_) {}
      await loadWorkspace();
    };

    $('btn-logout').onclick = () => {
      localStorage.removeItem(STORAGE_KEY);
      state.codiceClasse = ''; state.codiceStudente = ''; state.teacherPin = '';
      showView('view-auth');
    };

    $('sel-source').onchange = () => recomputeActiveSource();
    $('sel-anno').onchange = () => recomputeActiveSource();
    $('sel-formato').onchange = () => { state.formato = $('sel-formato').value; renderBilancioCivilistico(); };
    $('btn-sync-cs').onclick = () => loadWorkspace();
    $('btn-save-cloud').onclick = () => saveProgettoCloud();
    $('btn-nota-save').onclick = () => saveProgettoCloud();
    $('btn-rel-save').onclick = () => saveProgettoCloud();
    $('btn-coan-save').onclick = () => saveCoanCloud();
    $('btn-print-fascicolo').onclick = () => printFascicoloBilancio();
    $('btn-nota-autofill').onclick = () => autofillNotaIntegrativa();
    $('btn-ai-review').onclick = () => askAiReview();

    $('main-tabs').onclick = (e) => {
      const b = e.target.closest('.tab-btn');
      if (!b || !b.dataset.tab) return;
      state.activeTab = b.dataset.tab;
      document.querySelectorAll('#main-tabs .tab-btn').forEach((x) => x.classList.toggle('active', x.dataset.tab === state.activeTab));
      document.querySelectorAll('#view-app .tab-panel').forEach((p) => p.classList.toggle('hidden', p.id !== `tab-${state.activeTab}`));
    };

    ['par-cred12', 'par-deb12', 'par-tfr-breve', 'par-dividendi', 'par-dipendenti'].forEach((id) => {
      $(id).addEventListener('input', () => {
        state.currentRiclass = E.computeRiclassificazioneEIndici(state.currentBilN, readParams());
        renderNotaIntegrativaTabelle();
        renderRiclassificazioneEIndici();
      });
    });

    $('btn-ce-va').onclick = () => { state.ceRiclassMode = 'va'; renderRiclassificazioneEIndici(); };
    $('btn-ce-cv').onclick = () => { state.ceRiclassMode = 'cv'; renderRiclassificazioneEIndici(); };

    // Co.An. inputs
    $('coan-costi-comuni').oninput = () => renderDirectFullCosting();
    $('coan-base-riparto').onchange = () => renderDirectFullCosting();
    $('coan-dc-editor').addEventListener('input', (e) => {
      const inp = e.target;
      if (inp.dataset.coI === undefined) return;
      const idx = Number(inp.dataset.coI);
      const field = inp.dataset.coF;
      if (!state.coanLines[idx]) return;
      state.coanLines[idx][field] = field === 'nome' ? inp.value : (Number(inp.value) || 0);
      renderDirectFullCosting();
    });

    $('btn-coan-preset-ind').onclick = () => {
      $('coan-costi-comuni').value = 48000;
      state.coanLines = [
        { nome: 'Linea A — Standard', qta: 1200, prezzo: 110, cv: 62, cfSpec: 18000, ore: 1400 },
        { nome: 'Linea B — Premium', qta: 650, prezzo: 195, cv: 105, cfSpec: 24000, ore: 1100 },
        { nome: 'Linea C — Entry', qta: 900, prezzo: 75, cv: 52, cfSpec: 9000, ore: 700 }
      ];
      renderDirectFullCosting();
    };
    $('btn-coan-preset-hot').onclick = () => {
      $('coan-costi-comuni').value = 54000;
      state.coanLines = [
        { nome: 'Reparto Camere (Notti)', qta: 2800, prezzo: 145, cv: 32, cfSpec: 85000, ore: 3200 },
        { nome: 'Reparto Ristorante (Coperti)', qta: 5400, prezzo: 34, cv: 11, cfSpec: 48000, ore: 2600 },
        { nome: 'Reparto Spa & Benessere', qta: 1100, prezzo: 60, cv: 14, cfSpec: 22000, ore: 1200 }
      ];
      renderDirectFullCosting();
    };

    ['bep-cf', 'bep-p', 'bep-cv', 'bep-qmax', 'bep-qatt'].forEach((id) => $(id).addEventListener('input', renderBreakEven));
    ['sco-v-std', 'sco-v-eff', 'sco-q-std', 'sco-q-eff', 'sco-p-std', 'sco-p-eff'].forEach((id) => $(id).addEventListener('input', renderScostamenti));
    ['mob-q', 'mob-cv', 'mob-cf-elim', 'mob-p-buy', 'mob-extra-buy'].forEach((id) => $(id).addEventListener('input', renderMakeOrBuy));

    // Export Excel / CSV
    $('btn-export-xls').onclick = () => {
      if (!state.currentBilN) return;
      A.exportBilancioExcel(state.currentMeta, state.selectedAnno, state.currentBilN, state.currentBilN1, state.currentRiclass);
      toast('Bilancio esportato in Excel (.xls)!', 'ok');
    };
    $('btn-export-csv').onclick = () => {
      if (!state.currentBilN) return;
      A.exportBilancioCsv(state.currentMeta, state.selectedAnno, state.currentBilN, state.currentBilN1, state.currentRiclass);
      toast('Bilancio esportato in CSV!', 'ok');
    };

    // Tab 5: Rendiconto Finanziario OIC 10
    $('btn-rend-auto').onclick = () => {
      state.rendRows = E.computeRendicontoOIC10(state.currentBilN, state.currentBilN1).rows.map((x) => ({ ...x }));
      renderRendicontoOIC10();
      toast('Rendiconto OIC 10 rigenerato dai saldi N vs N-1!', 'ok');
    };
    $('btn-rend-save').onclick = () => saveProgettoCloud();
    $('rend-tables').addEventListener('change', (e) => {
      const inp = e.target;
      if (!inp.dataset.rendId) return;
      const row = state.rendRows.find((r) => r.id === inp.dataset.rendId);
      if (row) {
        row.importo = E.r2(Number(inp.value) || 0);
        renderRendicontoOIC10();
      }
    });

    // Tab 6: Bilancio ESG / CSRD
    $('sel-esg-settore').onchange = () => {
      state.esgSettore = $('sel-esg-settore').value;
      state.esgItems = A.buildEsgTemplate(state.esgSettore, state.currentMeta.isCase ? state.selectedSourceKey : null);
      renderEsgPanel();
      toast('Template ESG caricato per settore: ' + state.esgSettore, 'ok');
    };
    $('btn-esg-reset').onclick = () => {
      state.esgSettore = $('sel-esg-settore').value;
      state.esgItems = A.buildEsgTemplate(state.esgSettore, state.currentMeta.isCase ? state.selectedSourceKey : null);
      renderEsgPanel();
      toast('Indicatori ESG inizializzati dal template!', 'ok');
    };
    $('btn-esg-add').onclick = () => openAddEsgModal();
    $('btn-esg-ai').onclick = () => askEsgAiReview();
    $('btn-esg-save').onclick = () => saveProgettoCloud();
    $('esg-filter-bar').onclick = (e) => {
      const b = e.target.closest('[data-esg-dim]');
      if (!b) return;
      state.esgDimFilter = b.dataset.esgDim;
      renderEsgPanel();
    };
    $('esg-table-wrap').addEventListener('change', (e) => {
      const inp = e.target;
      if (inp.dataset.esgI === undefined) return;
      const idx = Number(inp.dataset.esgI);
      const f = inp.dataset.esgF;
      if (!state.esgItems[idx]) return;
      state.esgItems[idx][f] = f === 'note' ? inp.value : (inp.value === '' ? '' : Number(inp.value));
      renderEsgPanel();
    });

    // Tab 7: Principi & Postulati — Quiz Interattivo
    $('principi-quiz-wrap').onclick = (e) => {
      const opt = e.target.closest('[data-quiz-q]');
      if (!opt) return;
      const qi = Number(opt.dataset.quizQ);
      const oi = Number(opt.dataset.quizO);
      state.quizAnswers[qi] = oi;
      renderPrincipiQuiz();
    };
    $('btn-quiz-reset').onclick = () => {
      state.quizAnswers = {};
      renderPrincipiQuiz();
      toast('Quiz azzerato: puoi riprovare!', 'ok');
    };

    $('btn-nav-docente').onclick = () => openDocenteModal();
    $('btn-doc-load').onclick = () => loadDocenteData();
    $('btn-doc-csv').onclick = () => exportDocenteCsv();
    $('btn-doc-back').onclick = () => showView(state.codiceClasse ? 'view-app' : 'view-auth');
    $('modal-backdrop').onclick = (e) => { if (e.target === $('modal-backdrop')) closeModal(); };
  }

  async function init() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    wireEvents();
    checkHealth();
    // ========================================================================
    // AGENTE IA #4: PIANIFICAZIONE STRATEGICA & CONTROLLO INTERNO DI GESTIONE
    // ========================================================================
    let lastStrategyReport = null;

    function updateWhatIf() {
      const box = $('wi-box');
      if (!box) return;
      const bil = state.currentBilN;
      const baseRic = (bil && bil.ce && Number(bil.ce.totA) > 0) ? Number(bil.ce.totA) : 320000;
      const baseCost = (bil && bil.ce && Number(bil.ce.totB) > 0) ? Number(bil.ce.totB) : 275000;
      const baseCV = baseCost * 0.60;
      const baseCF = baseCost * 0.40;

      const dRic = Number($('wi-ric')?.value || 0);
      const dCV = Number($('wi-cv')?.value || 0);
      const dCF = Number($('wi-cf')?.value || 0);
      if ($('wi-ric-lbl')) $('wi-ric-lbl').textContent = `${dRic >= 0 ? '+' : ''}${dRic}%`;
      if ($('wi-cv-lbl')) $('wi-cv-lbl').textContent = `${dCV >= 0 ? '+' : ''}${dCV}%`;
      if ($('wi-cf-lbl')) $('wi-cf-lbl').textContent = `${dCF >= 0 ? '+' : ''}${dCF}%`;

      const simRic = baseRic * (1 + dRic / 100);
      const simCV = baseCV * (1 + dRic / 100) * (1 + dCV / 100);
      const simCF = baseCF * (1 + dCF / 100);
      const simMdc = simRic - simCV;
      const mdcPct = simRic > 0 ? (simMdc / simRic) : 0;
      const simEbit = simMdc - simCF;
      const simBep = mdcPct > 0.01 ? (simCF / mdcPct) : 0;
      const mdsPct = simRic > 0 ? ((simRic - simBep) / simRic * 100) : 0;

      box.innerHTML = `
        <div style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:#93c5fd;">Risultato Operativo Simulato (EBIT)</div>
        <div style="font-size:1.75rem;font-weight:900;color:${simEbit >= 0 ? '#fde047' : '#fca5a5'};margin:4px 0 10px;">${eur(simEbit)}</div>
        <div style="font-size:0.84rem;line-height:1.7;color:#e2e8f0;">
          • Valore Produzione simulato: <strong>${eur(simRic)}</strong><br/>
          • Margine di Contribuzione: <strong>${eur(simMdc)} (${(mdcPct * 100).toFixed(1)}%)</strong><br/>
          • Nuovo Fatturato di Pareggio (BEP): <strong>${eur(simBep)}</strong><br/>
          • Margine di Sicurezza: <strong style="color:${mdsPct >= 20 ? '#86efac' : '#fde047'};">${mdsPct.toFixed(1)}%</strong>
        </div>
      `;
    }

    async function runStrategyAgent() {
      const btn = $('btn-run-strategy-agent');
      const st = $('strategy-status');
      const out = $('strategy-output');
      if (!state.currentBilN || !state.currentRiclass) {
        toast('Carica prima un bilancio o un Caso d’Esame!', 'err');
        return;
      }
      btn.disabled = true;
      btn.textContent = '⏳ Analisi CFO & Controllo...';
      st.classList.remove('hidden');
      st.innerHTML = '🤖 L’Agente CFO sta incrociando Bilancio 2424–2425, Indici, Co.An., Rendiconto OIC 10 ed ESG...';

      const oic = computeRendTotals();
      const esgComp = (state.esgItems || []).filter((i) => i.valoreN !== '' && i.valoreN !== null && i.valoreN !== undefined).length;
      const payload = {
        obiettivo: $('str-obiettivo')?.value || 'Crescita equilibrata',
        note: $('str-note')?.value || '',
        context: {
          ragione_sociale: state.currentMeta.ragione_sociale,
          forma_giuridica: state.currentMeta.forma_giuridica,
          anno: state.selectedAnno,
          bilancio: {
            totA: state.currentBilN.ce.totA,
            totB: state.currentBilN.ce.totB,
            utile: state.currentBilN.ce.utile,
            totAttivo: state.currentBilN.sp.totAttivo,
            totPN: state.currentBilN.sp.totPN
          },
          kpi: state.currentRiclass.indici,
          margini: state.currentRiclass.margini,
          coan: {
            cf: Number($('bep-cf')?.value || 60000),
            prezzo: Number($('bep-p')?.value || 120),
            cv: Number($('bep-cv')?.value || 65),
            linee: (state.coanLines || []).length
          },
          rendiconto: oic,
          esg: { compilati: esgComp, totali: (state.esgItems || []).length }
        }
      };

      try {
        const res = await fetch('/api/strategy_agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Errore Agente Strategia');
        lastStrategyReport = data;
        renderStrategyReport(data);
        $('btn-strategy-doc')?.classList.remove('hidden');
        st.innerHTML = `✅ <strong>Analisi CFO &amp; Controllo Interno completata</strong> (${esc(data.engine || 'AI')}) · Indice Salute Aziendale: <strong>${data.health_score}/100</strong>`;
        updateWhatIf();
      } catch (err) {
        st.innerHTML = `<span style="color:#b91c1c;font-weight:700;">❌ ${esc(err.message)}</span>`;
      } finally {
        btn.disabled = false;
        btn.textContent = '🚀 Avvia Agente CFO & Controllo';
      }
    }

    function renderStrategyReport(data) {
      const p = data.piano || {};
      const sw = p.swot || {};
      const tc = p.target_coan || null;
      const semBg = {
        verde: 'border-left:4px solid #16a34a;background:#f0fdf4;',
        giallo: 'border-left:4px solid #d97706;background:#fffbeb;',
        rosso: 'border-left:4px solid #dc2626;background:#fef2f2;'
      };

      $('strategy-output').innerHTML = `
        <div class="card" style="background:linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%);color:#fff;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <strong style="font-size:1.05rem;color:#fde047;">🏛️ Diagnosi Executive CFO — ${esc(data.azienda)} (${esc(data.anno)})</strong>
            <span class="badge" style="background:rgba(255,255,255,0.16);color:#fde047;border:1px solid #fde047;">Salute Controllo Interno: ${data.health_score} / 100</span>
          </div>
          <p style="margin:0;font-size:0.9rem;line-height:1.6;color:#f1f5f9;">${esc(p.diagnosi_executive || '')}</p>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">🚦 Cruscotto Controllo Interno di Gestione (5 Aree di Rischio)</h3></div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
            ${(data.semafori || []).map((s) => `
              <div style="${semBg[s.stato] || semBg.giallo}border-radius:10px;padding:10px 12px;font-size:0.83rem;">
                <strong>${s.stato === 'verde' ? '🟢' : (s.stato === 'rosso' ? '🔴' : '🟡')} ${esc(s.area)}</strong>
                <div style="margin-top:4px;color:#334155;">${esc(s.nota)}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">⚖️ Analisi SWOT &amp; Azioni Correttive del Controllo Interno</h3></div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-bottom:14px;font-size:0.83rem;">
            <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:10px;"><strong style="color:#166534;">Forza (S)</strong><div style="margin-top:4px;">${esc(sw.s || '—')}</div></div>
            <div style="background:#fef2f2;border:1px solid #fca5a5;border-radius:10px;padding:10px;"><strong style="color:#991b1b;">Debolezze (W)</strong><div style="margin-top:4px;">${esc(sw.w || '—')}</div></div>
            <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:10px;"><strong style="color:#1e40af;">Opportunità (O)</strong><div style="margin-top:4px;">${esc(sw.o || '—')}</div></div>
            <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:10px;"><strong style="color:#92400e;">Minacce (T)</strong><div style="margin-top:4px;">${esc(sw.t || '—')}</div></div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Area Controllo</th><th>Criticità Rilevata</th><th>Azione Correttiva</th><th>KPI Monitoraggio</th></tr></thead>
              <tbody>
                ${(p.azioni_controllo_interno || []).map((a) => `<tr><td><strong>${esc(a.area)}</strong></td><td>${esc(a.criticita)}</td><td>${esc(a.azione_correttiva)}</td><td style="font-weight:700;color:#1e3a8a;">${esc(a.kpi_monitoraggio)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">🗺️ Piano Strategico Triennale (${Number(data.anno) + 1} – ${Number(data.anno) + 3})</h3>
            <span class="badge badge-ok">${esc(data.obiettivo)}</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Anno</th><th>Focus Strategico</th><th>Target Ricavi</th><th>Target ROS</th><th>Azione Chiave Management</th></tr></thead>
              <tbody>
                ${(p.piano_triennale || []).map((t) => `<tr><td><strong>${esc(t.anno)}</strong></td><td>${esc(t.focus)}</td><td style="color:#15803d;font-weight:800;">${esc(t.target_ricavi_delta)}</td><td><strong>${esc(t.target_ros)}</strong></td><td>${esc(t.azione_chiave)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
          ${tc ? `
            <div style="margin-top:12px;background:#eef2ff;border:1.5px solid #c7d2fe;border-radius:10px;padding:11px 13px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <div style="font-size:0.84rem;color:#312e81;">
                <strong>📐 Proposta Target Co.An. / Break-Even (Human-in-the-Loop):</strong>
                Costi Fissi <strong>${eur(tc.cf_target)}</strong> · Prezzo <strong>${eur(tc.prezzo_target)}</strong> · Costo Var. <strong>${eur(tc.cv_target)}</strong><br/>
                <span style="font-size:0.8rem;">${esc(tc.motivazione || '')}</span>
              </div>
              <button class="btn btn-primary btn-sm" id="btn-apply-coan-target">✅ Applica Target al Break-Even (Co.An.)</button>
            </div>
          ` : ''}
        </div>
      `;

      const applyBtn = $('btn-apply-coan-target');
      if (applyBtn && tc) {
        applyBtn.onclick = () => {
          if ($('bep-cf')) $('bep-cf').value = tc.cf_target;
          if ($('bep-p')) $('bep-p').value = tc.prezzo_target;
          if ($('bep-cv')) $('bep-cv').value = tc.cv_target;
          renderBreakEven();
          state.activeTab = 'coan';
          document.querySelectorAll('#main-tabs .tab-btn').forEach((x) => x.classList.toggle('active', x.dataset.tab === 'coan'));
          document.querySelectorAll('#view-app .tab-panel').forEach((pan) => pan.classList.toggle('hidden', pan.id !== 'tab-coan'));
          toast('✅ Target strategici applicati al simulatore Break-Even (Co.An.)!', 'ok');
        };
      }
    }

    function downloadStrategyDoc() {
      if (!lastStrategyReport) return;
      const d = lastStrategyReport;
      const p = d.piano || {};
      const sw = p.swot || {};
      const safe = String(d.azienda || 'Bilancio').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 42);
      const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="it"><head><meta charset="UTF-8" /><style>body{font-family:Georgia,serif;margin:24px;color:#0f172a;line-height:1.55;}h1{color:#1e3a8a;border-bottom:2px solid #1e3a8a;padding-bottom:6px;}h2{color:#0f766e;margin-top:16px;}table{width:100%;border-collapse:collapse;margin:8px 0;}th,td{border:1px solid #333;padding:6px 8px;text-align:left;}th{background:#e2e8f0;}</style></head><body>
        <h1>Relazione Pianificazione Strategica &amp; Controllo Interno di Gestione</h1>
        <p><strong>Azienda:</strong> ${esc(d.azienda)} · <strong>Anno Base:</strong> ${esc(d.anno)} · <strong>Obiettivo:</strong> ${esc(d.obiettivo)} · <strong>Indice Salute:</strong> ${d.health_score}/100</p>
        <h2>1. Diagnosi Executive</h2><p>${esc(p.diagnosi_executive || '')}</p>
        <h2>2. Cruscotto Controllo Interno (5 Semafori)</h2><ul>${(d.semafori || []).map((s) => `<li><strong>${esc(s.area)} [${esc(s.stato).toUpperCase()}]:</strong> ${esc(s.nota)}</li>`).join('')}</ul>
        <h2>3. Analisi SWOT</h2><table><tr><th>Forza (S)</th><td>${esc(sw.s)}</td></tr><tr><th>Debolezze (W)</th><td>${esc(sw.w)}</td></tr><tr><th>Opportunità (O)</th><td>${esc(sw.o)}</td></tr><tr><th>Minacce (T)</th><td>${esc(sw.t)}</td></tr></table>
        <h2>4. Azioni Correttive del Controllo Interno</h2><table><thead><tr><th>Area</th><th>Criticità</th><th>Azione Correttiva</th><th>KPI</th></tr></thead><tbody>${(p.azioni_controllo_interno || []).map((a) => `<tr><td>${esc(a.area)}</td><td>${esc(a.criticita)}</td><td>${esc(a.azione_correttiva)}</td><td>${esc(a.kpi_monitoraggio)}</td></tr>`).join('')}</tbody></table>
        <h2>5. Piano Strategico Triennale</h2><table><thead><tr><th>Anno</th><th>Focus</th><th>Target Ricavi</th><th>Target ROS</th><th>Azione Chiave</th></tr></thead><tbody>${(p.piano_triennale || []).map((t) => `<tr><td>${esc(t.anno)}</td><td>${esc(t.focus)}</td><td>${esc(t.target_ricavi_delta)}</td><td>${esc(t.target_ros)}</td><td>${esc(t.azione_chiave)}</td></tr>`).join('')}</tbody></table>
      </body></html>`;
      const blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `Relazione_Strategica_CFO_${safe}_${d.anno}.doc`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    if ($('btn-run-strategy-agent')) $('btn-run-strategy-agent').onclick = runStrategyAgent;
    if ($('btn-strategy-doc')) $('btn-strategy-doc').onclick = downloadStrategyDoc;
    ['wi-ric', 'wi-cv', 'wi-cf'].forEach((id) => { if ($(id)) $(id).addEventListener('input', updateWhatIf); });
    if ($('btn-wi-reset')) {
      $('btn-wi-reset').onclick = () => {
        if ($('wi-ric')) $('wi-ric').value = 0;
        if ($('wi-cv')) $('wi-cv').value = 0;
        if ($('wi-cf')) $('wi-cf').value = 0;
        updateWhatIf();
      };
    }
    updateWhatIf();

    try {
      const qs = new URLSearchParams(window.location.search);
      const qCls = (qs.get('classe') || '').trim().toUpperCase();
      const qStu = (qs.get('studente') || '').trim().toUpperCase();
      const qAnno = (qs.get('anno') || '').trim();
      if (qCls && qStu) {
        state.codiceClasse = qCls;
        state.codiceStudente = qStu;
        if (qAnno && ['2026', '2027', 'TUTTI'].includes(qAnno)) {
          state.selectedAnno = qAnno;
          $('sel-anno').value = qAnno;
        }
        $('inp-classe').value = qCls;
        $('inp-studente').value = qStu;
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ codiceClasse: qCls, codiceStudente: qStu }));
        if (window.history && window.history.replaceState) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
        await loadWorkspace();
        updateWhatIf();
        return;
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s.codiceClasse && s.codiceStudente) {
          state.codiceClasse = s.codiceClasse;
          state.codiceStudente = s.codiceStudente;
          $('inp-classe').value = s.codiceClasse;
          $('inp-studente').value = s.codiceStudente;
          await loadWorkspace();
          updateWhatIf();
          return;
        }
      }
    } catch (_) {}
    showView('view-auth');
  }

  document.addEventListener('DOMContentLoaded', init);
})();

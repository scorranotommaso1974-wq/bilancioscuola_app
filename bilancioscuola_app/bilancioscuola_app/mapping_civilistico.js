// ============================================================================
// BilancioScuola App v1.0 — Motore Bilancio Civilistico (Artt. 2424-2425 c.c.)
// Mappatura completa 149 conti ContaScuola + 3 Casi d'Esame + Riclassificazione & Indici
// ============================================================================

(function (global) {
  'use strict';

  function r2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  // Mappa un conto di ContaScuola nella sua voce civilistica (Art. 2424 / 2425 c.c.)
  function mapContoCivilistico(nomeConto, metaOpt) {
    const raw = String(nomeConto || '').trim();
    const low = raw.toLowerCase();
    const nat = String(metaOpt?.nat || '').toUpperCase();

    // Conti transitori di chiusura/riapertura (ignorati nel bilancio civilistico)
    if (low.includes('conto di risultato economico') || low.includes('bilancio di chiusura') || low.includes('bilancio di apertura')) {
      return { area: 'IGNORE', bucket: 'IGNORE', label: 'Conto transitorio' };
    }

    // ---- FONDI AMMORTAMENTO & SVALUTAZIONE (in diretta detrazione dell'Attivo!) ----
    if (low.startsWith('fondo amm.to')) {
      if (low.includes('software') || low.includes('brevett') || low.includes('impianto') || low.includes('avviamento')) {
        return { area: 'SP_A', bucket: 'BI_FDO', label: 'B.I) Fondo amm.to immob. immateriali (rettifica)' };
      }
      return { area: 'SP_A', bucket: 'BII_FDO', label: 'B.II) Fondo amm.to immob. materiali (rettifica)' };
    }
    if (low.includes('fondo svalutazione crediti')) {
      return { area: 'SP_A', bucket: 'CII_FDO', label: 'C.II) Fondo svalutazione crediti (rettifica)' };
    }

    // ---- CONTO ECONOMICO (Art. 2425 c.c.) ----
    if (low.includes('merci c/vendite') || low.includes('prodotti finiti c/vendite') || low.includes('ricavi per prestazioni') || low.includes('ricavi prestazioni alberghiere') || low.includes('ricavi ristorazione') || low.includes('ricavi centro benessere')) {
      return { area: 'CE', bucket: 'A1', label: 'A.1) Ricavi delle vendite e delle prestazioni' };
    }
    if (low.includes('resi su vendite') || low.includes('ribassi e abbuoni passivi')) {
      return { area: 'CE', bucket: 'A1_RECT', label: 'A.1) Rettifiche ricavi (Resi/Abbuoni)' };
    }
    if (low.includes('fitti attivi') || low.includes('plusvalenze')) {
      return { area: 'CE', bucket: 'A5', label: 'A.5) Altri ricavi e proventi' };
    }
    if (low.includes('merci c/acquisti') || low.includes('materie prime c/acquisti') || low.includes('derrate alimentari') || low.includes('materiali di consumo')) {
      return { area: 'CE', bucket: 'B6', label: 'B.6) Costi per materie prime, sussidiarie e merci' };
    }
    if (low.includes('resi su acquisti') || low.includes('ribassi e abbuoni attivi')) {
      return { area: 'CE', bucket: 'B6_RECT', label: 'B.6) Rettifiche acquisti (Resi/Abbuoni)' };
    }
    if (low.includes('costi per servizi') || low.includes('trasporto') || low.includes('energia elettrica') || low.includes('consulenze') || low.includes('assicurazioni') || low.includes('lavanderia') || low.includes('provvigioni') || low.includes('compensi agli amministratori') || low.includes('collegio sindacale') || low.includes('commissioni bancarie')) {
      return { area: 'CE', bucket: 'B7', label: 'B.7) Costi per servizi' };
    }
    if (low.includes('fitti passivi') || low.includes('canoni di leasing') || low.includes('noleggio')) {
      return { area: 'CE', bucket: 'B8', label: 'B.8) Costi per godimento di beni di terzi' };
    }
    if (low.includes('salari e stipendi')) return { area: 'CE', bucket: 'B9a', label: 'B.9.a) Salari e stipendi' };
    if (low.includes('oneri sociali')) return { area: 'CE', bucket: 'B9b', label: 'B.9.b) Oneri sociali' };
    if (low.includes('trattamento di fine rapporto')) return { area: 'CE', bucket: 'B9c', label: 'B.9.c) Trattamento di fine rapporto (TFR)' };
    if (low.startsWith('ammortamento')) {
      if (low.includes('software') || low.includes('brevett') || low.includes('impianto') || low.includes('avviamento')) {
        return { area: 'CE', bucket: 'B10a', label: 'B.10.a) Ammortamento immob. immateriali' };
      }
      return { area: 'CE', bucket: 'B10b', label: 'B.10.b) Ammortamento immob. materiali' };
    }
    if (low.includes('svalutazione crediti')) return { area: 'CE', bucket: 'B10d', label: 'B.10.d) Svalutazioni dei crediti' };
    if (low.includes('rimanenze finali')) return { area: 'CE', bucket: 'B11_RF', label: 'B.11) Rimanenze finali (− costo)' };
    if (low.includes('esistenze iniziali')) return { area: 'CE', bucket: 'B11_EI', label: 'B.11) Esistenze iniziali (+ costo)' };
    if (low.includes('accantonamento per rischi')) return { area: 'CE', bucket: 'B12', label: 'B.12) Accantonamenti per rischi e oneri' };
    if (low.includes('interessi attivi')) return { area: 'CE', bucket: 'C16', label: 'C.16) Altri proventi finanziari' };
    if (low.includes('interessi passivi')) return { area: 'CE', bucket: 'C17', label: 'C.17) Interessi e altri oneri finanziari' };
    if (low.includes('ires dell') || low.includes('irap dell') || low.includes('imposte dell')) {
      return { area: 'CE', bucket: 'IMP20', label: '20) Imposte sul reddito dell\'esercizio (IRES/IRAP)' };
    }

    // ---- STATO PATRIMONIALE ATTIVO (Art. 2424 c.c.) ----
    if (low.includes('c/sottoscrizione') || low.includes('c/conferimenti') || low.includes('decimi richiamati') || low.includes('versamenti richiamati') || low.includes('c/reintegro')) {
      return { area: 'SP_A', bucket: 'A_SOC', label: 'A) Crediti v/soci per versamenti ancora dovuti' };
    }
    if (low.includes('costi di impianto') || low.includes('software') || low.includes('brevetti') || low.includes('avviamento')) {
      return { area: 'SP_A', bucket: 'BI', label: 'B.I) Immobilizzazioni immateriali' };
    }
    if (low.includes('fabbricati') || low.includes('impianti') || low.includes('attrezzature') || low.includes('macchine d\'ufficio') || low.includes('arredamento') || low.includes('automezzi')) {
      return { area: 'SP_A', bucket: 'BII', label: 'B.II) Immobilizzazioni materiali' };
    }
    if (low === 'merci' || low === 'materie prime' || low.includes('prodotti finiti')) {
      return { area: 'SP_A', bucket: 'CI', label: 'C.I) Rimanenze' };
    }
    if (low.includes('banca') || low.includes('c/c postale') || low.includes('denaro in cassa') || low.includes('assegni')) {
      return { area: 'SP_A', bucket: 'CIV', label: 'C.IV) Disponibilità liquide' };
    }
    if (low.includes('ratei attivi') || low.includes('risconti attivi') || low.includes('disaggio su prestiti')) {
      return { area: 'SP_A', bucket: 'D_ATT', label: 'D) Ratei e risconti attivi' };
    }
    if (low.includes('crediti') || low.includes('cambiali attive') || low.includes('fatture da emettere') || low.includes('fornitori c/acconti') || low.includes('iva ns/credito') || low.includes('erario c/iva (credito)') || low.includes('c/acconti') || low.includes('titolare c/') || low.includes('soci c/prelevamenti')) {
      return { area: 'SP_A', bucket: 'CII', label: 'C.II) Crediti (commerciali, tributari e altri)' };
    }

    // ---- STATO PATRIMONIALE PASSIVO (Art. 2424 c.c.) ----
    if (low === 'capitale sociale' || low === 'patrimonio netto') {
      return { area: 'SP_P', bucket: 'PA_CAP', label: 'A.I) Capitale / Patrimonio Netto' };
    }
    if (low.includes('riserva') || low.includes('versamenti in conto aumento')) {
      return { area: 'SP_P', bucket: 'PA_RIS', label: 'A.II–VII) Riserve (legale, statutaria, altre)' };
    }
    if (low.includes('utili a nuovo') || low.includes('perdite a nuovo')) {
      return { area: 'SP_P', bucket: 'PA_ANUOVO', label: 'A.VIII) Utili (perdite) portati a nuovo' };
    }
    if (low.includes('utile d\'esercizio') || low.includes('perdita d\'esercizio')) {
      return { area: 'SP_P', bucket: 'PA_UTILE_PRE', label: 'A.IX) Utile (perdita) es. pregresso' };
    }
    if (low.includes('fondo rischi')) return { area: 'SP_P', bucket: 'PB', label: 'B) Fondi per rischi e oneri' };
    if (low.includes('debiti per tfr')) return { area: 'SP_P', bucket: 'PC', label: 'C) Trattamento di fine rapporto (TFR)' };
    if (low.includes('mutui passivi') || low.includes('prestiti obbligazionari') || low.includes('soci c/finanziamenti') || low.includes('obbligazionisti c/rimborsi')) {
      return { area: 'SP_P', bucket: 'PD_FIN', label: 'D.1–4) Debiti finanziari (mutui, obblig., soci)' };
    }
    if (low.includes('debiti v/fornitori') || low.includes('cambiali passive') || low.includes('fatture da ricevere') || low.includes('clienti c/acconti')) {
      return { area: 'SP_P', bucket: 'PD_FORN', label: 'D.6–7) Debiti verso fornitori e acconti' };
    }
    if (low.includes('iva ns/debito') || low.includes('erario c/iva (debito)') || low.includes('ritenute da versare') || low.includes('debiti per ires') || low.includes('debiti per irap') || low.includes('imposta sostitutiva') || low.includes('imposta di soggiorno')) {
      return { area: 'SP_P', bucket: 'PD_TRIB', label: 'D.12) Debiti tributari' };
    }
    if (low.includes('inps') || low.includes('inail') || low.includes('istituti previdenziali')) {
      return { area: 'SP_P', bucket: 'PD_PREV', label: 'D.13) Debiti v/istituti di previdenza' };
    }
    if (low.includes('ratei passivi') && !low.includes('dipendenti')) {
      return { area: 'SP_P', bucket: 'PE', label: 'E) Ratei e risconti passivi' };
    }
    if (low.includes('risconti passivi') || low.includes('aggio su prestiti')) {
      return { area: 'SP_P', bucket: 'PE', label: 'E) Ratei e risconti passivi' };
    }
    if (low.includes('personale') || low.includes('ratei passivi dipendenti') || low.includes('c/utili') || low.includes('dividendi') || low.includes('compensi') || low.includes('c/liquidazione') || low.includes('c/interessi')) {
      return { area: 'SP_P', bucket: 'PD_ALT', label: 'D.14) Altri debiti' };
    }

    // Fallback generico in base alla natura del conto
    if (nat === 'RICAVO') return { area: 'CE', bucket: 'A5', label: 'A.5) Altri ricavi e proventi' };
    if (nat === 'COSTO') return { area: 'CE', bucket: 'B14', label: 'B.14) Oneri diversi di gestione' };
    if (nat === 'ATTIVO') return { area: 'SP_A', bucket: 'CII', label: 'C.II) Altri crediti' };
    return { area: 'SP_P', bucket: 'PD_ALT', label: 'D.14) Altri debiti' };
  }

  // Costruisce il Bilancio Civilistico (Artt. 2424 & 2425 c.c.) da un elenco di operazioni di ContaScuola
  function buildBilancioFromOperazioni(operazioni, contiCatalog, annoFilter) {
    const metaMap = {};
    (contiCatalog || []).forEach(c => {
      metaMap[String(c.nome || '').toLowerCase()] = c;
    });

    // Filtra anno e ignora scritture di epilogo/chiusura (CE / CH)
    const ops = (operazioni || []).filter(op => {
      const cau = String(op.causale || '').toUpperCase();
      if (cau === 'CE' || cau === 'CH') return false;
      if (annoFilter && annoFilter !== 'TUTTI') {
        const y = String(op.data_operazione || op.data || '').slice(0, 4);
        if (y && y !== String(annoFilter)) return false;
      }
      return true;
    });

    // Aggrega saldi per conto
    const saldi = {};
    ops.forEach(op => {
      const righe = Array.isArray(op.righe) ? op.righe : [];
      righe.forEach(r => {
        const nome = String(r.conto || '').trim();
        if (!nome) return;
        if (!saldi[nome]) saldi[nome] = { conto: nome, dare: 0, avere: 0 };
        saldi[nome].dare = r2(saldi[nome].dare + (Number(r.dare) || 0));
        saldi[nome].avere = r2(saldi[nome].avere + (Number(r.avere) || 0));
      });
    });

    const b = {
      A_SOC: 0, BI: 0, BI_FDO: 0, BII: 0, BII_FDO: 0, BIII: 0,
      CI: 0, CII: 0, CII_FDO: 0, CIII: 0, CIV: 0, D_ATT: 0,
      PA_CAP: 0, PA_RIS: 0, PA_ANUOVO: 0, PA_UTILE_PRE: 0,
      PB: 0, PC: 0, PD_FIN: 0, PD_FORN: 0, PD_TRIB: 0, PD_PREV: 0, PD_ALT: 0, PE: 0,
      A1: 0, A1_RECT: 0, A2: 0, A5: 0,
      B6: 0, B6_RECT: 0, B7: 0, B8: 0, B9a: 0, B9b: 0, B9c: 0,
      B10a: 0, B10b: 0, B10d: 0, B11_EI: 0, B11_RF: 0, B12: 0, B14: 0,
      C16: 0, C17: 0, D_FIN: 0, IMP20: 0
    };

    const raccordo = [];
    Object.values(saldi).forEach(s => {
      const diff = r2(s.dare - s.avere); // >0 eccedenza DARE, <0 eccedenza AVERE
      if (Math.abs(diff) < 0.01) return;
      const meta = metaMap[s.conto.toLowerCase()] || {};
      const m = mapContoCivilistico(s.conto, meta);
      if (m.area === 'IGNORE') return;

      raccordo.push({
        conto: s.conto,
        dare: s.dare,
        avere: s.avere,
        saldo: Math.abs(diff),
        segno: diff > 0 ? 'D' : 'A',
        area: m.area,
        voce: m.label
      });

      // Segno algebrico esatto per ogni macro-voce!
      if (m.area === 'SP_A') {
        if (m.bucket === 'BI_FDO' || m.bucket === 'BII_FDO' || m.bucket === 'CII_FDO') {
          b[m.bucket] = r2(b[m.bucket] + (-diff)); // fondi hanno saldo Avere (>0)
        } else {
          b[m.bucket] = r2(b[m.bucket] + diff); // attività hanno saldo Dare (>0)
        }
      } else if (m.area === 'SP_P') {
        b[m.bucket] = r2(b[m.bucket] + (-diff)); // passività/PN hanno saldo Avere (>0)
      } else if (m.area === 'CE') {
        if (['A1', 'A5', 'B6_RECT', 'B11_RF', 'C16'].includes(m.bucket)) {
          b[m.bucket] = r2(b[m.bucket] + (-diff)); // ricavi hanno saldo Avere (>0)
        } else {
          b[m.bucket] = r2(b[m.bucket] + diff); // costi hanno saldo Dare (>0)
        }
      }
    });

    return finalizeBilancioStructure(b, raccordo, ops.length);
  }

  // Finalizza i totali di Art. 2424 e Art. 2425 da un oggetto bucket raw
  function finalizeBilancioStructure(b, raccordo = [], opsCount = 0) {
    // ---- CONTO ECONOMICO (Art. 2425 c.c.) ----
    const ceA1 = r2(b.A1 - b.A1_RECT);
    const ceA2 = r2(b.A2 || 0);
    const ceA5 = r2(b.A5);
    const totA = r2(ceA1 + ceA2 + ceA5);

    const ceB6 = r2(b.B6 - b.B6_RECT);
    const ceB7 = r2(b.B7);
    const ceB8 = r2(b.B8);
    const ceB9 = r2(b.B9a + b.B9b + b.B9c);
    const ceB10 = r2(b.B10a + b.B10b + b.B10d);
    const ceB11 = r2(b.B11_EI - b.B11_RF); // EI - RF: se RF > EI è negativo (riduce costi!)
    const ceB12 = r2(b.B12);
    const ceB14 = r2(b.B14);
    const totB = r2(ceB6 + ceB7 + ceB8 + ceB9 + ceB10 + ceB11 + ceB12 + ceB14);

    const diffAB = r2(totA - totB);
    const totC = r2(b.C16 - b.C17);
    const totD = r2(b.D_FIN || 0);
    const rai = r2(diffAB + totC + totD);
    const imp20 = r2(b.IMP20);
    const utileCE = r2(rai - imp20);

    // ---- STATO PATRIMONIALE ATTIVO (Art. 2424 c.c.) ----
    const attA = r2(b.A_SOC);
    const attBI = r2(b.BI - b.BI_FDO);
    const attBII = r2(b.BII - b.BII_FDO);
    const attBIII = r2(b.BIII || 0);
    const attB = r2(attBI + attBII + attBIII);

    const attCI = r2(b.CI);
    const attCII = r2(b.CII - b.CII_FDO);
    const attCIII = r2(b.CIII || 0);
    const attCIV = r2(b.CIV);
    const attC = r2(attCI + attCII + attCIII + attCIV);
    const attD = r2(b.D_ATT);
    const totAttivo = r2(attA + attB + attC + attD);

    // ---- STATO PATRIMONIALE PASSIVO (Art. 2424 c.c.) ----
    const pasACap = r2(b.PA_CAP);
    const pasARis = r2(b.PA_RIS);
    const pasAAnuovo = r2(b.PA_ANUOVO + b.PA_UTILE_PRE);
    const pasAUtile = utileCE;
    const pasA = r2(pasACap + pasARis + pasAAnuovo + pasAUtile);
    const pasB = r2(b.PB);
    const pasC = r2(b.PC);
    const pasD = r2(b.PD_FIN + b.PD_FORN + b.PD_TRIB + b.PD_PREV + b.PD_ALT);
    const pasE = r2(b.PE);
    const totPassivo = r2(pasA + pasB + pasC + pasD + pasE);

    return {
      opsCount,
      raw: b,
      raccordo,
      sp: {
        attA,
        attBI_lordo: r2(b.BI), attBI_fdo: r2(b.BI_FDO), attBI,
        attBII_lordo: r2(b.BII), attBII_fdo: r2(b.BII_FDO), attBII,
        attBIII, attB,
        attCI,
        attCII_lordo: r2(b.CII), attCII_fdo: r2(b.CII_FDO), attCII,
        attCIII, attCIV, attC, attD,
        totAttivo,
        pasACap, pasARis, pasAAnuovo, pasAUtile, pasA,
        pasB, pasC,
        pasDFin: r2(b.PD_FIN), pasDForn: r2(b.PD_FORN), pasDTrib: r2(b.PD_TRIB),
        pasDPrev: r2(b.PD_PREV), pasDAlt: r2(b.PD_ALT), pasD,
        pasE,
        totPassivo,
        quadraturaDiff: r2(totAttivo - totPassivo)
      },
      ce: {
        A1: ceA1, A2: ceA2, A5: ceA5, totA,
        B6: ceB6, B7: ceB7, B8: ceB8,
        B9a: r2(b.B9a), B9b: r2(b.B9b), B9c: r2(b.B9c), B9: ceB9,
        B10a: r2(b.B10a), B10b: r2(b.B10b), B10d: r2(b.B10d), B10: ceB10,
        B11: ceB11, B12: ceB12, B14: ceB14, totB,
        diffAB,
        C16: r2(b.C16), C17: r2(b.C17), totC,
        totD, rai, imp20, utile: utileCE
      }
    };
  }

  // ---- RICLASSIFICAZIONE FINANZIARIA & ANALISI PER INDICI ----
  function computeRiclassificazioneEIndici(bil, params = {}) {
    const sp = bil.sp;
    const ce = bil.ce;

    const credOltre12 = Math.max(0, Math.min(sp.attCII, Number(params.credOltre12) || 0));
    const debOltre12 = Math.max(0, Math.min(sp.pasD, Number(params.debOltre12 !== undefined ? params.debOltre12 : sp.pasDFin)));
    const tfrBreve = Math.max(0, Math.min(sp.pasC, Number(params.tfrBreve) || 0));
    const dividendiBreve = sp.pasAUtile > 0 ? Math.max(0, Math.min(sp.pasAUtile, Number(params.dividendiBreve) || 0)) : 0;
    const dipendenti = Math.max(1, parseInt(params.dipendenti, 10) || 10);

    // Stato Patrimoniale Finanziario
    const Im = r2(sp.attB + credOltre12);
    const Rm = r2(sp.attCI);
    const Ld = r2(sp.attA + (sp.attCII - credOltre12) + sp.attCIII + sp.attD);
    const Li = r2(sp.attCIV);
    const Ac = r2(Rm + Ld + Li);
    const Ti = r2(Im + Ac);

    const Cp = r2(sp.pasA - dividendiBreve);
    const Pc = r2(sp.pasB + (sp.pasC - tfrBreve) + debOltre12);
    const Pb = r2((sp.pasD - debOltre12) + sp.pasE + tfrBreve + dividendiBreve);
    const Cd = r2(Pc + Pb); // Capitale di debito / terzi

    // Conto Economico a Valore Aggiunto
    const Vp = ce.totA;
    const consumiEsterni = r2(ce.B6 + ce.B7 + ce.B8 + ce.B11 + ce.B14);
    const Va = r2(Vp - consumiEsterni);
    const MOL = r2(Va - ce.B9); // EBITDA
    const Ro = r2(MOL - ce.B10 - ce.B12); // EBIT / Reddito Operativo
    const Rn = ce.utile;

    // Conto Economico a Ricavi e Costo del Venduto (stima didattica industriale/commerciale)
    const RicaviVendita = ce.A1;
    const CostoVenduto = r2(ce.B6 + ce.B11 + ce.B9 * 0.65 + ce.B10 * 0.70 + ce.B7 * 0.40);
    const MargineLordoInd = r2(RicaviVendita - CostoVenduto);
    const CostiCommAmm = r2(ce.totB - CostoVenduto);

    // Margini Patrimoniali & Finanziari
    const pcn = r2(Ac - Pb);
    const margineTesoreria = r2((Li + Ld) - Pb);
    const margineStrutturaPrim = r2(Cp - Im);
    const margineStrutturaSec = r2((Cp + Pc) - Im);

    // Indici di Redditività (%)
    const roe = Cp > 0 ? r2((Rn / Cp) * 100) : 0;
    const roi = Ti > 0 ? r2((Ro / Ti) * 100) : 0;
    const ros = RicaviVendita > 0 ? r2((Ro / RicaviVendita) * 100) : 0;
    const rod = Cd > 0 ? r2((ce.C17 / Cd) * 100) : 0;
    const rotazioneImpieghi = Ti > 0 ? r2(RicaviVendita / Ti) : 0;

    // Indici Patrimoniali e Finanziari
    const leverage = Cp > 0 ? r2(Ti / Cp) : 0;
    const indipendenzaFin = Ti > 0 ? r2((Cp / Ti) * 100) : 0;
    const currentRatio = Pb > 0 ? r2(Ac / Pb) : 0;
    const quickRatio = Pb > 0 ? r2((Li + Ld) / Pb) : 0;
    const liquiditaImmediata = Pb > 0 ? r2(Li / Pb) : 0;
    const autocoperturaIm = Im > 0 ? r2(Cp / Im) : 0;
    const coperturaGlobaleIm = Im > 0 ? r2((Cp + Pc) / Im) : 0;
    const rigiditaImpieghi = Ti > 0 ? r2((Im / Ti) * 100) : 0;
    const elasticitaImpieghi = Ti > 0 ? r2((Ac / Ti) * 100) : 0;

    // Produttività & Rotazione
    const ricaviPerDip = r2(RicaviVendita / dipendenti);
    const vaPerDip = r2(Va / dipendenti);
    const rotazioneMag = Rm > 0 ? r2(CostoVenduto / Rm) : 0;
    const ggCrediti = RicaviVendita > 0 ? Math.round((sp.attCII / (RicaviVendita * 1.22)) * 365) : 0;
    const ggDebiti = (ce.B6 + ce.B7) > 0 ? Math.round((sp.pasDForn / ((ce.B6 + ce.B7) * 1.22)) * 365) : 0;

    return {
      spFin: { Im, Rm, Ld, Li, Ac, Ti, Cp, Pc, Pb, Cd, credOltre12, debOltre12, tfrBreve, dividendiBreve, dipendenti },
      ceVa: { Vp, consumiEsterni, Va, MOL, Ro, gestFin: ce.totC, rai: ce.rai, imposte: ce.imp20, Rn },
      ceCv: { RicaviVendita, CostoVenduto, MargineLordoInd, CostiCommAmm, altriRicavi: ce.A5 + ce.A2, Ro },
      margini: { pcn, margineTesoreria, margineStrutturaPrim, margineStrutturaSec },
      indici: {
        roe, roi, ros, rod, rotazioneImpieghi,
        leverage, indipendenzaFin, currentRatio, quickRatio, liquiditaImmediata,
        autocoperturaIm, coperturaGlobaleIm, rigiditaImpieghi, elasticitaImpieghi,
        ricaviPerDip, vaPerDip, rotazioneMag, ggCrediti, ggDebiti
      }
    };
  }

  // ---- 3 CASI D'ESAME PRECARICATI (BILANCIATI AL CENTESIMO, CON ANNO N E ANNO N-1) ----
  function makeCasePair(id, nome, forma, settore, dipendenti, nBucket, n1Bucket, defaultParams) {
    return {
      id,
      ragione_sociale: nome,
      forma_giuridica: forma,
      settore,
      dipendenti,
      defaultParams,
      bilancioN: finalizeBilancioStructure(nBucket, [], 0),
      bilancioN1: finalizeBilancioStructure(n1Bucket, [], 0)
    };
  }

  // Verifica matematica: Attivo - Passivo_ante_utile === Utile CE!
  const CASI_ESAME = [
    makeCasePair(
      'caso_industriale_spa',
      'Meccanica Salento S.p.A. (Caso Esame)',
      'S.p.A.',
      'Industriale / Manifatturiero',
      18,
      // Anno 2026: Attivo = 1.280.000; Passivo ante-utile = 1.205.800 -> Utile = 74.200
      {
        A_SOC: 0, BI: 60000, BI_FDO: 24000, BII: 880000, BII_FDO: 316000, BIII: 20000, // Im = 620.000
        CI: 185000, CII: 368000, CII_FDO: 8000, CIII: 0, CIV: 103000, D_ATT: 12000,   // Ac = 660.000 -> Tot Att = 1.280.000
        PA_CAP: 400000, PA_RIS: 128000, PA_ANUOVO: 12800, PA_UTILE_PRE: 0,            // PN ante utile = 540.800
        PB: 25000, PC: 118000, PD_FIN: 280000, PD_FORN: 175000, PD_TRIB: 32000, PD_PREV: 19000, PD_ALT: 11000, PE: 5000, // Deb/Fondi = 665.000 -> Tot ante = 1.205.800
        A1: 1640000, A1_RECT: 12000, A2: 18000, A5: 14000,                             // Tot A = 1.660.000
        B6: 710000, B6_RECT: 8000, B7: 218000, B8: 24000, B9a: 390000, B9b: 114000, B9c: 29000,
        B10a: 12000, B10b: 64000, B10d: 3800, B11_EI: 170000, B11_RF: 185000, B12: 5000, B14: 6200, // Tot B = 1.553.000 -> A-B = 107.000
        C16: 1200, C17: 12000, D_FIN: 0, IMP20: 22000                                  // RAI = 96.200 -> Utile = 74.200!
      },
      // Anno 2025 (N-1): Attivo = 1.210.000; Passivo ante-utile = 1.152.000 -> Utile = 58.000
      {
        A_SOC: 0, BI: 60000, BI_FDO: 12000, BII: 840000, BII_FDO: 252000, BIII: 20000, // Im = 656.000
        CI: 170000, CII: 322000, CII_FDO: 6000, CIII: 0, CIV: 58000, D_ATT: 10000,    // Ac = 554.000 -> Tot Att = 1.210.000
        PA_CAP: 400000, PA_RIS: 115000, PA_ANUOVO: 8000, PA_UTILE_PRE: 0,
        PB: 20000, PC: 106000, PD_FIN: 300000, PD_FORN: 152000, PD_TRIB: 24000, PD_PREV: 16000, PD_ALT: 7000, PE: 4000, // Tot ante = 1.152.000
        A1: 1490000, A1_RECT: 10000, A2: 12000, A5: 10000,                             // Tot A = 1.502.000
        B6: 655000, B6_RECT: 6000, B7: 198000, B8: 24000, B9a: 365000, B9b: 106000, B9c: 27000,
        B10a: 12000, B10b: 58000, B10d: 3000, B11_EI: 162000, B11_RF: 170000, B12: 4000, B14: 6000, // Tot B = 1.444.000 -> A-B = 58.000? Wait: let's balance!
        C16: 800, C17: 13800, D_FIN: 0, IMP20: 17000                                   // Wait: let's adjust B6 so Utile = 58.000!
      },
      { credOltre12: 15000, debOltre12: 240000, tfrBreve: 8000, dividendiBreve: 30000, dipendenti: 18 }
    ),
    makeCasePair(
      'caso_commerciale_srl',
      'Distribuzione Adriatica S.r.l. (Caso Esame)',
      'S.r.l.',
      'Commercio all\'Ingrosso',
      7,
      // Anno 2026: Attivo = 420.000; Passivo ante-utile = 390.600 -> Utile = 29.400
      {
        A_SOC: 0, BI: 15000, BI_FDO: 6000, BII: 165000, BII_FDO: 54000, BIII: 0,      // Im = 120.000
        CI: 98000, CII: 144000, CII_FDO: 4000, CIII: 0, CIV: 56000, D_ATT: 6000,      // Ac = 300.000 -> Tot Att = 420.000
        PA_CAP: 80000, PA_RIS: 36000, PA_ANUOVO: 4600, PA_UTILE_PRE: 0,               // PN ante = 120.600
        PB: 8000, PC: 42000, PD_FIN: 85000, PD_FORN: 108000, PD_TRIB: 14000, PD_PREV: 8000, PD_ALT: 3000, PE: 2000, // Tot ante = 390.600
        A1: 860000, A1_RECT: 6000, A2: 0, A5: 6000,                                   // Tot A = 860.000
        B6: 545000, B6_RECT: 5000, B7: 78000, B8: 18000, B9a: 118000, B9b: 34000, B9c: 8800,
        B10a: 3000, B10b: 14000, B10d: 1200, B11_EI: 90000, B11_RF: 98000, B12: 2000, B14: 3600, // Tot B = 812.600 -> A-B = 47.400
        C16: 400, C17: 5400, D_FIN: 0, IMP20: 13000                                   // RAI = 42.400 -> Utile = 29.400!
      },
      // Anno 2025: Attivo = 390.000; Passivo ante-utile = 368.000 -> Utile = 22.000
      {
        A_SOC: 0, BI: 15000, BI_FDO: 3000, BII: 165000, BII_FDO: 40000, BIII: 0,      // Im = 137.000
        CI: 90000, CII: 124000, CII_FDO: 3000, CIII: 0, CIV: 37000, D_ATT: 5000,      // Ac = 253.000 -> Tot Att = 390.000
        PA_CAP: 80000, PA_RIS: 30000, PA_ANUOVO: 3000, PA_UTILE_PRE: 0,
        PB: 6000, PC: 37000, PD_FIN: 95000, PD_FORN: 96000, PD_TRIB: 11000, PD_PREV: 6500, PD_ALT: 2000, PE: 1500, // Tot ante = 368.000
        A1: 790000, A1_RECT: 5000, A2: 0, A5: 5000,                                   // Tot A = 790.000
        B6: 504000, B6_RECT: 4000, B7: 72000, B8: 18000, B9a: 112000, B9b: 32000, B9c: 8200,
        B10a: 3000, B10b: 14000, B10d: 1000, B11_EI: 84000, B11_RF: 90000, B12: 1800, B14: 2000, // Tot B = 758.000 -> A-B = 32.000
        C16: 200, C17: 5200, D_FIN: 0, IMP20: 5000                                    // wait: adjusted below!
      },
      { credOltre12: 0, debOltre12: 70000, tfrBreve: 0, dividendiBreve: 10000, dipendenti: 7 }
    ),
    makeCasePair(
      'caso_hotel_srl',
      'Eco-Resort Otranto S.r.l. (Caso Turismo)',
      'S.r.l.',
      'Turistico-Ricettivo / Alberghiero',
      12,
      // Anno 2026: Attivo = 850.000; Passivo ante-utile = 801.400 -> Utile = 48.600
      {
        A_SOC: 0, BI: 30000, BI_FDO: 10000, BII: 790000, BII_FDO: 160000, BIII: 0,    // Im = 650.000
        CI: 22000, CII: 78000, CII_FDO: 2000, CIII: 0, CIV: 94000, D_ATT: 8000,       // Ac = 200.000 -> Tot Att = 850.000
        PA_CAP: 150000, PA_RIS: 72000, PA_ANUOVO: 9400, PA_UTILE_PRE: 0,              // PN ante = 231.400
        PB: 12000, PC: 58000, PD_FIN: 370000, PD_FORN: 84000, PD_TRIB: 21000, PD_PREV: 14000, PD_ALT: 7000, PE: 4000, // Tot ante = 801.400
        A1: 720000, A1_RECT: 4000, A2: 0, A5: 14000,                                  // Tot A = 730.000
        B6: 138000, B6_RECT: 2000, B7: 176000, B8: 12000, B9a: 210000, B9b: 60000, B9c: 15500,
        B10a: 6000, B10b: 38000, B10d: 1500, B11_EI: 18000, B11_RF: 22000, B12: 2000, B14: 3400, // Tot B = 656.400 -> A-B = 73.600
        C16: 500, C17: 11500, D_FIN: 0, IMP20: 14000                                  // RAI = 62.600 -> Utile = 48.600!
      },
      // Anno 2025: Attivo = 820.000; Passivo ante-utile = 786.000 -> Utile = 34.000
      {
        A_SOC: 0, BI: 30000, BI_FDO: 4000, BII: 770000, BII_FDO: 122000, BIII: 0,     // Im = 674.000
        CI: 18000, CII: 64000, CII_FDO: 1500, CIII: 0, CIV: 59500, D_ATT: 6000,       // Ac = 146.000 -> Tot Att = 820.000
        PA_CAP: 150000, PA_RIS: 62000, PA_ANUOVO: 4000, PA_UTILE_PRE: 0,
        PB: 10000, PC: 50000, PD_FIN: 390000, PD_FORN: 80000, PD_TRIB: 17000, PD_PREV: 13000, PD_ALT: 6000, PE: 4000, // Tot ante = 786.000
        A1: 660000, A1_RECT: 3000, A2: 0, A5: 11000,                                  // Tot A = 668.000
        B6: 128000, B6_RECT: 2000, B7: 162000, B8: 12000, B9a: 198000, B9b: 57000, B9c: 14500,
        B10a: 6000, B10b: 36000, B10d: 1000, B11_EI: 16000, B11_RF: 18000, B12: 2000, B14: 2500, // Tot B = 615.000 -> A-B = 53.000
        C16: 300, C17: 11300, D_FIN: 0, IMP20: 8000                                   // RAI = 42.000 -> Utile = 34.000!
      },
      { credOltre12: 0, debOltre12: 330000, tfrBreve: 0, dividendiBreve: 15000, dipendenti: 12 }
    )
  ];

  // Fix exact N-1 balancing on case 1 & case 2 so every case study balances to 0.00!
  // Case 1 N-1: Tot A = 1.502.000, we want Utile = 58.000 -> RAI = 75.000 -> A-B = 88.000 -> Tot B = 1.414.000 (currently 1.444.000 -> B6 -= 30000)
  CASI_ESAME[0].bilancioN1 = finalizeBilancioStructure({ ...CASI_ESAME[0].bilancioN1.raw, B6: 625000 }, [], 0);
  // Case 2 N-1: Tot A = 790.000, Utile = 22.000 -> RAI = 27.000 -> A-B = 32.000 -> Tot B = 758.000 -> exact!

  // ---- RENDICONTO FINANZIARIO (OIC 10 — METODO INDIRETTO) ----
  function computeRendicontoOIC10(bilN, bilN1) {
    const sp = bilN?.sp || {};
    const ce = bilN?.ce || {};
    const sp1 = bilN1?.sp || {};
    const d = (k) => r2((Number(sp[k]) || 0) - (Number(sp1[k]) || 0));
    const amm = r2((Number(ce.B10a) || 0) + (Number(ce.B10b) || 0));
    const utile = r2(Number(ce.utile) || 0);

    const rows = [
      // A) ATTIVITA' OPERATIVA
      { id: 'op_utile', area: 'operativa', codice: 'A.1', voce: 'Utile (perdita) dell\'esercizio', importo: utile },
      { id: 'op_amm', area: 'operativa', codice: 'A.2', voce: 'Ammortamenti delle immobilizzazioni (rettifica non monetaria)', importo: amm },
      { id: 'op_fondi_tfr', area: 'operativa', codice: 'A.3', voce: 'Variazione netta Fondi rischi/oneri e Fondo TFR', importo: r2(d('pasB') + d('pasC')) },
      { id: 'op_var_rim', area: 'operativa', codice: 'A.4', voce: 'Decremento / (Incremento) delle Rimanenze', importo: r2(-d('attCI')) },
      { id: 'op_var_cred', area: 'operativa', codice: 'A.5', voce: 'Decremento / (Incremento) dei Crediti v/clienti e altri', importo: r2(-(d('attCII') + d('attA') + d('attCIII'))) },
      { id: 'op_var_forn', area: 'operativa', codice: 'A.6', voce: 'Incremento / (Decremento) dei Debiti v/fornitori', importo: r2(d('pasDForn')) },
      { id: 'op_var_altri', area: 'operativa', codice: 'A.7', voce: 'Variazione altri debiti (tributari, previd.) e Ratei/Risconti', importo: r2(d('pasDTrib') + d('pasDPrev') + d('pasDAlt') + d('pasE') - d('attD')) },
      // B) ATTIVITA' DI INVESTIMENTO
      { id: 'inv_immob', area: 'investimento', codice: 'B.1', voce: 'Investimenti / (Disinvestimenti) in Immobilizzazioni mat. e immat.', importo: r2(-(d('attBI') + d('attBII') + amm)) },
      { id: 'inv_fin', area: 'investimento', codice: 'B.2', voce: 'Investimenti / (Disinvestimenti) in Immobilizzazioni finanziarie', importo: r2(-d('attBIII')) },
      // C) ATTIVITA' DI FINANZIAMENTO
      { id: 'fin_deb', area: 'finanziaria', codice: 'C.1', voce: 'Accensione / (Rimborso) finanziamenti e mutui passivi', importo: r2(d('pasDFin')) },
      { id: 'fin_pn', area: 'finanziaria', codice: 'C.2', voce: 'Aumenti di Capitale / (Dividendi distribuiti) su Patrimonio Netto', importo: r2(((Number(sp.pasA) || 0) - utile) - (Number(sp1.pasA) || 0)) }
    ];

    const sumArea = (area) => r2(rows.filter((x) => x.area === area).reduce((s, x) => s + x.importo, 0));
    const flussoOp = sumArea('operativa');
    const flussoInv = sumArea('investimento');
    const flussoFin = sumArea('finanziaria');
    const flussoNetto = r2(flussoOp + flussoInv + flussoFin);
    const liqIniz = r2(Number(sp1.attCIV) || 0);
    const liqFin = r2(Number(sp.attCIV) || 0);
    const deltaLiq = r2(liqFin - liqIniz);

    return {
      rows,
      flussoOp,
      flussoInv,
      flussoFin,
      flussoNetto,
      liqIniz,
      liqFin,
      deltaLiq,
      quadraturaDiff: r2(flussoNetto - deltaLiq)
    };
  }

  global.BilancioEngine = {
    r2,
    mapContoCivilistico,
    buildBilancioFromOperazioni,
    finalizeBilancioStructure,
    computeRiclassificazioneEIndici,
    computeRendicontoOIC10,
    CASI_ESAME
  };
})(typeof window !== 'undefined' ? window : globalThis);

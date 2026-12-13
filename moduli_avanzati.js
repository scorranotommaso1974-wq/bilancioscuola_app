/* ============================================================================
 * BilancioScuola App v1.1 — Moduli Avanzati
 * 1. Rendiconto Sociale e Ambientale (ESG / CSRD) con template settoriali
 * 2. Principi e Postulati del Bilancio Civilistico (Artt. 2423–2426 c.c., OIC 11)
 *    + Diagnostica Live sul Bilancio + Mini-Quiz Interattivo Esame di Stato
 * 3. Export CSV & Excel (.xls) del Bilancio completo
 * ============================================================================ */
(function (global) {
  'use strict';

  const ESG_BASE = [
    { id: 'e_ren', dim: 'E', cat: 'Energia & Clima', nome: 'Quota energia da fonti rinnovabili', um: '%', better: 'higher', ob: 60 },
    { id: 'e_co2', dim: 'E', cat: 'Energia & Clima', nome: 'Emissioni dirette e indirette (Scope 1+2)', um: 'tCO₂e', better: 'lower', ob: 25 },
    { id: 'e_rif', dim: 'E', cat: 'Economia Circolare', nome: 'Percentuale rifiuti avviati a riciclo/recupero', um: '%', better: 'higher', ob: 80 },
    { id: 's_form', dim: 'S', cat: 'Capitale Umano', nome: 'Ore medie di formazione per dipendente', um: 'h/dip', better: 'higher', ob: 24 },
    { id: 's_indet', dim: 'S', cat: 'Capitale Umano', nome: 'Contratti a tempo indeterminato sul totale', um: '%', better: 'higher', ob: 85 },
    { id: 's_inf', dim: 'S', cat: 'Salute & Sicurezza', nome: 'Infortuni sul lavoro registrati nell\'anno', um: 'n.', better: 'lower', ob: 0 },
    { id: 's_par', dim: 'S', cat: 'Inclusione', nome: 'Quota genere sottorappresentato in ruoli chiave', um: '%', better: 'higher', ob: 45 },
    { id: 'g_etico', dim: 'G', cat: 'Etica & Trasparenza', nome: 'Fornitori valutati con criteri ESG / Codice Etico', um: '%', better: 'higher', ob: 75 },
    { id: 'g_pag', dim: 'G', cat: 'Correttezza Commerciale', nome: 'Tempo medio pagamento fornitori locali', um: 'gg', better: 'lower', ob: 45 },
    { id: 'g_priv', dim: 'G', cat: 'Compliance & Privacy', nome: 'Violazioni GDPR / sanzioni ambientali o fiscali', um: 'n.', better: 'lower', ob: 0 }
  ];

  const ESG_SECTOR_EXTRA = {
    generale: [
      { id: 'e_pack', dim: 'E', cat: 'Economia Circolare', nome: 'Imballaggi riciclabili o riutilizzabili', um: '%', better: 'higher', ob: 85 },
      { id: 's_loc', dim: 'S', cat: 'Territorio', nome: 'Acquisti da fornitori del territorio regionale', um: '%', better: 'higher', ob: 50 }
    ],
    turismo: [
      { id: 'e_acqua', dim: 'E', cat: 'Risorse Idriche', nome: 'Consumo idrico medio per ospite/notte', um: 'litri', better: 'lower', ob: 180 },
      { id: 'e_plast', dim: 'E', cat: 'Plastic-Free', nome: 'Eliminazione plastica monouso in camere e sala', um: '%', better: 'higher', ob: 95 },
      { id: 's_km0', dim: 'S', cat: 'Filiera Locale', nome: 'Incidenza materie prime Km 0 nel ristorante', um: '%', better: 'higher', ob: 70 },
      { id: 's_stag', dim: 'S', cat: 'Occupazione', nome: 'Tasso di riassunzione del personale stagionale', um: '%', better: 'higher', ob: 80 }
    ],
    agricoltura: [
      { id: 'e_bio', dim: 'E', cat: 'Agricoltura Sostenibile', nome: 'Superficie coltivata a regime biologico / integrato', um: '%', better: 'higher', ob: 85 },
      { id: 'e_irr', dim: 'E', cat: 'Risorse Idriche', nome: 'Terreni con irrigazione a goccia / precisione', um: '%', better: 'higher', ob: 90 },
      { id: 's_fil', dim: 'S', cat: 'Filiera Corta', nome: 'Ricavi da vendita diretta e agriturismo a Km 0', um: '%', better: 'higher', ob: 65 },
      { id: 'g_tracc', dim: 'G', cat: 'Qualità & Tracciabilità', nome: 'Lotti agroalimentari con tracciabilità certificata', um: '%', better: 'higher', ob: 100 }
    ],
    industria: [
      { id: 'e_int', dim: 'E', cat: 'Efficienza Energetica', nome: 'Intensità energetica per € 1.000 di Valore Prod.', um: 'kWh', better: 'lower', ob: 120 },
      { id: 'e_scarti', dim: 'E', cat: 'Economia Circolare', nome: 'Scarti di lavorazione rigenerati nel ciclo produttivo', um: '%', better: 'higher', ob: 70 },
      { id: 's_iso', dim: 'S', cat: 'Salute & Sicurezza', nome: 'Addetti formati sicurezza avanzata (D.Lgs 81/08)', um: '%', better: 'higher', ob: 100 },
      { id: 'g_cert', dim: 'G', cat: 'Certificazioni', nome: 'Linee certificate ISO 9001 / ISO 14001', um: '%', better: 'higher', ob: 100 }
    ]
  };

  const ESG_CASE_SAMPLES = {
    caso_industriale_spa: {
      settore: 'industria',
      vals: {
        e_ren: [42, 30], e_co2: [38, 46], e_rif: [78, 70], e_int: [135, 152], e_scarti: [64, 52],
        s_form: [22, 16], s_indet: [89, 84], s_inf: [0, 1], s_par: [33, 28], s_iso: [100, 95],
        g_etico: [72, 55], g_pag: [48, 54], g_priv: [0, 0], g_cert: [100, 80]
      }
    },
    caso_commerciale_srl: {
      settore: 'generale',
      vals: {
        e_ren: [55, 38], e_co2: [18, 22], e_rif: [84, 76], e_pack: [82, 65],
        s_form: [18, 12], s_indet: [86, 80], s_inf: [0, 0], s_par: [43, 40], s_loc: [58, 49],
        g_etico: [65, 50], g_pag: [42, 48], g_priv: [0, 0]
      }
    },
    caso_hotel_srl: {
      settore: 'turismo',
      vals: {
        e_ren: [68, 50], e_co2: [21, 28], e_rif: [86, 78], e_acqua: [175, 205], e_plast: [94, 78],
        s_form: [26, 20], s_indet: [75, 68], s_inf: [0, 0], s_par: [50, 48], s_km0: [74, 62], s_stag: [85, 76],
        g_etico: [80, 68], g_pag: [38, 45], g_priv: [0, 0]
      }
    }
  };

  function buildEsgTemplate(settore = 'generale', caseId = null) {
    const sec = ESG_SECTOR_EXTRA[settore] ? settore : 'generale';
    const sample = caseId && ESG_CASE_SAMPLES[caseId] && ESG_CASE_SAMPLES[caseId].settore === sec
      ? ESG_CASE_SAMPLES[caseId].vals
      : {};
    return [...ESG_BASE, ...ESG_SECTOR_EXTRA[sec]].map((item) => {
      const pair = sample[item.id];
      return {
        ...item,
        valoreN: pair ? pair[0] : '',
        valoreN1: pair ? pair[1] : '',
        obiettivo: item.ob,
        note: ''
      };
    });
  }

  // ---- PRINCIPI E POSTULATI DEL BILANCIO CIVILISTICO ----
  const PRINCIPI_DATA = {
    piramide: [
      {
        livello: '1° Livello — Clausola Generale',
        norma: 'Art. 2423, co. 2–5 c.c.',
        titolo: 'Chiarezza, Veridicità e Correttezza (Quadro Fedele)',
        desc: 'Il bilancio deve essere redatto con chiarezza e rappresentare in modo veritiero e corretto la situazione patrimoniale, finanziaria e il risultato economico dell\'esercizio. Include il principio di rilevanza (co. 4) e l\'obbligo di informazioni complementari (co. 3) o deroga in casi eccezionali (co. 5).'
      },
      {
        livello: '2° Livello — Postulati di Redazione',
        norma: 'Art. 2423-bis c.c. & OIC 11',
        titolo: 'I 6 Principi Generali di Redazione',
        desc: 'Regole operative che guidano tutte le valutazioni di fine esercizio: prudenza, continuità aziendale, prevalenza della sostanza sulla forma, competenza economica, valutazione separata e costanza dei criteri.'
      },
      {
        livello: '3° Livello — Schemi & Criteri di Valutazione',
        norma: 'Artt. 2424, 2425, 2425-ter, 2426, 2427 c.c.',
        titolo: 'Struttura rigida dei prospetti e regole di stima',
        desc: 'Schemi obbligatori di Stato Patrimoniale, Conto Economico, Rendiconto Finanziario (OIC 10), Nota Integrativa e criteri specifici di valutazione (costo storico, ammortamenti, valore di realizzo, FIFO/LIFO/CMP).'
      },
      {
        livello: '4° Livello — Principi Contabili & Sostenibilità',
        norma: 'OIC · IAS/IFRS · Direttiva CSRD (ESG)',
        titolo: 'Integrazione tecnica e rendicontazione di sostenibilità',
        desc: 'I principi OIC interpretano e completano il Codice Civile per le imprese italiane; gli IAS/IFRS si applicano alle società quotate; la Direttiva CSRD / ESRS integra il bilancio con gli impatti ambientali, sociali e di governance (ESG).'
      }
    ],
    postulati: [
      {
        num: '1',
        nome: 'Prudenza',
        norma: 'Art. 2423-bis, n. 1, 2 e 4 c.c. · OIC 11',
        sintesi: 'Gli utili possono essere iscritti solo se effettivamente realizzati alla chiusura dell\'esercizio; al contrario, si deve tener conto di tutti i rischi e delle perdite di competenza, anche se conosciuti dopo la chiusura.',
        esempio: 'Se un cliente è in difficoltà finanziaria, si accantona un Fondo svalutazione crediti (B.10.d); se un immobile aumenta di valore di mercato, NON si iscrive una plusvalenza non realizzata.',
        controllo: 'Verifica la presenza del Fondo svalutazione crediti (a rettifica di C.II) e dei Fondi per rischi e oneri (Passivo B).'
      },
      {
        num: '2',
        nome: 'Continuità Aziendale (Going Concern)',
        norma: 'Art. 2423-bis, n. 1 c.c. · OIC 11',
        sintesi: 'La valutazione delle voci deve essere fatta nella prospettiva della continuazione dell\'attività aziendale (orizzonte di almeno 12 mesi), e non in ottica di liquidazione o cessione forzata.',
        esempio: 'Un macchinario industriale viene valutato al costo storico ammortizzato in base alla sua utilità futura, non al prezzo di realizzo come rottame.',
        controllo: 'Monitora equilibrio finanziario (PCN ≥ 0, Current Ratio ≥ 1), Patrimonio Netto positivo e flussi operativi OIC 10 sostenibili.'
      },
      {
        num: '3',
        nome: 'Prevalenza della Sostanza sulla Forma',
        norma: 'Art. 2423-bis, n. 1-bis c.c. · OIC 11',
        sintesi: 'La rilevazione e la presentazione delle voci vanno effettuate tenendo conto della sostanza economica dell\'operazione o del contratto, oltre la sua veste giuridica formale.',
        esempio: 'Nei contratti di vendita con obbligo di retrocessione a termine (pronti contro termine) il bene resta nell\'attivo del venditore perché la sostanza economica è un finanziamento garantito.',
        controllo: 'In Nota Integrativa vanno evidenziati i contratti di leasing finanziario (Art. 2427 n. 22) e la reale natura economica di crediti/debiti.'
      },
      {
        num: '4',
        nome: 'Competenza Economica',
        norma: 'Art. 2423-bis, n. 3 e 4 c.c. · OIC 11',
        sintesi: 'Si deve tener conto dei proventi e degli oneri di competenza dell\'esercizio, indipendentemente dalla data dell\'incasso o del pagamento (criterio economico, non di cassa).',
        esempio: 'Un premio assicurativo annuale pagato il 01/10/N per € 1.200 è di competenza per 3 mesi nell\'anno N (€ 300) e per 9 mesi nell\'anno N+1 (Risconto attivo € 900).',
        controllo: 'Controlla scritture di assestamento in ContaScuola: Ammortamenti (B.10), Rimanenze finali (C.I / B.11), Ratei e Risconti (D / E), Quota TFR (B.9.c).'
      },
      {
        num: '5',
        nome: 'Valutazione Separata degli Elementi Eterogenei',
        norma: 'Art. 2423-bis, n. 5 c.c. · Art. 2423-ter co. 6',
        sintesi: 'Gli elementi eterogenei ricompresi nelle singole voci devono essere valutati separatamente ed è vietato compensare partite attive con passive o costi con ricavi.',
        esempio: 'Se in magazzino la Merce A ha un valore di mercato superiore al costo (+€ 500) e la Merce B inferiore (−€ 400), NON si compensano: A resta al costo, B si svaluta di € 400.',
        controllo: 'Interessi attivi (C.16) e Interessi passivi (C.17) vanno esposti separatamente; così anche Crediti v/clienti (C.II) e Debiti v/fornitori (D.7).'
      },
      {
        num: '6',
        nome: 'Costanza dei Criteri di Valutazione (Comparabilità)',
        norma: 'Art. 2423-bis, n. 6 c.c. · Art. 2423-ter co. 5',
        sintesi: 'I criteri di valutazione non possono essere modificati da un esercizio all\'altro, così da garantire la comparabilità dei bilanci nel tempo (Es. N vs Es. N-1). Deroghe sono ammesse solo in casi eccezionali e vanno motivate in Nota Integrativa.',
        esempio: 'Se il magazzino è valutato a Costo Medio Ponderato nell\'anno N-1, si mantiene lo stesso metodo nell\'anno N; un cambio a FIFO richiederebbe motivazione e quantificazione dell\'effetto in Nota Integrativa.',
        controllo: 'Verifica la colonna comparativa Anno N vs Anno N-1 in SP/CE e la sezione 1 della Nota Integrativa (Art. 2427 n. 1).'
      }
    ],
    criteri2426: [
      { voce: 'Immobilizzazioni materiali e immateriali (B.I, B.II)', criterio: 'Costo di acquisto o di produzione (inclusi oneri accessori), sistematicamente ammortizzato in base alla residua possibilità di utilizzazione. Svalutazione obbligatoria per perdite durevoli di valore.', norma: 'Art. 2426 n. 1–3 · OIC 16, 24' },
      { voce: 'Costi di impianto/ampliamento e sviluppo (B.I.1–2)', criterio: 'Iscrivibili con consenso del Collegio sindacale se hanno utilità pluriennale; ammortamento max 5 anni (sviluppo secondo vita utile). Divieto di distribuire dividendi senza riserve disponibili a copertura.', norma: 'Art. 2426 n. 5 · OIC 24' },
      { voce: 'Avviamento (B.I.5)', criterio: 'Iscrivibile solo se acquisito a titolo oneroso nei limiti del costo sostenuto; ammortizzato secondo vita utile (o max 10 anni se non stimabile).', norma: 'Art. 2426 n. 6 · OIC 24' },
      { voce: 'Rimanenze di magazzino (C.I)', criterio: 'Minore tra costo di acquisto/produzione e valore di realizzazione desumibile dall\'andamento del mercato. Beni fungibili valutabili a Costo Medio Ponderato (CMP), FIFO o LIFO.', norma: 'Art. 2426 n. 9–10 · OIC 13' },
      { voce: 'Crediti e Debiti (C.II / D)', criterio: 'Costo ammortizzato (tenendo conto del fattore temporale); per i crediti sempre al valore di presumibile realizzo (al netto del Fondo svalutazione). Bilancio abbreviato: facoltà di valore nominale/presumibile realizzo.', norma: 'Art. 2426 n. 8 · OIC 15, 19' },
      { voce: 'Ratei e Risconti (D Attivo / E Passivo)', criterio: 'Quote di costi e proventi comuni a due o più esercizi, la cui entità varia in ragione del tempo (pro-rata temporis a giorni).', norma: 'Art. 2424-bis co. 6 · OIC 18' }
    ],
    quiz: [
      {
        q: 'Quali sono i tre pilastri della Clausola Generale del bilancio d\'esercizio (Art. 2423, co. 2 c.c.)?',
        opts: [
          'Prudenza, Competenza e Continuità aziendale',
          'Chiarezza, Veridicità e Correttezza (rappresentazione veritiera e corretta)',
          'Liquidità, Solidità e Redditività',
          'Costo storico, Valore di realizzo e Costo ammortizzato'
        ],
        ans: 1,
        exp: 'L\'Art. 2423, co. 2 c.c. stabilisce che il bilancio deve essere redatto con chiarezza e deve rappresentare in modo veritiero e corretto la situazione patrimoniale e finanziaria e il risultato economico.'
      },
      {
        q: 'A fine anno un terreno iscritto al costo storico di € 100.000 ha un valore di mercato stimato di € 140.000. Per il principio di prudenza (Art. 2423-bis n. 1–2):',
        opts: [
          'Si iscrive una rivalutazione di € 40.000 nel Conto Economico A.5',
          'Non si rileva alcun utile perché la plusvalenza non è realizzata (resta a € 100.000)',
          'Si iscrive la media (€ 120.000) nello Stato Patrimoniale',
          'Si riduce il Fondo Ammortamento di € 40.000'
        ],
        ans: 1,
        exp: 'Per il postulato della prudenza si possono indicare esclusivamente gli utili realizzati alla data di chiusura dell\'esercizio: le plusvalenze latenti non vanno iscritte a CE.'
      },
      {
        q: 'Un canone di affitto semestrale (01/11/N – 30/04/N+1) di € 6.000 viene pagato anticipatamente il 1° novembre. Quale postulato impone di rilevare un Risconto Attivo di € 4.000 al 31/12/N?',
        opts: [
          'Costanza dei criteri di valutazione',
          'Valutazione separata degli elementi eterogenei',
          'Competenza economica (Art. 2423-bis n. 3)',
          'Prevalenza della sostanza sulla forma'
        ],
        ans: 2,
        exp: 'La competenza economica attribuisce all\'esercizio N solo i 2 mesi maturati (€ 2.000), rinviando i 4 mesi di competenza N+1 (€ 4.000) tramite Risconto Attivo.'
      },
      {
        q: 'Quale criterio generale impone l\'Art. 2426 n. 9 c.c. per valutare le rimanenze di merci e materie prime?',
        opts: [
          'Sempre al prezzo di vendita al pubblico',
          'Al minore tra il costo di acquisto/produzione e il valore di realizzo desumibile dal mercato',
          'Al maggiore tra costo storico e valore di mercato',
          'Al valore nominale delle fatture ricevute a dicembre'
        ],
        ans: 1,
        exp: 'L\'Art. 2426 n. 9 applica la prudenza alle rimanenze: si valuta al minore tra costo (CMP, FIFO o LIFO) e valore di presumibile realizzo sul mercato.'
      },
      {
        q: 'Il divieto di compensare Interessi attivi bancari con Interessi passivi su mutui discende dal principio di:',
        opts: [
          'Continuità aziendale',
          'Valutazione separata e divieto di compensi di partite (Art. 2423-ter co. 6)',
          'Rilevanza',
          'Going Concern'
        ],
        ans: 1,
        exp: 'L\'Art. 2423-ter co. 6 vieta espressamente i compensi di partite: proventi (C.16) e oneri finanziari (C.17) vanno esposti distintamente.'
      },
      {
        q: 'Perché il principio di costanza dei criteri di valutazione (Art. 2423-bis n. 6) vieta di cambiare metodo (es. da CMP a FIFO) arbitrariamente ogni anno?',
        opts: [
          'Per impedire di modificare i prezzi di listino ai clienti',
          'Per garantire la comparabilità dei bilanci nel tempo ed evitare politiche di bilancio opportunistiche',
          'Perché il FIFO è vietato dal Codice Civile',
          'Per ridurre l\'aliquota IRES'
        ],
        ans: 1,
        exp: 'La costanza garantisce la comparabilità storica (Anno N vs N-1); eventuali deroghe eccezionali vanno motivate in Nota Integrativa quantificandone l\'impatto.'
      },
      {
        q: 'Nel Bilancio d\'esercizio ordinario (Art. 2423, co. 1 c.c.), quali documenti compongono obbligatoriamente il bilancio?',
        opts: [
          'Solo Stato Patrimoniale e Conto Economico',
          'Stato Patrimoniale, Conto Economico, Rendiconto Finanziario e Nota Integrativa',
          'Stato Patrimoniale, Libro Giornale e Registro IVA',
          'Solo Conto Economico e Relazione del Collegio Sindacale'
        ],
        ans: 1,
        exp: 'Dal D.Lgs. 139/2015 il bilancio ordinario è composto da 4 documenti: SP (2424), CE (2425), Rendiconto Finanziario (2425-ter / OIC 10) e Nota Integrativa (2427). Le imprese in forma abbreviata (2435-bis) sono esonerate dal Rendiconto Finanziario.'
      },
      {
        q: 'Un cliente da € 20.000 è stato dichiarato fallito a gennaio N+1 (prima dell\'approvazione del bilancio N). Come ci si comporta nel bilancio dell\'esercizio N?',
        opts: [
          'Si ignora perché il fallimento è avvenuto nell\'anno N+1',
          'Si rileva la svalutazione del credito già nel bilancio N (prudenza e competenza, Art. 2423-bis n. 4)',
          'Si riduce direttamente il Capitale Sociale',
          'Si sposta il credito nelle Immobilizzazioni Finanziarie'
        ],
        ans: 1,
        exp: 'L\'Art. 2423-bis n. 4 impone di tener conto dei rischi e delle perdite di competenza dell\'esercizio anche se conosciuti dopo la chiusura di questo (fatti successivi che evidenziano condizioni già esistenti al 31/12).'
      }
    ]
  };

  function buildPrincipiDiagnostic(bilN, bilN1, riclass) {
    const sp = bilN?.sp || {};
    const ce = bilN?.ce || {};
    const sp1 = bilN1?.sp || {};
    const mg = riclass?.margini || {};
    const quadra = Math.abs(sp.quadraturaDiff || 0) < 0.05;
    const hasPrud = (sp.attCII_fdo || 0) > 0 || (sp.pasB || 0) > 0 || (ce.B10d || 0) > 0 || (ce.B12 || 0) > 0;
    const hasComp = (ce.B10 || 0) > 0 || (sp.attD || 0) > 0 || (sp.pasE || 0) > 0 || (sp.attCI || 0) > 0;
    const hasCont = (sp.pasA || 0) > 0 && (mg.pcn || 0) >= 0;
    const hasPrev = (sp1.totAttivo || 0) > 0;
    const hasSep = !((ce.C16 || 0) < 0 || (ce.C17 || 0) < 0);

    return [
      {
        postulato: 'Chiarezza & Quadratura (Art. 2423)',
        ok: quadra,
        msg: quadra
          ? `Schemi Art. 2424/2425 in quadratura esatta (Attivo = Passivo = € ${(sp.totAttivo || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}).`
          : `Attenzione: rilevato sbilancio di € ${(sp.quadraturaDiff || 0).toFixed(2)} da verificare in Prima Nota.`
      },
      {
        postulato: 'Prudenza (Art. 2423-bis n. 1–2)',
        ok: hasPrud,
        msg: hasPrud
          ? `Rilevate rettifiche prudenziali: Fondo svalutazione crediti € ${(sp.attCII_fdo || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}, Fondi rischi € ${(sp.pasB || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}.`
          : 'Nessun Fondo svalutazione crediti o Fondo rischi rilevato: verifica se in chiusura servono accantonamenti prudenziali.'
      },
      {
        postulato: 'Competenza Economica (Art. 2423-bis n. 3)',
        ok: hasComp,
        msg: hasComp
          ? `Scritture di assestamento presenti: Ammortamenti/svalut. € ${(ce.B10 || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}, Rimanenze € ${(sp.attCI || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}, Ratei/Risconti € ${((sp.attD || 0) + (sp.pasE || 0)).toLocaleString('it-IT', { minimumFractionDigits: 2 })}.`
          : 'Non risultano ancora ammortamenti, rimanenze o ratei/risconti: ricorda di completare l\'assestamento al 31/12 su ContaScuola.'
      },
      {
        postulato: 'Continuità Aziendale (Art. 2423-bis n. 1)',
        ok: hasCont,
        msg: hasCont
          ? `Indicatori coerenti con il Going Concern: Patrimonio Netto positivo (€ ${(sp.pasA || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}) e PCN positivo (€ ${(mg.pcn || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}).`
          : `Attenzione: verificare la continuità (PN € ${(sp.pasA || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}, PCN € ${(mg.pcn || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}).`
      },
      {
        postulato: 'Comparabilità & Costanza (Art. 2423-bis n. 6)',
        ok: hasPrev,
        msg: hasPrev
          ? `Confronto storico attivo con l'esercizio precedente N-1 (Totale Attivo N-1: € ${(sp1.totAttivo || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}).`
          : 'Esercizio N-1 non presente (primo esercizio o dati di apertura): la comparabilità storica sarà attiva dall\'esercizio successivo.'
      },
      {
        postulato: 'Divieto di Compensi di Partite (Art. 2423-ter co. 6)',
        ok: hasSep,
        msg: `Proventi finanziari C.16 (€ ${(ce.C16 || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}) e Oneri finanziari C.17 (€ ${(ce.C17 || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}) esposti separatamente.`
      }
    ];
  }

  // ---- EXPORT CSV & EXCEL (.xls) DEL BILANCIO COMPLETO ----
  function buildExportRows(bilN, bilN1, riclass) {
    const sp = bilN.sp, sp1 = bilN1.sp, ce = bilN.ce, ce1 = bilN1.ce;
    const ind = riclass?.indici || {};
    const mg = riclass?.margini || {};
    return [
      ['SP ATTIVO', 'A) Crediti verso soci', sp.attA, sp1.attA],
      ['SP ATTIVO', 'B) Immobilizzazioni (totale netto)', sp.attB, sp1.attB],
      ['SP ATTIVO', 'B.I) Immobilizzazioni immateriali', sp.attBI, sp1.attBI],
      ['SP ATTIVO', 'B.II) Immobilizzazioni materiali', sp.attBII, sp1.attBII],
      ['SP ATTIVO', 'B.III) Immobilizzazioni finanziarie', sp.attBIII, sp1.attBIII],
      ['SP ATTIVO', 'C) Attivo Circolante (totale)', sp.attC, sp1.attC],
      ['SP ATTIVO', 'C.I) Rimanenze', sp.attCI, sp1.attCI],
      ['SP ATTIVO', 'C.II) Crediti', sp.attCII, sp1.attCII],
      ['SP ATTIVO', 'C.III) Attività finanziarie non immob.', sp.attCIII, sp1.attCIII],
      ['SP ATTIVO', 'C.IV) Disponibilità liquide', sp.attCIV, sp1.attCIV],
      ['SP ATTIVO', 'D) Ratei e risconti attivi', sp.attD, sp1.attD],
      ['SP ATTIVO', 'TOTALE ATTIVO', sp.totAttivo, sp1.totAttivo],
      ['SP PASSIVO', 'A) Patrimonio Netto (totale)', sp.pasA, sp1.pasA],
      ['SP PASSIVO', 'A.I) Capitale', sp.pasACap, sp1.pasACap],
      ['SP PASSIVO', 'A.II-VII) Riserve', sp.pasARis, sp1.pasARis],
      ['SP PASSIVO', 'A.VIII) Utili/perdite a nuovo', sp.pasAAnuovo, sp1.pasAAnuovo],
      ['SP PASSIVO', 'A.IX) Utile (perdita) dell\'esercizio', sp.pasAUtile, sp1.pasAUtile],
      ['SP PASSIVO', 'B) Fondi per rischi e oneri', sp.pasB, sp1.pasB],
      ['SP PASSIVO', 'C) Trattamento di fine rapporto (TFR)', sp.pasC, sp1.pasC],
      ['SP PASSIVO', 'D) Debiti (totale)', sp.pasD, sp1.pasD],
      ['SP PASSIVO', 'E) Ratei e risconti passivi', sp.pasE, sp1.pasE],
      ['SP PASSIVO', 'TOTALE PASSIVO E PATRIMONIO NETTO', sp.totPassivo, sp1.totPassivo],
      ['CE 2425', 'A) Valore della produzione', ce.totA, ce1.totA],
      ['CE 2425', 'A.1) Ricavi vendite e prestazioni', ce.A1, ce1.A1],
      ['CE 2425', 'A.2) Variazione rimanenze prodotti', ce.A2, ce1.A2],
      ['CE 2425', 'A.5) Altri ricavi e proventi', ce.A5, ce1.A5],
      ['CE 2425', 'B) Costi della produzione', ce.totB, ce1.totB],
      ['CE 2425', 'B.6) Materie prime e merci', ce.B6, ce1.B6],
      ['CE 2425', 'B.7) Servizi', ce.B7, ce1.B7],
      ['CE 2425', 'B.8) Godimento beni di terzi', ce.B8, ce1.B8],
      ['CE 2425', 'B.9) Personale', ce.B9, ce1.B9],
      ['CE 2425', 'B.10) Ammortamenti e svalutazioni', ce.B10, ce1.B10],
      ['CE 2425', 'B.11) Variazione rimanenze merci/materie', ce.B11, ce1.B11],
      ['CE 2425', 'B.12) Accantonamenti per rischi', ce.B12, ce1.B12],
      ['CE 2425', 'B.14) Oneri diversi di gestione', ce.B14, ce1.B14],
      ['CE 2425', 'Differenza A - B (EBIT)', ce.diffAB, ce1.diffAB],
      ['CE 2425', 'C) Proventi e oneri finanziari', ce.totC, ce1.totC],
      ['CE 2425', 'Risultato prima delle imposte (RAI)', ce.rai, ce1.rai],
      ['CE 2425', '20) Imposte sul reddito', ce.imp20, ce1.imp20],
      ['CE 2425', '21) UTILE (PERDITA) DELL\'ESERCIZIO', ce.utile, ce1.utile],
      ['INDICI', 'ROE (%)', ind.roe || 0, ''],
      ['INDICI', 'ROI (%)', ind.roi || 0, ''],
      ['INDICI', 'ROS (%)', ind.ros || 0, ''],
      ['INDICI', 'ROD (%)', ind.rod || 0, ''],
      ['INDICI', 'Leverage (Ti/Cp)', ind.leverage || 0, ''],
      ['INDICI', 'Current Ratio (Ac/Pb)', ind.currentRatio || 0, ''],
      ['INDICI', 'Quick Ratio ((Li+Ld)/Pb)', ind.quickRatio || 0, ''],
      ['INDICI', 'Liquidità Immediata (Li/Pb)', ind.liquiditaImmediata || 0, ''],
      ['INDICI', 'PCN (€)', mg.pcn || 0, '']
    ];
  }

  function safeSlug(s) {
    return String(s || 'azienda').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  }

  function exportBilancioCsv(meta, anno, bilN, bilN1, riclass) {
    const rows = buildExportRows(bilN, bilN1, riclass);
    const hdr = ['Prospetto', 'Voce / Indicatore', `Esercizio ${anno}`, 'Esercizio Precedente'];
    const fmtNum = (v) => (v === '' || v === null || v === undefined ? '' : Number(v).toFixed(2).replace('.', ','));
    const lines = [hdr.join(';'), ...rows.map((r) => [`"${r[0]}"`, `"${String(r[1]).replace(/"/g, '""')}"`, fmtNum(r[2]), fmtNum(r[3])].join(';'))];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `BilancioScuola_${safeSlug(meta.ragione_sociale)}_${anno}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function exportBilancioExcel(meta, anno, bilN, bilN1, riclass) {
    const rows = buildExportRows(bilN, bilN1, riclass);
    const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const fmtNum = (v) => (v === '' || v === null || v === undefined ? '' : Number(v).toFixed(2).replace('.', ','));
    const html = `<html><head><meta charset="utf-8"><style>table{border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:11pt;}th{background:#1e3a8a;color:#fff;padding:6px 10px;}td{border:1px solid #cbd5e1;padding:5px 8px;}.num{text-align:right;}</style></head><body>` +
      `<h2>Bilancio d'Esercizio ${escHtml(anno)} — ${escHtml(meta.ragione_sociale)} (${escHtml(meta.forma_giuridica)})</h2>` +
      `<table><thead><tr><th>Prospetto</th><th>Voce / Indicatore</th><th>Esercizio ${escHtml(anno)}</th><th>Esercizio Precedente</th></tr></thead><tbody>` +
      rows.map((r) => `<tr><td>${escHtml(r[0])}</td><td>${escHtml(r[1])}</td><td class="num">${fmtNum(r[2])}</td><td class="num">${fmtNum(r[3])}</td></tr>`).join('') +
      `</tbody></table></body></html>`;
    const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `BilancioScuola_${safeSlug(meta.ragione_sociale)}_${anno}.xls`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  global.BilancioAvanzati = {
    ESG_BASE,
    ESG_SECTOR_EXTRA,
    buildEsgTemplate,
    PRINCIPI_DATA,
    buildPrincipiDiagnostic,
    exportBilancioCsv,
    exportBilancioExcel
  };
})(typeof window !== 'undefined' ? window : globalThis);

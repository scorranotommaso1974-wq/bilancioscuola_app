# 📊 BilancioScuola App v1.1

**Applicazione web (PWA) didattica Privacy-by-Design** per la redazione del **Bilancio d'Esercizio civilistico** (artt. 2423–2427 c.c.), il **Rendiconto Finanziario OIC 10**, il **Bilancio di Sostenibilità ESG/CSRD**, la **Riclassificazione e Analisi per Indici**, la **Contabilità Analitica (Co.An.)** e lo studio dei **Principi e Postulati del Bilancio**, progettata per gli Istituti Tecnici Economici (**AFM, SIA, RIM, Turismo**) e nativamente collegata al database **Supabase** di **ContaScuola App**.

---

## ✨ Funzionalità principali (7 Moduli Integrati)

1. **Bilancio Civilistico (Artt. 2424–2425 c.c.) & Collegamento nativo a ContaScuola**
   - Legge in tempo reale i mastri di **ContaScuola v6.0** dallo stesso schema Supabase (`contascuola_app`), escludendo le chiusure `CE`/`CH` e portando fondi ammortamento/svalutazione in detrazione diretta dell'Attivo.
   - Confronto automatico `Es. N` vs `Es. N-1`, formato **Ordinario** o **Abbreviato (Art. 2435-bis)**, **3 Casi Studio d'Esame** precaricati, **Stampa PDF A4** ed **Export Excel (`.xls`) / CSV**.

2. **Nota Integrativa guidata (Art. 2427 c.c.)**
   - Tabelle automatiche di Immobilizzazioni, Fondi Ammortamento, Patrimonio Netto, TFR e scadenze + 6 sezioni discorsive precompilabili con 1 clic.

3. **Riclassificazione & Analisi per Indici**
   - **SP Finanziario** con grafico Impieghi/Fonti, **CE a Valore Aggiunto** e **CE a Costo del Venduto**.
   - Cruscotto completo con semafori: **ROE, ROI, ROS, ROD, Effetto Leva, Rotazione Impieghi, PCN, Current Ratio, Quick Ratio, Liquidità Immediata, Margini di Struttura, Leverage, Ricavi/VA per Dipendente, Rotazione Magazzino, DSO Clienti/Fornitori** + **Tutor AI** (Gemini con fallback offline).

4. **Contabilità Analitica (Co.An.) & Controllo di Gestione**
   - **Direct & Full Costing** (preset Industriale e Hotel/Resort), **Break-Even Analysis SVG interattivo**, **Budget & Scostamenti**, **Make or Buy**.

5. **💧 Rendiconto Finanziario (Art. 2425-ter c.c. & OIC 10 — Metodo Indiretto)**
   - Calcolo automatico da `N` vs `N-1` per area (**A) Operativa, B) Investimento, C) Finanziamento**) con **verifica automatica di quadratura al centesimo** su Δ Disponibilità Liquide e righe editabili.

6. **🌿 Rendiconto Sociale e Ambientale (ESG / Direttiva CSRD)**
   - Template settoriali (*Commercio/Generale, Turismo & Hospitality, Agricoltura & Agriturismo, Industriale*), filtri **E / S / G**, confronto `N` vs `N-1` con trend ▲/▼, obiettivi, KPI personalizzabili e **Analisi ESG guidata**.

7. **📚 Principi & Postulati di Redazione del Bilancio (Artt. 2423–2426 c.c. & OIC 11)**
   - Piramide normativa, Clausola Generale, i **6 Postulati Art. 2423-bis** con esempi pratici, **diagnostica live** sui numeri del bilancio caricato, tabella sinottica **Art. 2426 c.c.** e **Mini-Quiz interattivo (8 domande stile verifica ITE)**.

8. **Console Docente protetta da PIN** & **GDPR Privacy-by-Design** (`codice_classe` + `codice_studente`).

---

## 🛠️ Guida all'installazione (Supabase + GitHub + Vercel)

### 1. Database Supabase (stesso progetto di ContaScuola)
1. Apri la dashboard del tuo progetto **Supabase** (lo **stesso** usato da ContaScuola e HotelScuola).
2. Vai su **SQL Editor → New query**.
3. Copia e incolla l'intero contenuto del file `supabase/schema_bilancioscuola.sql` e clicca **Run**.
   - Verranno create **2 nuove tabelle** dentro lo schema già esposto `contascuola_app`:
     - `contascuola_app.bil_progetti` (fascicoli di bilancio, note integrative e rettifiche didattiche)
     - `contascuola_app.bil_analitica` (scenari salvati di Co.An.: Direct/Full Costing, BEP, Budget, Make or Buy)
   - Non è necessario modificare *Exposed Schemas* perché `contascuola_app` è già esposto.

### 2. Repository GitHub
Crea un nuovo repository su GitHub chiamato `bilancioscuola_app` (pubblico o privato) e carica i file estratti dallo ZIP:

```cmd
cd C:\percorso\dove\hai\estratto\bilancioscuola_app
git init
git add .
git commit -m "BilancioScuola App v1.0 - Bilancio Civilistico, Indici e Co.An."
git branch -M main
git remote add origin https://github.com/<TUO-UTENTE>/bilancioscuola_app.git
git push -u origin main
```

### 3. Deploy su Vercel
1. Accedi a [vercel.com](https://vercel.com) → **Add New → Project** → importa `bilancioscuola_app`.
2. In **Environment Variables**, imposta le seguenti variabili (le prime due sono identiche a ContaScuola):

| Variabile | Obbligatoria | Valore |
|---|---|---|
| `SUPABASE_URL` | ✅ Sì | URL base del progetto Supabase (es. `https://xxxxxxxx.supabase.co`, **senza** `/rest/v1`) |
| `SUPABASE_KEY` | ✅ Sì | Chiave `service_role` o `anon` (la stessa usata in ContaScuola) |
| `DOCENTE_PIN` | ✅ Sì | PIN numerico scelto dal docente per accedere alla Console Docente (es. `2026`) |
| `GEMINI_API_KEY` | ⚪ Opzionale | Chiave API Google Gemini per attivare il Tutor AI di revisione bilancio |

3. Clicca **Deploy**. L'app sarà attiva in meno di 1 minuto e installabile come PWA su PC, tablet e smartphone.

---

## 📁 Struttura del progetto

```text
bilancioscuola_app/
├── index.html                    # Interfaccia SPA/PWA completa
├── styles.css                    # Stili responsive + layout stampa PDF A4
├── app.js                        # Logica UI, Indici, Co.An., BEP SVG, Console Docente
├── mapping_civilistico.js        # Motore contabile Art. 2424/2425 + 149 conti + 3 Casi d'Esame
├── manifest.webmanifest          # Configurazione PWA
├── sw.js                         # Service Worker offline/cache
├── package.json                  # Metadati progetto
├── vercel.json                   # Configurazione serverless Vercel
├── api/
│   ├── bilancio.js               # API serverless Supabase (bridge ContaScuola + CRUD progetti/Co.An.)
│   └── tutor.js                  # API serverless Tutor AI Gemini (opzionale)
└── supabase/
    └── schema_bilancioscuola.sql # Script SQL (2 tabelle in schema contascuola_app)
```

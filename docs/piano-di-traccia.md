# Piano di traccia · analisi dell'uso con PostHog (modalità anonima)

Step 4, lotto 2 (3/11/2026). Decisioni di Alessandro del 2/11/2026 (censimento
`~/Desktop/censimenti-app/censimento-monitoraggio.md`, §C e §D): PostHog nella regione UE
(`https://eu.i.posthog.com`), progetto "Balanced app", piano gratuito; **modalità anonima**: un codice casuale per
installazione generato dall'SDK, nessun `identify`, nessun profilo della persona, nessun dato personale o sanitario,
nessun testo dell'utente, IP non conservato (impostazione del progetto). Niente cattura automatica dei tocchi o delle
schermate, niente Session Replay, niente sondaggi, niente feature flag. Nessun consenso nell'app (statistiche anonime
di prima parte; da confermare con il consulente). Spenta durante lo sviluppo, salvo `EXPO_PUBLIC_POSTHOG_IN_SVILUPPO=1`.

**I numeri ufficiali restano quelli del database** (diari condivisi, revisioni, consensi in `client_consents`, telefoni
in `client_devices`): PostHog serve a capire il comportamento nell'app, non a contare.

In codice: catalogo chiuso in `apps/app/src/core/analisi/eventi.ts` (`CATALOGO`, test `eventi.test.ts`), unico punto di
invio `misura(evento, proprietà)` in `apps/app/src/servizi/analisi.ts` (l'unico file che importa `posthog-react-native`).
Un evento o una proprietà fuori dal catalogo non parte: il compilatore lo rifiuta, `validaProprieta` lo rifiuta di nuovo
a runtime e `filtraEventoInUscita` (`before_send` dell'SDK) scarta tutto ciò che non è nel catalogo e toglie il nome del
telefono e qualunque proprietà di persona.

## Regole

- **Nomi stabili in italiano con i trattini bassi** (`area_azione`): non cambiano al cambiare dei testi a schermo.
- **Proprietà solo da elenchi chiusi, booleani o interi piccoli** (0–4): mai testo libero, mai identificativi di diari,
  piani, revisioni, clienti, nutrizioniste o telefoni, mai date, mai contenuti, mai messaggi d'errore (solo codici stabili).
- **Tempi e durate a fasce**: tempo di risposta `fino_a_5s`, `5_10s`, `10_20s`, `20_30s`, `30_60s`, `oltre_60s`; durata
  dell'audio `fino_a_30s`, `30s_1min`, `1_2min`, `2_3min` (`sconosciuta` se la registrazione non è partita).
- **Proprietà aggiunte dall'SDK** su ogni evento (tecniche, non personali): versione e build dell'app (`$app_version`,
  `$app_build`, `$app_namespace`), sistema e versione (`$os_name`, `$os_version`), tipo di dispositivo, produttore e modello
  (`$device_manufacturer`, `$device_model`; il nome leggibile `$device_name` viene tolto), lingua e fuso (`$locale`,
  `$timezone`), dimensioni dello schermo, `$session_id` (sessione di 30 minuti dell'SDK), `$lib`/`$lib_version`,
  `$process_person_profile = false`. Il `distinct_id` è il codice casuale dell'installazione: resta uguale dopo "Esci" e
  con un altro account sullo stesso telefono, cambia reinstallando l'app.
- **Proprietà `ambiente` su tutti gli eventi** (12/12/2026), scelta solo tra `sviluppo`, `preview`, `produzione`: il progetto
  PostHog è uno solo e le prove non devono mescolarsi ai numeri veri (nelle analisi si filtra `ambiente = produzione`).
  Si ricava dal **profilo della build**: `app.config.js` copia `EAS_BUILD_PROFILE` (la variabile che EAS imposta durante
  ogni build con il nome del profilo di `eas.json`) in `extra.profiloBuild`, che l'app legge con `expo-constants`. Regola
  (`ambienteAnalisi` in `eventi.ts`): bundle di sviluppo (`__DEV__`) → `sviluppo`; profilo `production` → `produzione`;
  tutto il resto (profilo `preview`, build di rilascio fatta in locale, profilo assente o nuovo) → `preview`. Così una
  build che non è certamente di produzione non finisce mai tra i numeri veri. Senza `ambiente` valido un evento non parte
  (terzo livello di controllo). Verifica senza build: `EAS_BUILD_PROFILE=production npx expo config --json` mostra
  `extra.profiloBuild`.
  **Dalla 1.2.0 (30/12/2026, aggiornamenti senza store)** vale prima di tutto il **canale di aggiornamento della build**
  (`production` / `preview`, lo stesso nome del profilo; `profiloPerAmbiente`): è scritto nella parte nativa e resta
  giusto dopo un aggiornamento, quando `extra.profiloBuild` è quello di chi ha pubblicato. Senza canale (build di rilascio
  locale) resta il profilo della build.
- **Aggiungere un evento**: prima qui (con la domanda a cui risponde), poi nel `CATALOGO`, poi la chiamata `misura`.
- **Richieste dell'SDK oltre agli eventi** (verifica del 3/11/2026 intercettando il traffico sull'emulatore): all'avvio
  una sola GET a `eu-assets.i.posthog.com/array/<chiave>/config` (configurazione pubblica del progetto; l'opzione
  `disableRemoteConfig` esiste nei tipi ma non nel codice dell'SDK 4.85.2), che non porta dati. La configurazione remota non
  può accendere nulla: sondaggi spenti da `disableSurveys`, cattura degli errori spenta perché con `errorTracking.autocapture:
  false` il gestore delle eccezioni non viene installato, Session Replay impossibile senza il plugin nativo. Nel progetto
  PostHog conviene comunque lasciare spenti "Autocapture exceptions" e le registrazioni.

## Eventi

### Ingresso

| Evento | Proprietà | Domanda di prodotto | Dove si emette |
|---|---|---|---|
| `app_aperta` | `da_sfondo` (booleano: vero al ritorno in primo piano dopo almeno 5 s di sfondo, falso all'avvio) | quante aperture al giorno per installazione; ritenzione (installazioni attive a 1, 7, 30 giorni) | `servizi/analisi.ts` (`avviaAnalisi`: all'avvio e sull'`AppState` attivo dopo lo sfondo). Sostituisce gli eventi del ciclo di vita dell'SDK, che restano spenti |
| `carosello_completato` | — | quanti arrivano in fondo al carosello del primo accesso (il carosello compare una volta per telefono) | `app/primo-accesso.tsx` (`fine`) |
| `consenso_ai` | `risposta` ∈ si, no; `dove` ∈ carosello, sostituzione, ricette, racconta, account | quanti accettano le funzioni AI e dove; quanti rifiutano o revocano. "si" = riga `granted` scritta; "no" = riga `revoked` scritta (Account) oppure "Non ora" (nessuna scrittura) | `servizi/consenso.ts` (`registraConsensoAI`, dopo la scrittura riuscita); "Non ora" in `app/primo-accesso.tsx`, `app/racconta.tsx`, `useSostituzione.ts`, `useRicette.ts` |
| `notifiche_permesso` | `esito` ∈ concesso, negato, piu_tardi; `dove` ∈ carosello, account | quanti attivano le notifiche al primo accesso; quanti rimandano; quanti le attivano poi dall'Account | `app/primo-accesso.tsx` ("Attiva le notifiche" con la risposta del sistema, "Più tardi"), `servizi/usePermessoNotifiche.ts` (Account) |

### Prenotazione in app, conferma e riprenotazione (nuova journey, 12/12/2026)

Decisioni di Alessandro del 12/12/2026 (censimento `~/Desktop/censimenti-app/censimento-fase3-eventi-posthog.md`). Nessuna
risposta del questionario, nessun testo, nessun dato dell'account, nessun orario e nessuna nutrizionista entrano negli eventi.

| Evento | Proprietà | Domanda di prodotto | Dove si emette |
|---|---|---|---|
| `prenota_passo` | `passo` ∈ intro, q1, q2, q3, q4, q5, q6, q7, q8, q9, q10, intermezzo, attesa_anteprima, anteprima, ricerca_nutrizionista, nutrizionista, data_ora, account, controlla_email, nessuna_disponibilita, percorso_scaduto | imbuto della prenotazione in app: dove ci si ferma tra introduzione, domande, anteprima, nutrizionista, orario, account ed email | `servizi/prenota.ts` (`usePrenota`, all'arrivo su una schermata; regole pure in `core/prenota/traccia.ts`) |
| `prenota_esito` | `esito` ∈ account_creato, email_gia_registrata, dati_non_validi, errore_account, percorso_ripreso, percorso_ricominciato, rientro_automatico | quanti account nascono dall'app; quanti inciampano su email già registrata, dati o errori; quanti riprendono un percorso lasciato a metà o lo ricominciano; quanti rientrano da soli dopo la conferma dell'email | `core/prenota/flusso.ts` tramite la dipendenza `esito` (collegata a `misura` in `servizi/prenota.ts`) |
| `consulenza_confermata` | `tipo` ∈ prima, riprenotazione; `orario_cambiato` (booleano) | quante consulenze si confermano nell'app, prime e riprenotate; quanti cambiano l'orario prima di confermare | `servizi/usePrenotazione.ts` (esito `confermata` di "Conferma la consulenza") |
| `orario_non_disponibile` | `tipo` ∈ prima, riprenotazione, riprenotazione_a_pagamento | quanto spesso l'orario scelto non è più libero al momento della conferma o della richiesta del link | `servizi/usePrenotazione.ts` (esito `nonDisponibile`: prima, riprenotazione); `servizi/useRiprenotazioneLink.ts` (codice `orario_non_disponibile` di `richiedi_link`: riprenotazione_a_pagamento) |
| `riprenota_avviata` | `tipo` ∈ riprenotazione, riprenotazione_a_pagamento | quanti iniziano a riprenotare: dopo un annullamento con preavviso (riprenotazione, confronto con `consulenza_confermata` dello stesso tipo) e dagli stati I e K (riprenotazione_a_pagamento, confronto con `riprenota_esito` = inviata) | `servizi/usePrenotazione.ts` ("Scegli un nuovo orario" di Journey 8), `servizi/useRiprenotazioneLink.ts` ("Riprenota la consulenza" di Journey 5 e 6) |
| `riprenota_esito` | `esito` ∈ inviata, orario_non_disponibile, non_idoneo, nutrizionista_non_disponibile, troppe_richieste, errore | come finisce ogni richiesta del link per riprenotare dagli stati I e K (primo invio, reinvio, altro orario): quante vanno a buon fine, quante trovano l'orario occupato, quante sono rifiutate o falliscono | `servizi/useRiprenotazioneLink.ts` (a ogni risposta di `richiedi_link`) |
| `stato_mostrato` | `situazione` ∈ consulenza_svolta, consulenza_non_svolta, annullata_con_preavviso, annullata_tardi, percorso_concluso, ex_abbonato, sconosciuta, senza_percorso | quante installazioni vedono una schermata di stato bloccata, e quale | `servizi/useStatoMostrato.ts`, dalle rotte `app/stato/*` (una volta per apertura della schermata) |

Regole di questi eventi:

- **`prenota_passo` e i rami sanitari.** Le domande `q6_1`–`q6_5` (rami GLP-1 e DCA) **non si misurano**: comparirebbero solo
  a chi ha dato una certa risposta sulla salute. Il passo `q6` si segna **una volta sola per percorso**, all'arrivo sulla
  q6, uguale per tutti: tornando indietro dal gruppo q6 non si segna di nuovo, così né il nome del passo né il numero di
  eventi rivelano una risposta. Per lo stesso motivo `q7a` e `q7b` (che dipendono dalla risposta alla q7) non si misurano:
  dopo `q7` viene `q8`. Gli altri passi si segnano a ogni arrivo (anche tornando indietro), mai due volte di fila. Resta
  visibile solo il tempo trascorso tra `q6` e `intermezzo`, che non si può togliere.
- **`prenota_esito`**: `dati_non_validi` = tocco su "Crea account e prenota" con campi non validi (controllo dell'app) oppure
  rifiuto del server per dati o consenso; `errore_account` = ogni altro tentativo non riuscito (rete, errore del server,
  lead incompleto); il percorso scaduto alla creazione si vede in `prenota_passo` (`percorso_scaduto`). `percorso_ripreso` =
  "Inizia" con un percorso salvato sul telefono; `percorso_ricominciato` = "Ricomincia" dalla schermata del percorso scaduto;
  `rientro_automatico` = accesso riuscito al ritorno in primo piano da "Controlla la tua email".
- **`consulenza_confermata`** parte solo quando la funzione risponde `confirmed`: mai su `already_confirmed` (consulenza già
  in programma), che non è una prenotazione nuova. `orario_cambiato`: nella prima conferma vero se l'orario confermato è
  stato scelto nell'app al posto di quello del funnel; nella riprenotazione vero se l'orario è stato scelto più di una volta
  ("Modifica", oppure nuovo orario dopo un rifiuto).
- **`orario_non_disponibile`**: orario preso (`slot_taken`), non più tra i liberi (`slot_unavailable`) o giorno pieno (`day_full`).
  Nella riprenotazione dagli stati I e K: codice `orario_non_disponibile` di `richiedi_link`.
- **`riprenota_esito`** (13/12/2026): un evento per ogni risposta alla richiesta del link, con il solo esito. `errore` = HTTP
  4xx/5xx, rete, tempo scaduto o codice sconosciuto (il dettaglio è in `errore_chiamata`, funzione `richiesta_link`). Mai
  il giorno, l'ora, la nutrizionista o l'email. `tipo` `riprenotazione_a_pagamento` è un nome interno delle analisi: nell'app
  non compare alcun riferimento al pagamento.
- **`stato_mostrato`**: `senza_percorso` = account senza scheda cliente (stato L); `sconosciuta` = situazione che questa
  versione non conosce e senza app completa (stato O). Le situazioni con l'app completa non hanno una schermata di stato.
- **Si misura anche con i servizi finti di sviluppo**: gli eventi delle prove hanno `ambiente = sviluppo`.

### Diario

| Evento | Proprietà | Domanda di prodotto | Dove si emette |
|---|---|---|---|
| `diario_bozza_salvata` | `blocchi_compilati` 0–4 (pasti, valori, sport, commento) | quante bozze restano bozze (confronto con `diario_condiviso`); quanto si compila prima di fermarsi | `servizi/giornate.ts` (`salvaBozzaInAttesa`, solo quando la riga è davvero in bozza sul server) |
| `diario_condiviso` | `modo` ∈ scritto, vocale; `blocchi_compilati` 0–4 | **metrica principale**: diari condivisi per installazione per settimana; quota del diario vocale; completezza dei diari | `servizi/condivisione.ts` (`condividiOggi`, esito `ok`; "scritto" dalla Card diario di Oggi, "vocale" dal riepilogo di Racconta) |
| `diario_vocale_avviato` | — | quanti provano il diario vocale (registrazione partita) | `servizi/racconta.ts` (evento `avviataRegistrazione`) |
| `diario_vocale_completato` | `durata_audio` (fascia) | quanti arrivano al diario creato dal racconto; quanto durano i racconti | `servizi/racconta.ts` (evento `compilato`) |
| `diario_vocale_fallito` | `passo` ∈ registrazione, trascrizione, compilazione; `esito` ∈ rete, riprovabile, sessione, non_disponibile, consenso_mancante, definitivo, non_capito; `durata_audio` | dove si rompe la catena vocale e perché (imbuto avviato → completato); quanti "Non ho capito" | `servizi/racconta.ts` (eventi `registrazioneNonRiuscita`, `trascrizioneFallita` al primo tentativo — i nuovi tentativi silenziosi senza rete non contano —, `trascritta` con testo vuoto, `nonCapito`, `compilazioneFallita`) |

### Piano

| Evento | Proprietà | Domanda di prodotto | Dove si emette |
|---|---|---|---|
| `piano_aperto` | `tipo` ∈ fisso, variabile, nessuno ("Piano in elaborazione") | quanti guardano il piano e quanto spesso; quanti lo aprono prima che esista | `app/(abbonato)/piano.tsx` (una volta per apertura della scheda, appena il piano è noto) |
| `sostituzione_chiesta` | `esito` ∈ alternative, nessuna_alternativa, non_riconosciuto, errore; `tempo` (fascia); `in_casa` (booleano: il cliente aveva scritto qualcosa) | funziona la sostituzione? quanto spesso non trova nulla? quanto aspetta il cliente? serve il campo "in casa"? | `servizi/sostituzione.ts` (`trovaAlternative`, a risposta ricevuta) |
| `ricette_idee` | `esito` ∈ idee, nessuna_idea, errore; `tempo` (fascia) | quanti chiedono idee; quante richieste finiscono senza idee o in errore; tempi | `servizi/ricette.ts` (`trovaIdee`) |
| `ricetta_aperta` | `origine` ∈ nuova (appena preparata), salvata (da "Le tue ricette") | imbuto idee → ricetta vista; le ricette salvate vengono riaperte? | `app/ricetta.tsx`, `app/ricette/[id].tsx` |
| `ricetta_salvata` | — | quante ricette vengono salvate rispetto a quelle viste | `app/ricetta.tsx` ("Salva ricetta" riuscito) |

### Revisioni

| Evento | Proprietà | Domanda di prodotto | Dove si emette |
|---|---|---|---|
| `revisione_aperta` | — | le revisioni vengono aperte? (confronto con le righe `sent` del database) | `servizi/useLetturaRevisione.ts` (dopo `segnaAperta`) |
| `revisione_letta` | — | quante aperture arrivano in fondo ("Hai letto tutta la revisione.") | `servizi/useLetturaRevisione.ts` (`onFondoRaggiunto`, una volta per apertura) |

### Notifiche

| Evento | Proprietà | Domanda di prodotto | Dove si emette |
|---|---|---|---|
| `notifica_aperta` | `tipo` ∈ nutritionist_comment, review_sent, review_unlocked, holiday_replacement, plan_sent, diary_reminder, measurement_update, weight_update, consulenza_domani, consulenza_tra_un_ora, controllo_domani, controllo_tra_un_ora (dal 12/12/2026: i promemoria di consulenze e visite di controllo, cioè i tipi `consultation_reminder_day_before`, `consultation_reminder_hour_before`, `control_visit_reminder_day_before`, `control_visit_reminder_hour_before`), diary_start_checkin, diary_start_value, diary_pause_restart, diary_pause_not_perfect, diary_pause_progress (dal 30/12/2026: le notifiche degli esperimenti "Partire bene" e "Non fermarsi", con lo stesso nome del database), altro; `origine` ∈ sistema (banner, tendina, app chiusa), campanella (elenco nell'app) | tasso di apertura per tipo (confronto con `push_delivery_events`); i promemoria portano a un diario condiviso nella stessa sessione? Le notifiche degli esperimenti vengono aperte, e quale di più? | `servizi/aperturaNotifiche.ts` (tocco di sistema), `servizi/useNotifiche.ts` (riga della campanella) |

### Errori e tempi

| Evento | Proprietà | Domanda di prodotto | Dove si emette |
|---|---|---|---|
| `errore_chiamata` | `funzione` ∈ avvio, diario_salva, diario_condividi, piano, trascrivi, compila, alternative, idee, ricetta e, dal 12/12/2026, le funzioni della prenotazione: lead (creazione, risposte, assegnazione, orario desiderato), anteprima, orari, registrazione, conferma, riprenotazione e, dal 13/12/2026, richiesta_link (`checkout-v2`, azione `richiedi_link`); `codice` (elenco chiuso: `rete`, `tempo_scaduto`, `risposta_non_valida`, `sessione_assente`, i codici stabili del server degli agenti, i codici stabili delle funzioni della prenotazione — `lead_expired`, `email_exists`, `slot_taken`, `not_eligible`…, elenco in `CODICI_ERRORE`; i dettagli degli errori di `checkout-v2` non sono nell'elenco (chiuso a 64 valori) e valgono `altro` —, `http_4xx`, `http_5xx`, `altro`) | quanto pesa la rete nei fallimenti; quali funzioni del server falliscono e con quale codice (il dettaglio è in Sentry e nei registri del server) | `servizi/analisi.ts` (`registraChiamata`) dalle chiamate al server degli agenti in `racconta.ts`, `sostituzione.ts`, `ricette.ts`; funzione del piano in `piano.ts`; scritture del diario in `giornate.ts` e `condivisione.ts`; lettura di avvio in `app/index.tsx`; prenotazione: client avvolto in `servizi/prenota.ts`, orari e conferma in `servizi/usePrenotazione.ts`, richiesta del link in `servizi/useRiprenotazioneLink.ts` (ogni risposta non riuscita, anche quelle che hanno già un evento proprio; restano anche in Sentry) |
| `attesa_lunga` | `funzione` (come sopra); `secondi` (fascia, da `10_20s` in su) | quanti vedono "Ancora qualche secondo…"; quali funzioni superano i 10 s e di quanto | `servizi/analisi.ts` (`registraChiamata`: ogni chiamata, riuscita o no, oltre i 10 s) |
| `prova_analisi` | — | nessuna: serve solo a verificare che gli eventi arrivino (pagina `/sviluppo/monitoraggio`, in sviluppo o con `EXPO_PUBLIC_PAGINA_MONITORAGGIO=1`) | `app/sviluppo/monitoraggio.tsx` |

## Cosa non si misura (per scelta)

- Schermate viste (`$screen`), tocchi, durata per schermata: richiederebbero la cattura automatica o il nome della rotta a
  ogni cambio; rimandati finché non serve una domanda precisa.
- Accesso (esiti del login, recupero password): la schermata è prima dell'app; si misurerà con un evento dedicato se serve.
- Stato del cliente con l'app completa (abbonato, consulenza in programma), Account (promemoria, eliminazione), menu, peso e
  misure: rimandati. Dal 12/12/2026 si misurano invece la prenotazione in app, la conferma, la riprenotazione gratuita e le
  schermate di stato bloccate (sezione sopra).
- Nella prenotazione: le risposte, i rami GLP-1 e DCA, la nutrizionista assegnata, il giorno e l'ora scelti, i campi
  dell'account, il reinvio dell'email di conferma.
- Qualunque cosa richieda un identificativo della persona (percorsi del singolo cliente tra funnel e app, §C3 del censimento).

## Verifica

- Test: `npm test` in `apps/app` (`src/core/analisi/eventi.test.ts`: nomi stabili, nessun testo libero, nessun
  identificativo, filtro in uscita, fasce, disattivazione in sviluppo).
- Sul telefono o sull'emulatore con `EXPO_PUBLIC_POSTHOG_IN_SVILUPPO=1` nel `.env`: la pagina `/sviluppo/monitoraggio`
  mostra "analisi (PostHog): attiva", il codice anonimo dell'installazione e il pulsante dell'evento di prova; su PostHog
  (Activity, filtro per `distinct_id`) si vedono gli eventi con le sole proprietà del catalogo più quelle tecniche dell'SDK.

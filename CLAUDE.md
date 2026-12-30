# Balanced · app clienti nativa

## Cos'è il progetto

App clienti nativa Balanced per iOS e Android, costruita con Expo (SDK 58),
TypeScript strict ed Expo Router. Sostituirà la web app Lovable
(`balanced-client-app-lovable`). Repository GitHub privato:
`ggalessmarcgg/balanced-client-app`. Build locale sul Mac con Xcode 27.

Documenti di riferimento nel progetto Claude (da leggere prima di proporre
qualsiasi cosa): `piano-app-balanced`, `mappa-app-balanced`,
`contratto-lettura-piani-app`, `piano-sviluppo-app`,
`mappa-dismissione-webapp`, `step0-censimento-app`.

## Metodo

- **Censimento in sola lettura prima di proporre.** Prima di ogni modifica si
  legge e si riferisce cosa esiste; solo dopo si propone.
- **Solo dopo approvazione esplicita di Alessmarc:** migrazioni SQL,
  scritture sul database, deploy, build, pubblicazioni e push su GitHub.
- **Migrazioni:** prima come file nel repo (solo additive: niente drop,
  rename o modifiche distruttive), poi applicate via MCP, identiche al file.
- **Migrazioni e scritture sul database si applicano dalla chat di progetto**
  (Claude.ai), mai da Claude Code: qui si salvano solo i file in
  `supabase/migrations/`, con lo stesso testo e la stessa versione applicati
  in produzione, e si verifica via MCP in sola lettura che l'oggetto esista.
- **Edge Function esistenti:** non si modificano né si rideployano senza
  censimento e approvazione.
- **Prima di scrivere su una tabella** si ispezionano trigger, policy RLS e
  consumatori (CRM, cron, altre app).
- **Prove solo con entità sintetiche:** account
  `aless.marchetto6+<tag>@gmail.com`. Mai push notification o scritture di
  prova verso clienti reali.
- **Segreti mai nel repo:** niente chiavi, token o `.env` tracciati; il
  `.gitignore` li esclude in ogni forma.

## Principio

Compatibili sui dati, efficienti nel resto.

- **Compatibili sui dati:** campi, valori e formati devono restare quelli che
  CRM, trigger e cron si aspettano. Non si inventano stati, enum o formati
  paralleli.
- **Efficienti nel resto:** scritture minime, letture mirate (select dei soli
  campi necessari), cache lato client, indici e policy leggere.

## Design

- **Figma prima del codice.** File `gEx2IMz69sIuUnOYkLBjcf`, pagine
  "📱 App iOS Android" (schermate, `414:39`), "🧩 Componenti · App nativa"
  (componenti, `418:2`), "🧱 Foundations · App nativa" (token, `413:2`).
  L'elenco completo di sezioni e schermate con i node-id è in
  `docs/figma-indice.md`.
- **Si parte sempre dagli ID.** L'elenco pagine del connettore Figma
  (`get_metadata` senza nodeId) restituisce solo la prima pagina del file:
  non cercare le pagine per nome, usare i node-id sopra o quelli
  dell'indice.
- **Fedeltà pixel-perfect** verificata con confronto a schermo tra Figma e
  simulatore prima di dichiarare chiusa una schermata.
- **Nessun valore scritto a mano se esiste il token:** colori, font,
  spaziature e raggi vengono dai token del design system (dallo step 2).
  Allo step 1 la schermata provvisoria non definisce alcun valore visivo.

## Token del design system

- Unica fonte: Figma. In codice i token stanno in `apps/app/src/ui/theme/`:
  `figma-tokens.json` (fotografia in sola lettura) → `tokens.generated.ts`
  (generato) → `index.ts` (punto d'ingresso: `import { colori, spazio, testi,
  icone } from '@/ui/theme'`). Nessun valore visivo scritto a mano fuori da
  `src/ui/theme`: la regola ESLint `no-restricted-syntax` blocca i colori
  letterali (esadecimali, `rgb()`/`rgba()`, nomi CSS) in `app/` e `src/`.
- **Rigenerare quando Figma cambia** (solo lettura su Figma):
  1. Eseguire nel connettore Figma (`use_figma`, file `gEx2IMz69sIuUnOYkLBjcf`)
     il contenuto di `apps/app/scripts/figma/01-variabili-stili.js` e incollare
     il risultato nelle chiavi omonime di `figma-tokens.json` (`collections`,
     `variables`, `textStyles`, `paintStyles`, `effectStyles`).
  2. Eseguire `apps/app/scripts/figma/02-icone.js` (pagina Componenti `418:2`)
     e incollare il risultato in `icons`; aggiornare `letturaDel`.
  3. Dentro `apps/app`: `npm run tokens`, poi `npm run typecheck` e `npm run lint`.
  4. Un font o uno stile nuovo in Figma richiede di aggiornare la mappa `FONT`
     in `scripts/tokens/genera-token.mjs` e il caricamento in `src/ui/theme/font.ts`.
- **Font**: DM Sans e DM Serif Display dai pacchetti `@expo-google-fonts` (dimensione
  ottica predefinita 14) più tre istanze statiche alla dimensione ottica che Figma
  applica agli stili grandi (`assets/font`: 40pt SemiBold per Display 44, 36pt
  SemiBold per H1 Accesso, 32pt Regular per H1), ricavate dal font variabile
  ufficiale con fontTools (procedura e licenza in `assets/font/README.md`). Il
  generatore sceglie l'istanza con `ISTANZE_OTTICHE`; uno stile nuovo sopra i 24 px
  richiede una nuova istanza.
- **Limite unico all'ingrandimento del testo di sistema: 1,3** (`LIMITE_INGRANDIMENTO_TESTO` in `src/ui/Testo.tsx`, decisione del
  1/11/2026): `Testo` passa `maxFontSizeMultiplier`, i campi lo prendono da `PROPRIETA_CAMPO`, i rari `Text` annidati
  (`TitoloAccento`, nota del Login, nota del pannello orari) lo dichiarano; anche lo spazio extra di `Testo` usa la scala limitata.
  Oltre 1,3 (Android fino a 2,0, iPhone fino ad AX5) i testi restano come a 1,3: barra di navigazione e card delle statistiche su una
  riga. Un `Text` nuovo fuori da `Testo` deve dichiararlo.
- **Testi sempre con il componente `Testo`** (`src/ui/Testo.tsx`, prop `stile`): applica
  lo stile e la correzione verticale per stile di `src/ui/theme/testo-correzioni.ts`,
  misurata con il confronto a pixel (su iOS, con interlinea ≤ altezza naturale del font,
  i glifi stanno più in alto che in Figma). Da rimisurare se cambiano font,
  interlinee o versione di React Native. Su iOS il testo viene inoltre ritagliato al
  riquadro di riga: per gli stili con interlinea sotto l'altezza naturale (H1, Display,
  Accento serif, H1 Accesso) `Testo` allarga il riquadro con un padding verticale
  compensato da margini negativi, altrimenti accenti e discendenti spariscono
  (verifica: `/sviluppo/titoli`, esiti in `step3-confronti/titoli/`). Su Android il padding da solo non basta: la TextView
  ritaglia il disegno al riquadro delle righe, quindi per gli stessi stili `Testo` aggiunge `overflow: 'visible'` (31/10/2026,
  vedi la sezione dello step 6).
- **Icone**: tratto unico per misura (`misura/12`: 16 → 1,33, 20 → 1,67, 24 → 2,
  32 → 2,67, 36 → 3), lo stesso in Figma. I componenti icona in Figma seguono la
  versione Lucide installata (`lucide-react-native`): se un aggiornamento cambia un
  disegno, si riallinea Figma (scrittura approvata caso per caso), non l'app.
- Conversioni fatte dal generatore: interlinea e spaziatura da percentuale a
  pixel (`fontSize × %`), colori con alfa in `rgba()`, gradienti da
  `gradientTransform` a punti `inizio`/`fine` relativi (0–1), icone con chiave
  `"misura/nome"` e nome Lucide dalla descrizione del componente. Gli stili
  senza prefisso `App/` (Intro title, Heading, Body…) sono del funnel web e
  non vengono generati. Le opacità di livello (`opacitaLivello`) non sono
  variabili in Figma: vengono da `docs/figma-pulizia.md`. I colori decisi in
  codice (`coloriCodice`, es. `sfondoBarraAndroid`) sono una variabile Figma di
  base più un'alfa, risolti dal generatore.
- **Effetto vetro** (Barra di navigazione, `App/Vetro` in Figma): su iOS vetro
  nativo con `expo-glass-effect` (Liquid Glass, iOS 26+) e tinta `sfondo/barra`;
  su Android e dove il vetro non è disponibile fondo `sfondo/card` al 90 % senza
  sfocatura (`coloriCodice.sfondoBarraAndroid`). Decisione del 19/10/2026.

## Tastiera (regola unica per tutta l'app)

Vale per diario, pannello di modifica, login, recupero password, email non confermata e
ogni schermata futura con campi di testo (decisione del 20/10/2026). In codice:
`react-native-keyboard-controller` (`KeyboardProvider` in `app/_layout.tsx`,
`KeyboardAwareScrollView` in `Pagina` e nel `PannelloDalBasso`), costanti e proprietà
comuni dei campi in `src/ui/tastiera.ts`.

- **Il campo a fuoco sta subito sopra la tastiera** con un piccolo margine
  (`MARGINE_SOPRA_TASTIERA`, 16): la pagina o il pannello scorrono da soli; mentre
  si scrive e il campo si allunga, lo scorrimento segue il cursore. **Campi lunghi**
  (decisione del 23/10/2026): se il campo è più alto dello spazio libero sopra la
  tastiera, a stare sopra la tastiera è la **riga del cursore**, seguita mentre si scrive
  o si tocca in un altro punto del testo (anche verso l'alto se la riga finisce sotto la
  barra di stato); con i campi brevi resta la regola del campo intero. Posizione del
  campo e del cursore dal thread dell'interfaccia (`useReanimatedFocusedInput`,
  `useFocusedInputHandler` di keyboard-controller, regole pure in
  `src/core/tastiera/cursore.ts`), limitate allo scorrimento che contiene il campo
  (tag dello ScrollView genitore o campo registrato nel contesto); scorrimenti animati,
  mai a scatti. **Cambio di campo con la tastiera aperta**: un solo punto scorre
  (`portaInVista`, sul thread dell'interfaccia), sempre della sola differenza calcolata
  dalle posizioni correnti (`spostamentoPerCampo`, idempotente); il gestore della tastiera
  non applica lo scorrimento proporzionale quando riceve un nuovo "mostra" alla stessa
  altezza (difetto del 23/10/2026: doppia spinta al cambio di campo). Il JS misura solo il
  contenitore del campo (campo più ciò che deve restare visibile, es. "Invia"), mai scorre.
- **Lo scorrimento non chiude la tastiera** (`keyboardDismissMode="none"`).
- **La tastiera si chiude solo** toccando fuori dai campi
  (`keyboardShouldPersistTaps="handled"`) oppure con "Avanti", "Chiudi", "Invia" o il
  tasto Invio dove previsto. Il tocco fuori dai campi lo gestisce `ChiudiCampiAlTocco`
  (`src/ui/tastiera.tsx`, intorno a tutta la `Pagina` e al foglio del `PannelloDalBasso`,
  regola pura in `src/core/tastiera/tocco.ts`): un tocco su qualunque punto non interattivo
  toglie il fuoco al campo e chiude la tastiera anche senza tastiera software (tastiera
  fisica, simulatore con la tastiera spenta), dove lo ScrollView di React Native da solo non
  lo farebbe (difetto del 23/10/2026: il cursore restava nel campo). Nei moduli Invio passa al campo successivo
  (`returnKeyType="next"`, `submitBehavior="submit"`, `inputRef`) e dall'ultimo campo
  esegue l'azione (nel Login da email a password, dalla password "Accedi").
- **I piedi fissi non salgono sopra la tastiera**: i pulsanti in fondo a una schermata
  o a un pannello restano al loro posto, coperti, e tornano visibili quando si chiude.
  Mai `KeyboardAvoidingView`. Lo scorrimento tiene conto del piede con
  `extraKeyboardSpace` negativo (altezza del piede + area sicura).
- **Aspetto chiaro** (`keyboardAppearance="light"`, l'app è solo in tema chiaro) e
  nessuna zona scura tra contenuto e tastiera: lo sfondo sopra e dietro la tastiera è
  quello della schermata o del pannello (per questo il pannello dal basso è uno strato
  sopra la pagina, non un Modal).
- I campi usano sempre `PROPRIETA_CAMPO` (tastiera chiara, cursore e selezione nel
  colore dell'azione, segnaposto). Verifica con la tastiera software del simulatore
  (Device Hub › Dispositivo › Tastiera) sulle rotte di sviluppo `login-tastiera`,
  `oggi-2-pasti`, `oggi-2-pasti-spuntini`, `oggi-5-commento-tastiera`,
  `giornate-5-modifica`.

## Stati trasversali (Caricamento, Senza connessione, Errore di caricamento, Notifica breve)

- Compaiono **dentro la pagina in cui si trova il cliente** e ne rispettano la
  struttura (barra superiore, titolo, margini). La **barra di navigazione c'è
  solo se la pagina ce l'ha**, cioè solo nell'app dell'abbonato (stato J).
  All'avvio (stato ancora non noto), nel login, nelle schermate di accesso e in
  tutte le schermate dei non abbonati: senza barra, barra superiore con il solo
  logo. I disegni "Trasversali" in Figma (`563:4516`) mostrano il caso
  dell'abbonato. In codice: `StrutturaPagina` in
  `src/ui/schermate/SchermateTrasversali.tsx` (`barraSuperiore`,
  `barraNavigazione`), predefinito senza barra. Vale anche per le pagine future.
- **Avviso connessione nelle schede dell'app completa** (12/12/2026, Trasversali 563:4517): Oggi, Revisioni, Account e il Piano
  "prima del percorso" (fase `primaDelPercorso` con `senzaRete`, dove il Piano non legge nulla) mostrano
  l'`AvvisoConnessione` (`nelContenuto`) in cima al contenuto, sopra i dati salvati, quando l'ultima lettura è fallita per la
  rete. Il segnale è uno solo (`src/servizi/connessione.ts`: `segnaConnessione`, `useSenzaRete`) e lo aggiornano le letture che
  già si fanno (stato del cliente all'avvio e a ogni ritorno in primo piano, diario di oggi, revisioni): nessuna chiamata in
  più, nessun ascolto della rete. Le rotte passano `senzaRete` alle schermate. La bozza del diario resta sul telefono e
  riparte alla prima lettura riuscita. L'avviso compare qualche secondo dopo il rientro (supabase-js ripete le letture
  fallite prima di restituire l'errore) e sparisce alla prima lettura riuscita. Piano e Le tue ricette tengono il loro
  `daCache`. Verifica bloccando `fetch` dal debugger (lasciando passare PostHog, altrimenti il riquadro di LogBox copre la
  barra): `~/Desktop/censimenti-app/journey-fase3-prove-account/senza-rete/`.
- Notifica breve: 16 sopra l'area sicura inferiore, margini 20
  (`NotificaInBasso`); nelle pagine con la barra di navigazione sta sopra la barra.
- Contatti del supporto: si **copiano** negli appunti (`expo-clipboard`, icona
  Copia) con Notifica breve di conferma; nessun reindirizzamento fuori dall'app.

## Verifiche a schermo e rotte di sviluppo

- Rotte solo di sviluppo (`Stack.Protected guard={__DEV__}` in `app/_layout.tsx`,
  mai nelle versioni per i clienti): `/sviluppo/componenti?sezione=Colori|Misure|Testi|Icone`
  (pagina dei componenti, dal lotto 2 anche le sezioni dei componenti: `?sezione=Pulsante`,
  `Riga elenco`, …), `/sviluppo/stati` (elenco) e `/sviluppo/stati?stato=H` (una schermata dello
  step 3 con dati finti, chiavi in `src/ui/sviluppo/PaginaStati.tsx`), `/sviluppo/confronto-testi` e `/sviluppo/confronto-icone`
  (celle su fondo `sfondo/card` per il ritaglio automatico dei confronti),
  `/sviluppo/confronto-componenti?componente=<nome>` (varianti in colonna per il confronto
  con il set Figma; esiti in `~/Desktop/censimenti-app/step2b-confronti/lotto2/` e `lotto3/`).
- `xcrun simctl openurl` con lo schema `balanced://` fa comparire il dialogo di
  sistema «Open in Balanced?», che non si può confermare senza permessi di
  accessibilità. Per aprire una rotta negli screenshot automatici si usa la
  variabile `EXPO_PUBLIC_ROTTA_SVILUPPO=/sviluppo/...` (letta solo in `__DEV__`
  da `app/index.tsx`), riavviando Metro: script
  `~/Desktop/censimenti-app/strumenti/apri-rotta.sh "<rotta>" <uscita.png>`.
- Confronto a pixel Figma ↔ simulatore (3×): `~/Desktop/censimenti-app/strumenti/`
  (`confronta-png.mjs`, `ritaglia-celle.mjs`, `componi-su-fondo.mjs`,
  `confronto-lotto1.sh`); esiti in `~/Desktop/censimenti-app/step2b-confronti/`.
- Icone: componente `Icona` (`src/ui/icone`), `nome` italiano + `misura` dai
  token; tratto e colore di Figma per ogni icona; Lucide via
  `lucide-react-native` con `absoluteStrokeWidth`, le non Lucide come SVG.

## Architettura

- Workspace npm con l'app in `apps/app`. Server e regole condivise si
  aggiungeranno come altri workspace quando serviranno.
- `apps/app/app/` → rotte di Expo Router (ogni file è una schermata,
  `_layout.tsx` definisce i navigator). Niente logica o componenti qui.
  Le schede dell'abbonato (Oggi `/abbonato`, Piano `/piano`, Revisioni
  `/revisioni`, Account `/account`) stanno nel gruppo `app/(abbonato)/`, il cui
  layout rende **una sola barra di navigazione persistente** (`Slot` sotto, barra
  sopra, portale degli elementi sovrapposti ancora sopra:
  `src/ui/schermate/Sovrapposti.tsx`); le schermate passano tra le voci con
  `router.replace` e la barra anima l'evidenza. Le `BarraNavigazioneFissa` delle
  schermate rendono nulla dentro il gruppo (servono alla pagina di sviluppo). Voce
  ↔ percorso in `src/core/navigazione/voci.ts`. Le pagine senza barra (lettura
  della revisione `/revisione/<id>`, storico, racconta) stanno fuori dal gruppo.
  Verifica dell'animazione senza accesso: `/sviluppo/schede/oggi?ciclo=1`.
- `apps/app/src/ui/` → componenti React Native di presentazione. Possono
  importare da `core/`.
- `apps/app/src/core/` → TypeScript puro: tipi, validazioni, macchine a
  stati, client API. **Nessun import da React, React Native, Expo, `ui/` o
  `servizi/`** (come in `onboarding-v2`); la regola è imposta da ESLint. Gli
  import relativi interni a `core` portano l'estensione `.ts`, così i test
  girano con `node --test` senza bundler (`npm test` dentro `apps/app`,
  file `*.test.ts` accanto al modulo).
- `apps/app/src/servizi/` → collegamento ai servizi esterni (client Supabase,
  sessione nel portachiavi, lettura dello stato, accesso, contatti): l'unico
  posto che importa `@supabase/supabase-js` ed `expo-secure-store`; usa
  `core/` e viene usato dalle rotte in `app/`.
- Alias `@/*` → `apps/app/src/*`.
- **Dipendenze pinnate** a versione esatta (niente `^` o `~`);
  `package-lock.json` tracciato. Nuovi pacchetti con `npx expo install`,
  poi si rimuove il range nel `package.json`.
- **TypeScript strict** (`strict`, `noUncheckedIndexedAccess`).
- Cartelle native `ios/` e `android/` generate da `expo run:*` e ignorate
  da git (prebuild continuo): le modifiche native passano da `app.json` e
  dai config plugin, mai a mano dentro `ios/`.
- Identificativo app provvisorio `it.joinbalanced.app` (iOS e Android), da
  confermare prima dello step 3.

## Commit

In italiano, Conventional Commits con scope:
`feat(auth): …`, `fix(piani): …`, `docs(readme): …`, `chore(deps): …`,
`style(ui): …`, `refactor(core): …`. Un commit per unità logica. Mai push
senza approvazione esplicita.

## Comandi

Dalla radice del repository:

```bash
npm install                 # dipendenze di tutto il workspace
npm run start               # dev server Metro
npm run ios                 # prebuild + build + avvio su simulatore (Xcode)
npm run lint                # ESLint (configurazione ufficiale Expo)
npm run typecheck           # tsc --noEmit
```

Dentro `apps/app`: `npm test` esegue i test di `src/core` con il test runner
di Node (nessuna dipendenza).

Dentro `apps/app`:

```bash
npx expo run:ios --device "iPhone 17"   # scegliere un simulatore preciso
npx expo start --ios                     # solo Metro, riusa l'app già installata
npx expo-doctor                          # diagnosi dipendenze e config
npx expo install --fix                   # riallinea versioni alla SDK
```

## Accesso e stati (step 3)

- Supabase: URL e chiave pubblica "default" (`sb_publishable_…`) in `apps/app/.env`
  (non versionato; nomi in `.env.example`), letti da `src/servizi/supabase.ts`.
  Login con `signInWithPassword`; nessuna registrazione né accesso da link
  nell'app. Reinvio del link di conferma (`auth.resend` tipo `signup`) e recupero
  password (`resetPasswordForEmail`) con gli stessi redirect web di funnel e
  web app (`src/core/accesso/costanti.ts`).
- Sessione nel portachiavi (`expo-secure-store`) a pezzi da 1,8 KB
  (`src/servizi/archivio.ts`, logica in `src/core/sessione/pezzi.ts`), rinnovata
  in automatico con l'app in primo piano. "Esci" = `signOut` globale + svuotamento
  della cache locale.
- **Tre archivi locali** (decisione del 21/10/2026), `src/servizi/archivio.ts` e
  `src/servizi/archivioFile.ts` (`expo-file-system`):
  1. portachiavi: solo ciò che è piccolo e sensibile (sessione, stato del cliente,
     profili delle nutrizioniste);
  2. cartella cache della sandbox (`balanced-cache/`): dati già sul server,
     rigenerabili (diario di oggi, settimana, giornate, primo diario, revisioni con i
     testi); il sistema può svuotarla quando manca spazio;
  3. cartella documenti della sandbox (`balanced-attesa/`): copie di sicurezza delle
     modifiche non ancora confermate dal server (bozza del diario, modifiche di
     giornate condivise, "letto" dei commenti, aperture e letture delle revisioni);
     il sistema non la svuota e l'app non cancella mai una copia prima della
     conferma: il file si aggiorna per fusione per data
     (`src/core/diario/attesa.ts`), anche la pulizia delle cache dei giorni passati
     non la tocca; le bozze di giorni passati si salvano alla prima apertura di Oggi.
  Tutti e tre si svuotano all'uscita. **"Esci"** (`useAzioniStato`, `src/servizi/attesa.ts`):
  prima prova a inviare le modifiche in attesa (bozza, giornate modificate, "letto"
  dei commenti, aperture e letture delle revisioni); se ne restano (es. senza rete)
  chiede conferma con il `Dialogo` ("Hai modifiche non ancora salvate" / "Se esci ora
  andranno perse." / "Esci comunque" · "Annulla") e solo con "Esci comunque" esce e
  cancella tutto. Con la rete attiva nessun avviso.
- **Dialogo** (`src/ui/Dialogo.tsx`): Pannello dal basso con titolo H2, testo Body e
  due azioni terziarie centrate (Figma 499:2568, "Elimina account"); l'azione sicura
  a sinistra in Etichetta (`Pulsante` livello `terziarioEvidenziato`).
- **Barra di navigazione**: al cambio di voce l'evidenza scorre e i colori si
  dissolvono in 300 ms ease-out (`TRANSIZIONI.tacchetteMs`, come le tacchette del
  diario); con "Riduci movimento" l'evidenza salta e resta una dissolvenza breve.
- Smistamento: una sola lettura (`clients` per `user_id` con lead, nutrizionista e il campo calcolato
  `stato_accesso`, colonne esplicite in `src/core/stato/letture.ts`) → `calcolaStato` (`src/core/stato/stato.ts`,
  stati A–M: dal 10/12/2026 traduce soltanto `stato_accesso.situazione`, vedi «Nuova customer journey») → rotta in
  `src/servizi/rotte.ts`. Mai `select *`, mai `nutritionist_id` dal lead.
- Account di prova: tabella in `docs/account-prova.md` (senza password); le
  scritture le applica la chat di progetto.

## Nuova customer journey · Fase 1, lotto 1 (10/12/2026): regola di accesso e stati

- Riferimenti: censimento `~/Desktop/censimenti-app/censimento-fase1-accesso-stati.md`; migrazioni
  `supabase/migrations/20261210195215_consulenze_momento_annullamento.sql` (`appointments.cancelled_at`) e
  `20261210195301_stato_accesso_cliente.sql` (funzione `public.stato_accesso(clients)`), applicate dalla chat di progetto.
- **La regola di accesso sta nel database, in un solo punto.** `stato_accesso` è un campo calcolato di PostgREST: si legge
  nella stessa select su `clients` (`SELEZIONE_STATO`) e restituisce `{ situazione, app_completa, consulenza, calcolata_il }`.
  L'app non calcola nulla su appuntamenti, orari o soglie (paracadute 24 ore, blocco 30 giorni, preavviso 24 ore sono
  costanti della funzione SQL): `calcolaStato` traduce la situazione con `CODICE_PER_SITUAZIONE` (`abbonato` → J,
  `consulenza_in_programma` → F, `da_confermare` → C, `da_confermare_orario_passato` → D, `consulenza_svolta` → H,
  `percorso_concluso` ed `ex_abbonato` → K, `consulenza_non_svolta` e `annullata_tardi` → I, `annullata_con_preavviso` → M,
  riga assente → L; situazione non riconosciuta → N o O, vedi il lotto 2). Una situazione nuova nel database va aggiunta lì
  (e al test).
  Lo stesso campo lo legge il server degli agenti (`balanced-client-agents/src/shared/identita.js`).
- **Unica regola "app completa"**: `haAppCompleta(stato)` in `src/core/stato/stato.ts` (J oppure F). La usano le dieci
  rotte riservate, la barra di navigazione (`app/(abbonato)/_layout.tsx`), il menu e `aperturaNotifiche.ts`. Mai più
  `codice === 'J'` per decidere l'accesso. `eAbbonato(stato)` (solo J) resta per ciò che dipende dall'abbonamento:
  contatto diretto della nutrizionista e card dell'abbonamento dell'Account (per F: "Non attivo" senza chiamare
  `get-client-subscription`, statistiche vere, barra come l'abbonato).
- **F = consulenza in programma, app completa** (rotta `/abbonato`); porta `appuntamento` dalla consulenza di
  `stato_accesso` (per il promemoria del lotto 2). G resta in memoria dopo la conferma nell'app (rotta
  `/stato/consulenza-confermata`): "Torna alla home" rilegge lo stato e porta all'app completa.
- **Stato riletto a ogni ritorno in primo piano, in tutti gli stati**: `useStatoInPrimoPiano` nel layout radice →
  `rileggiStatoInPrimoPiano` (`src/servizi/statoCliente.ts`). Una sola lettura alla volta (`leggiStato` condivide quella
  in corso); se il codice cambia si chiudono le pagine sopra e si va alla rotta dello stato nuovo, altrimenti nessuna
  navigazione. Non parte senza uno stato già letto, né in G; durante il carosello aggiorna lo stato senza navigare.
- **Senza rete** vale l'ultimo stato ricevuto così com'è (la riga salvata in `balanced.stato` contiene `stato_accesso`):
  nessun ricalcolo con l'ora corrente. Le copie salvate prima del 10/12/2026 (senza `stato_accesso`) non si usano.
- **Schermate bloccate** (Figma, sezione "13 · Nuova journey · Stati e riprenotazione"; `src/ui/schermate/SchermateStato.tsx`
  su `SchermataStatoSupporto`): H Journey 4 `1043:9396`, K Journey 5 `1043:9464`, I Journey 6 `1043:9532`, M Journey 8
  `1043:9668` (rotta `/stato/consulenza-annullata`, dalla Fase 4a con "Scegli un nuovo orario": vedi la sezione della
  riprenotazione gratuita). In H in fondo solo "Esci"; in I e K dalla Fase 4b anche "Riprenota la consulenza" (vedi la sezione
  della riprenotazione con il link). **Regola degli store: in questi stati nessun riferimento al pagamento.**
- **Storico**: alla condivisione il primo diario si imposta solo se l'app sa già che il cliente non ne aveva
  (`primoDiarioDopoCondivisione` in `src/core/diario/storico.ts`); se è ancora sconosciuto lo storico lo legge dal database.
- Sviluppo: `/sviluppo/situazione` (solo `__DEV__`) forza la situazione dell'account in sessione (`forzaSituazione`, anche
  `riga_assente` per L) senza scrivere dati: vale per le riletture in primo piano, sparisce al riavvio. Pagina degli
  stati: `/sviluppo/stati?stato=H|I|K|M|L`.

## Nuova customer journey · Fase 1, lotto 2 (10/12/2026): prima del percorso, tutorial di Oggi, situazione sconosciuta

- **"Prima del percorso" = stato F** (consulenza in programma, non abbonato): unica regola `primaDelPercorso(stato)` in
  `src/core/stato/stato.ts`. Piano e revisioni si leggono solo con `leggeContenutiDelPercorso(stato)` (J e N): il
  controllo sta in un solo punto per servizio (`aggiornaPiano` in `src/servizi/piano.ts`, `aggiornaStatoRevisioni` in
  `src/servizi/revisioni.ts`) e le rotte di F non montano `usePiano` né `useRevisioni`. L'abbonato resta invariato.
- **Oggi**: `PromemoriaConsulenza` (`src/ui/diario/`, Figma 1062:462, vetro, icona Calendario semplice) in cima, prima della
  Card diario, con i dati di `stato_accesso.consulenza` già nello stato (nessuna lettura in più): `promemoriaConsulenza` in
  `src/core/appuntamenti/appuntamenti.ts` dà le stesse etichette di Menu · Appuntamenti (mese minuscolo, "Oggi" il giorno
  stesso, orario = inizio + 40 minuti). Tocco → `/appuntamenti`. La rotta osserva lo stato con `useStatoCliente` (notifica
  solo se cambia). L'andamento resta come per l'abbonato.
- **Piano** (Journey 2, 1043:9304): fase `primaDelPercorso` di `SchermataPiano`, "Il tuo piano arriverà dopo la consulenza"
  con la frase neutra "La tua nutrizionista lo preparerà dopo la videochiamata con te." (nessuna declinazione per genere).
  **Revisioni** (Journey 3, 1043:9342): `CardPrimaDelPercorso` (`src/ui/revisioni/`) al posto della card "Inizia", con il
  `Messaggio` tipo `nutrizionista` (1062:455; `dentroCard` = senza fondo, testo attenuato). Account di F: "Revisioni
  ricevute" a 0 senza lettura.
- **Tutorial di Oggi** (regole pure in `src/core/diario/tutorialOggi.ts`, servizio e hook `src/servizi/tutorialOggi.ts`,
  chiave nel portachiavi `balanced.oggi.tutorial.<client_id>` = `{ diario, legenda }`, resta dopo "Esci"): "diario" sotto la
  Card diario solo per F (Tutorial 8, 1073:9810); "legenda" sotto la Card settimana per tutti (Tutorial 7, 1071:9778,
  `LegendaGiornate` in `src/ui/diario/`), la prima volta che la settimana ha un giorno diverso da oggi approvato o da
  rivedere. **Uno solo per apertura di Oggi**: se spettano entrambi prima il diario, la legenda all'apertura successiva.
  Compaiono con la card del diario chiusa e nessun pannello aperto. `Suggerimento` e `Tutorial` accettano `contenuto` al
  posto del testo.
- **Fumetto sotto l'elemento**: `useRiquadroTutorial(attivo, { spazioSotto })` con `collegaScorrimento` sulla `Pagina` scorre
  di quanto manca prima di mostrare il tutorial (`scorrimentoPerSpazioSotto` in `src/core/tutorial/riquadro.ts`, sopra
  l'area sicura inferiore); se il fumetto misurato esce ancora dal fondo (testo di sistema ingrandito), `Tutorial adatta`
  scorre di nuovo, al massimo due volte. Nessuna variante con la punta in basso.
- **Situazione sconosciuta**: una situazione che questa versione non conosce (compresa `sconosciuta`) non porta più a L:
  decide `stato_accesso.app_completa` → **N** (app completa con i contenuti normali; `eAbbonato` da `clients.status`) oppure
  **O** (Journey 12, 1076:9957, rotta `/stato/situazione-non-riconosciuta`). L resta solo per la riga clients assente.
- Sviluppo: `/sviluppo/situazione` ha anche `sconosciuta_app_completa`, `sconosciuta_bloccata` e "Azzera i tutorial di Oggi";
  pagina degli stati `journey-1-oggi|journey-2-piano|journey-3-revisioni|journey-12|tutorial-7-legenda|tutorial-7-legenda-promemoria|tutorial-8-diario`.
  Modificare un file con l'app aperta fa ripartire i moduli (Fast Refresh) e toglie la forzatura. Confronti in
  `~/Desktop/censimenti-app/journey-fase1-lotto2/`.

## Nuova customer journey · Fase 2 (11/12/2026): giornate condivise fuori dal percorso

- Migrazione `supabase/migrations/20261210224233_diari_fuori_percorso.sql` (applicata dalla chat di progetto; il file è
  identico agli statements registrati, verificato con l'impronta md5): `daily_submissions.status` ha il terzo valore
  `outside_path`. Alla condivisione il database registra così la giornata di chi non è nel percorso
  (`stato_accesso.diario_nel_percorso` falso, cioè non abbonato) e resta tale per sempre; non entra in revisioni, code o
  CRM; `clients.total_submissions` la conta; il cliente può modificarne i pasti.
- **Un solo punto dice "questa giornata è condivisa"**: `giornataCondivisa(status)` in `src/core/diario/letture.ts`
  (`submitted` oppure `outside_path`; `STATI_CONDIVISA` per i filtri delle scritture, `fuoriPercorso` per il solo
  `outside_path`). Mai confronti diretti con `'submitted'`: lo usano Card settimana, storico, andamento, pannello della
  giornata, `rigaNota` e la riga di oggi (`rigaDaServer` in `src/core/diario/bozza.ts`, che riconosce anche la
  condivisione automatica delle 23:50).
- **L'app chiede sempre `submitted`**; le scritture di condivisione rileggono `id,status` e la riga può tornare
  `outside_path`: si mostra condivisa (`dopoCondivisione` / `rigaGiaCondivisa` con lo stato del server, campo facoltativo
  `stato` della riga condivisa; vale anche quando l'aggiornamento tocca 0 righe e si rilegge). La modifica dei pasti di
  una giornata condivisa filtra su `STATI_CONDIVISA` (`salvaGiornata`).
- **Aspetto**: una giornata `outside_path` è una condivisa non ancora valutata (cerchio bianco), senza etichette:
  `valutazioneGiornata` (`src/core/diario/valutazione.ts`) dà sempre "in attesa", qualunque sia `review_status`, quindi
  non fa comparire la legenda dei colori (Tutorial 7).
- **Sul simulatore non si condividono giornate**, nemmeno con l'account di prova. Pagina di sviluppo:
  `/sviluppo/stati?stato=journey-fuori-percorso`; esiti in `~/Desktop/censimenti-app/journey-fase2-fuori-percorso/`.

## Nuova customer journey · Fase 3, lotto B, primo tempo (12/12/2026): account, conferma dell'email, rientro

- Riferimenti: nuova-customer-journey v0.10 §3; funzione `client-signup-v3` di onboarding-v2 (unica per sito e app, sorgente in
  `~/Desktop/onboarding-v2/supabase/functions/client-signup-v3/`, sola lettura); Figma Prenota · 12 `1042:9043`, 12.1 `1059:9914`,
  13 `1042:9147`, 14 `1042:9249`, Stati · 5 `550:3890`. Dal 13/12/2026 `PRENOTA_CLIENT_VERO` è acceso: le build di
  rilascio chiamano la v3 e Auth; in sviluppo resta il client finto (vedi il lotto A).
- **Account** (`src/core/prenota/account.ts`): modulo con nome e cognome, email, telefono, password (almeno 8 caratteri; il login
  resta a 6), validazioni e testi del funnel, consenso "Accetto i Termini e l'Informativa privacy" non preselezionato
  (`src/ui/prenota/Consenso.tsx`, 1038:463, link nel browser interno) che sblocca "Crea account e prenota". **Un solo tentativo
  per tocco, mai ripetizioni** (la creazione non è idempotente). Corpo = stessi campi della v2; chiave publishable **solo
  nell'intestazione `apikey`** (`intestazioniAccount`; le chiamate del lotto A restano com'erano). I testi sono dell'app, scelti
  dal codice (`esitoRegistrazione`): `email_exists` → campo in errore e "Accedi alla tua area personale" (login con l'email
  compilata, passata in memoria); `invalid_input`, `consent_required` → messaggio sopra il pulsante; `lead_expired`,
  `lead_not_found`, `lead_not_open`, `lead_converted` → "Percorso scaduto"; `lead_incomplete` → ritorno a "Data e ora"; il resto
  (`internal_error`, compreso il doppio tentativo entro 60 secondi, rete) → "Non siamo riusciti a creare l'account. Riprova tra poco.".
  Alla creazione la copia del percorso (`balanced.prenota`) si cancella.
- **"Controlla la tua email"** (Prenota 14): email inserita, card promemoria, "Invia di nuovo l'email" con attesa di 60 secondi
  (all'apertura e dopo ogni invio riuscito o limitato), esito del reinvio dentro la card sotto la domanda (14.1 `1113:10297`:
  "Ti abbiamo inviato una nuova email a {email}." con l'email in grassetto), in fondo "Problemi con l'email? Scrivici su
  WhatsApp". Nessun "Indietro". Mentre l'accesso del rientro è in corso: "Accesso in corso" con i puntini (14.2 `1113:10343`).
- **Errori del modulo come nel funnel** (verificato dal test di divergenza su `AccountPage.tsx`): le validazioni compaiono solo
  al tocco su "Crea account e prenota" (mai all'uscita dal campo o mentre si scrive), ognuna sparisce alla modifica del suo
  campo e il primo campo in errore torna in vista solo se non lo è già (`richiamo`); il messaggio generico sta in cima alla
  zona del pulsante, sopra il consenso, e resta finché non si tocca di nuovo il pulsante.
  `URL_CONFERMA_EMAIL` = `https://start.joinbalanced.it/email-confermata` per ogni reinvio dell'app (anche "Invia di nuovo il
  link" del login); nessun link universale.
- **Rientro automatico**: email e password appena inserite stanno **solo nella memoria del flusso** (`credenziali` in
  `flusso.ts`): mai su disco, nel portachiavi, nei log, in Sentry, in PostHog, nello stato esposto o nei parametri di rotta. A
  ogni ritorno in primo piano (mai a intervalli) su "Controlla la tua email" il flusso prova ad accedere: email confermata →
  fase `entrato` → con il client vero `router.replace('/')` (smistamento: stato C, conferma della consulenza); non confermata →
  si resta lì. Chiusa la schermata o l'app le credenziali si perdono e si entra dal login (variante "email non confermata").
- **Ordine dopo la conferma**: Stati 1 → Stati 5 con il solo "Continua" (senza icona Indietro) → carosello del primo accesso →
  Oggi. Il carosello non compare più all'avvio in C e D (`caroselloAllAvvio` in `src/core/primoAccesso/carosello.ts`, per
  chiunque sia "da confermare", anche dal sito): "Continua" ripassa da `/`, che legge lo stato nuovo e lo mostra.
- **Client finto e seguito**: `creaAccessoFinto` (`emailConfermataAlTentativo`, `reinvio`) e `errori.registrazione` in
  `clientFinto.ts`. Con il client finto, dopo `entrato`, si va a `/sviluppo/prenota-seguito` (solo `__DEV__`): schermate e hook
  veri (`usePrenotazione` con `ServiziPrenotazione` iniettati, `SchermataPrimoAccesso`, Oggi di sviluppo) e servizi finti, come
  il flusso finto dell'eliminazione dell'account. Scenari in `/sviluppo/prenota` (account creato, email già registrata, errore,
  percorso scaduto, email non confermata, confermata al secondo rientro, reinvio limitato, conferma della consulenza); stati
  `prenota-12-account|prenota-12.1-consenso|prenota-12-errori|prenota-12-avviso|prenota-13-email-registrata|prenota-14-controlla-email|prenota-14-attesa|prenota-14-inviata|…`.
- Fuori da questo primo tempo: manifesto della privacy iOS e schede degli store (nome e telefono raccolti dal modulo), eventi
  del flusso nel piano di traccia. Confronti e tocchi in `~/Desktop/censimenti-app/journey-fase3-lottoB/`.

## Componenti condivisi ritoccati il 12/12/2026

- **`CaricamentoConTesto`** (`src/ui/CaricamentoConTesto.tsx`): riga piccola grigia facoltativa, titolo in Etichetta e i tre
  puntini, centrati, con **4** tra un elemento e l'altro. Lo usano Racconta · 7 (459:922) e · 7.1 (756:7718) e "Accesso in corso"
  della prenotazione (senza la riga grigia).
- **Barra superiore** (625:382): riquadri di campanella, menu e chiudi larghi 36 e alti 44, affiancati senza spazio (icone a
  12), margine destro 14; l'area toccabile resta 44 × 44 con l'`hitSlop` sul lato esterno di ciascun riquadro (8), senza
  sovrapporre le due aree.

## Nuova customer journey · Fase 4a (12/12/2026): riprenotazione gratuita in app

- Riferimenti: censimento `~/Desktop/censimenti-app/censimento-fase4-riprenotazione.md`; migrazione
  `supabase/migrations/20261212185456_journey_fase4a_rebook_free_appointment.sql` (applicata dalla chat di progetto, file
  identico allo statement registrato, verificato con l'impronta md5); Figma Journey · 8 `1043:9668`, Journey · 9 `1043:9736`,
  Stati · 1 `550:3636`, Stati · 5 `550:3890`.
- **Solo la situazione M** (`annullata_con_preavviso`): `rebook_free_appointment(p_client_id, p_date, p_start_time)` con la
  sessione del cliente. Idoneità, nutrizionista (quella della scheda cliente, attiva) e controlli sull'orario li decide la
  funzione; l'app non scrive nulla e non cambia lo stato del cliente (diventa F da solo, dalla regola di accesso).
- **Stesso hook e stessi componenti di C e D**: `usePrenotazione` accetta anche lo stato M e sceglie i servizi con
  `serviziPer(codice)` (`SERVIZI_PRENOTAZIONE` → `confirm_initial_appointment`; `SERVIZI_RIPRENOTAZIONE` →
  `rebook_free_appointment`). La prima prenotazione non cambia (test in `riprenotazione.test.ts`).
- **Percorso** (`src/ui/prenotazione/FlussoRiprenotazione.tsx`, rotta `app/stato/consulenza-annullata.tsx`): Journey 8 con
  "Scegli un nuovo orario" (`SchermataStatoSupporto azione`) → pannello "Scegli un orario" (motivo `nuova`, senza avviso) →
  riepilogo di Stati 1 con l'orario scelto, "Conferma la consulenza" e "Modifica" → Stati 5 → `/`. Finché non c'è un orario
  scelto resta Journey 8. Nel riepilogo l'icona Menu apre il menu ridotto (nutrizionista, Esci), come in C e D.
- **Codici** (`interpretaRispostaRiprenotazione` in `src/core/prenotazione/conferma.ts`): `confirmed` → Stati 5 e le due
  email della prima prenotazione (errori mai visibili: senza lead v2 la funzione delle email risponde 500 e la consulenza
  resta confermata); `already_confirmed` → Stati 5 **senza** nuove email (`giaInProgramma`); `slot_taken`, `day_full`,
  `slot_unavailable` → pannello "non più disponibile" con gli orari riletti; `slot_in_past` → "orario passato";
  `no_nutritionist` → pannello "Nessun orario disponibile" con il supporto, senza rileggere gli orari (`nessunOrario`), come
  l'elenco vuoto nei 14 giorni; `not_eligible` → `router.replace('/')` (rilettura e smistamento); il resto → Notifica breve
  con "Riprova". Il test legge i codici dal file della migrazione: un codice nuovo nella funzione lo fa fallire.
- **Mai chiamare `rebook_free_appointment` da simulatore o test senza un passo approvato.** Pagina di sviluppo con servizi
  finti: `/sviluppo/stati?stato=M|journey-8-orario-preso|journey-8-giorno-pieno|journey-8-non-piu-libero|journey-8-orario-passato|journey-8-nessun-orario|journey-8-senza-nutrizionista|journey-8-non-idonea|journey-8-errore|journey-8-gia-in-programma`
  (`src/ui/sviluppo/RiprenotazioneSviluppo.tsx`); esiti in `~/Desktop/censimenti-app/journey-fase4a/`.
- Fuori da questa fase: testi delle email per la riprenotazione (oggi dicono "consulenza iniziale gratuita"), "Prenota una
  consulenza" in Menu · Appuntamenti. La riprenotazione dagli stati I e K è la Fase 4b (sezione successiva).

## Nuova customer journey · Fase 4b (13/12/2026): riprenotazione dagli stati I e K con il link per email

- Riferimenti: contratto del progetto onboarding-v2 (funzione `checkout-v2`, azione `richiedi_link`); Figma Journey · 5
  `1043:9464`, · 6 `1043:9532`, · 10 `1043:9855`, · 11 `1062:10102` (ridisegnata il 13/12/2026, alta 944: la pagina
  scorre); prove in `~/Desktop/censimenti-app/journey-fase4b/`.
- **Regola degli store: nessuna parola su prezzi, pagare o checkout** oltre ai testi di `TESTI_RIPRENOTA`
  (`src/core/prenotazione/pagamento.ts`; un test lo controlla). Il completamento avviene fuori dall'app, dal link nell'email.
- **Percorso** (`src/ui/prenotazione/FlussoRiprenotazioneLink.tsx`, rotte `app/stato/consulenza-non-svolta.tsx` e
  `percorso-concluso.tsx`, hook `src/servizi/useRiprenotazioneLink.ts`): "Riprenota la consulenza" → stesso
  `PannelloSceltaOrario` della riprenotazione gratuita (nutrizionista della scheda, `etichettaConferma` "Continua") →
  "Continua" fa partire **subito** la richiesta (un passaggio solo, niente riepilogo) → Journey · 11. La riprenotazione
  gratuita (M, `usePrenotazione`, `rebook_free_appointment`) non cambia.
- **Chiamata** (`src/servizi/riprenotazioneLink.ts`): `POST <Supabase>/functions/v1/checkout-v2`, `apikey` = chiave
  publishable, `Authorization: Bearer <token di sessione>`, corpo `{ action: "richiedi_link", data, ora }` (giorno e ora
  italiani, `HH:MM`). Un tentativo per tocco (un 401 rinnova il token e ripete una volta), attesa massima 30 s. **L'app
  legge solo `code`** (`interpretaRispostaRichiestaLink`): `inviata` → Journey · 11; `orario_non_disponibile` → pannello
  riaperto con "Questo orario non è più disponibile. Scegline un altro." (motivo `linkNonDisponibile`) e orari riletti;
  `non_idoneo` → messaggio e rilettura dello stato (se il codice cambia si va alla sua schermata); `nutrizionista_non_disponibile`
  e `troppe_richieste` → messaggio; HTTP 4xx/5xx, rete, tempo scaduto o codice sconosciuto → Notifica breve "Si è verificato
  un errore. Riprova tra qualche istante." con "Riprova", 8 sopra la zona dei pulsanti (quelli del pannello se è aperto).
  Fuori dal 2xx il motivo si legge dal campo `dettaglio` del corpo (riserva: `code`) e serve solo ai registri.
  I messaggi stanno nella zona dei pulsanti (`Messaggio` sopra l'azione, `SchermataStatoSupporto messaggio`); dopo "Invia di
  nuovo l'email" l'esito sta dentro la card del reinvio ("Ti abbiamo inviato una nuova email a <email>." come Prenota · 14.1,
  oppure il testo di `troppe_richieste`). Testo principale di Journey · 11: "Ti abbiamo inviato un'email a <email
  dell'account> con il link per completare la prenotazione.", email in grassetto.
- **Card "In attesa di conferma"**: solo sul telefono, nel portachiavi, una per account
  (`balanced.riprenota.attesa.<client_id>`: giorno, ora, nutrizionista, momento della richiesta); **nessuna scrittura sul
  database prima del completamento**. Si scrive solo dopo `inviata`; finché è valida le rotte I e K mostrano Journey · 11 al
  posto di Journey · 5/6. Sparisce dopo 7 giorni dalla richiesta (`VALIDITA_CARD_MS`, validità del link), quando l'orario
  scelto è passato (ora italiana; rivalutata alla lettura e a ogni ritorno in primo piano), quando lo stato non è più I o K (`scartaCardInAttesaSeCambiato`: lettura di avvio e cambio di codice al ritorno in primo piano) e quando
  il reinvio risponde che l'orario non è più disponibile. Da Journey · 11: "Invia di nuovo l'email" (stessa richiesta, stesso
  orario; dopo ogni `inviata` il pulsante resta in attesa 60 secondi, "Invia di nuovo tra N s" come Prenota · 14: il minuto
  si conta da `richiestaIl` della card, quindi riprende giusto dopo la riapertura dell'app e vale anche dopo
  `troppe_richieste`, `secondiAlReinvio`), card "Il tuo account" (apre l'Account a schermo intero, dove resta "Elimina account"), "Scegli un altro orario"
  (secondario: pannello, nuova richiesta, la card si aggiorna), "Esci".
- **Analisi** (piano di traccia del 13/12/2026, 28 eventi): `riprenota_avviata` ha `tipo` (`riprenotazione` per M,
  `riprenotazione_a_pagamento` per I e K: nome interno, mai mostrato), `orario_non_disponibile` ha lo stesso tipo dedicato,
  `riprenota_esito` segna l'esito di ogni richiesta (inviata, orario_non_disponibile, non_idoneo,
  nutrizionista_non_disponibile, troppe_richieste, errore); `errore_chiamata` e `attesa_lunga` con funzione `richiesta_link`.
  I dettagli degli errori di `checkout-v2` non entrano in `CODICI_ERRORE` (elenco chiuso a 64 valori dal test): valgono `altro`.
- **Mai chiamare `checkout-v2` da simulatore o test senza un passo approvato.** Pagina di sviluppo con servizi finti (card in
  memoria): `/sviluppo/stati?stato=I|K|journey-10-pannello|journey-10-orario-non-disponibile|journey-10-non-idoneo|journey-10-senza-nutrizionista|journey-10-troppe-richieste|journey-10-errore|journey-11-attesa|journey-11-attesa-reinvio|journey-11-reinvio-troppe|journey-11-reinvio-errore|journey-11-reinvio-non-disponibile|journey-11-non-idoneo|journey-11-scaduta|journey-11-orario-passato`
  (`src/ui/sviluppo/RiprenotazioneLinkSviluppo.tsx`). Per percorrere i flussi senza tocchi sintetici: `onPress` dei `Pulsante`
  e `onOrario` del pannello chiamati dal debugger attraverso le fibre di React.

## Varianti d'errore e di caricamento della nuova journey (12/12/2026)

- Riferimenti: censimento `~/Desktop/censimenti-app/censimento-fase3-schermate-senza-disegno.md` (24 casi); Figma Prenota · 3.1,
  7.1, 11.1–11.4, 12.2–12.4, 14.3 e Stati · 1.1, 3.1, 4.4, 4.5 (node-id in `docs/figma-indice.md`); confronti in
  `~/Desktop/censimenti-app/journey-fase3-errori/`.
- **Messaggio d'errore nella zona dei pulsanti**: sempre il componente `Messaggio tipo="errore"` (blocco icona + testo centrato,
  testo a sinistra che va a capo) dentro la zona fissa, sopra il pulsante principale (sopra il consenso nell'account):
  introduzione, domande, data e ora, account. Il contenuto scorre sopra la zona e non le passa sotto.
- **Selettore degli orari** (`SelettoreOrari`): il titolo "Seleziona il giorno" resta sempre; sotto, la griglia oppure un solo
  `Segnaposto` (caricamento), l'errore di caricamento con "Riprova", o il messaggio "nessun orario" (`messaggioVuoto`, solo
  nella pagina "Data e ora"; nel pannello resta la variante "Nessun orario disponibile" con i contatti).
- **Notifica breve e zona dei pulsanti** (regola generale): dove c'è una zona fissa di pulsanti la Notifica breve sta 8 sopra
  quella zona e non copre i pulsanti (`NotificaInBasso sopraIlPiede={altezza misurata}`). Oggi lo fa il riepilogo della
  conferma e della riprenotazione (`SchermataPrenotazione notifica`, Stati · 1.1); le schermate nuove con un piede fisso
  seguono la stessa regola.
- **Testi**: quelli del funnel restano identici ("Si è verificato un errore. Riprova." delle domande, "…Riprova tra qualche
  istante." dell'introduzione, "Non riusciamo a caricare le disponibilità." e "Questo orario non è più disponibile, scegline un
  altro." di "Data e ora", l'avviso del pannello "Questo orario non è più disponibile: è stato appena prenotato…", "Ci siamo
  quasi.." con due punti); scritto dall'app per gli orari non letti nel pannello: "Non riusciamo a caricare gli orari
  disponibili. Riprova tra poco.".
- Durante la creazione dell'account anche il consenso è attenuato come i campi (Prenota · 12.3).

## Passaggio di uniformità con Figma (12/12/2026): correzioni alla radice

- Misure in `~/Desktop/censimenti-app/journey-fase3-uniformita/` (`figma/`, `prima/`, `dopo/`, `misure-*.txt`,
  `tabella-prima-dopo.md`, `altre-prima/` e `altre-dopo/` per le schermate fuori dalla nuova journey); strumento
  `~/Desktop/censimenti-app/strumenti/misura-fasce.mjs` (confronta le posizioni verticali di testi e card tra l'esportazione
  di Figma e lo screenshot a 393 pt, stampa gli scarti di almeno 1 pt).
- **Interlinee come le impagina Figma** (`scripts/tokens/genera-token.mjs`): le interlinee in percentuale si arrotondano al
  pixel intero (Body 22, Body details 17, H2 29, Heading 23…) e si toglie un centesimo (`MARGINE_MISURA`), perché iOS misura
  un blocco di testo arrotondando in su al pixel fisico: con 22,4 o con 22 esatto ogni blocco spostava ciò che segue di
  qualche decimo e gli scarti si sommavano lungo la pagina (fino a 5 pt). Vale per **tutta l'app**.
- **Titolo con la parola in corsivo** (`TitoloAccento`, iOS): la riga che contiene il serif sta 1,7 pt più in alto che in
  Figma; la correzione della riga mista è nel componente (`CORREZIONE_RIGA_MISTA`). Nei titoli su più righe la riga solo sans
  resta circa 1–1,7 pt più in basso. `accentoSerif` da solo: correzione 16/3.
- **Messaggio** (419:92, 419:98): padding verticale 14, icona centrata sul testo anche in Info. **Campo di testo** (iOS):
  valore e segnaposto 1,3 pt più in alto (`CORREZIONE_VALORE`). **Consenso**: riga alta 42 con hitSlop. **Segnaposto degli
  orari**: 120.
- Non corretti perché dipendono dal disegno (segnalati ad Alessandro): promemoria della consulenza (componente alto 96,
  istanza di Journey 1 alta 75), pannello di Stati 4, 4.1 e 4.3 (14 e 4 pt più alto del pannello di Journey 9), titolo
  dell'attesa dell'anteprima (Prenota 7 e 7.1 a 11 pt l'una dall'altra), q3 "Trovare una dieta adatta al mio stile di vita"
  (in Figma su una riga, nell'app a capo per meno di un punto).

## Diario (step 5, lotto 1)

- Logica pura in `src/core/diario/` (`data.ts` date in Europe/Rome, `modello.ts` formati dei campi,
  `bozza.ts` macchina a stati bozza/condivisione, `settimana.ts`, `letture.ts` colonne esplicite,
  `nomi.ts` nomi stabili per gli eventi → `docs/diario-nomi.md`); collegamento in
  `src/servizi/diario.ts` e hook `useDiario.ts`; componenti in `src/ui/diario/`, schermata
  `src/ui/schermate/SchermataOggi.tsx`, rotta `app/abbonato.tsx`.
- Regole sui dati (censimento `~/Desktop/censimenti-app/step5-censimento-diario.md`): data sempre in ora
  italiana e nelle chiavi di cache; `client_id` dallo stato letto una volta per sessione; una lettura per
  l'intervallo settimana + ultimi 7 giorni (senza testi) e al massimo una seconda per la riga di oggi; mai
  una bozza vuota; salvataggi della bozza senza `status`; condivisione in una sola modifica filtrata su
  `status = draft` (0 righe → la riga era già condivisa: si mostra condiviso, nulla da riscrivere); mai
  scrivere colonne della nutrizionista, `submission_number`, `review_id`, `client_id` dopo la creazione.
- Pagina di sviluppo: `/sviluppo/stati?stato=J|oggi-2-pasti|…|oggi-7-condiviso|racconta`; esiti dei
  confronti in `~/Desktop/censimenti-app/step5-confronti/lotto1/`.

## Revisioni (step 7)

- Logica pura in `src/core/revisioni/` (`letture.ts` colonne esplicite di `client_reviews`, `stato.ts` card e
  elenco con la "Inizia" virtuale, `testo.ts` sezioni ed elenchi puntati, `lettura.ts` regola del letto e le due sole
  scritture, `autore.ts`, `nomi.ts` → `docs/diario-nomi.md`); servizi `src/servizi/revisioni.ts`,
  `memoriaRevisioni.ts` (memoria di sessione + cache nel portachiavi), hook `useRevisioni.ts` e
  `useLetturaRevisione.ts`; componenti in `src/ui/revisioni/`, schermate `SchermataRevisioni.tsx` e
  `SchermataLetturaRevisione.tsx`, rotte `app/(abbonato)/revisioni/index.tsx` e `app/revisione/[id].tsx`.
- Regole sui dati (censimento `~/Desktop/censimenti-app/step7-censimento-revisioni.md`): il ciclo lo fa il trigger
  del diario, l'app non crea né conta nulla; lettura leggera dello stato per `user_id` senza testo (anche all'avvio
  dell'app dell'abbonato e dopo la condivisione di un diario, per il pallino sulla barra), testi solo per `sent`,
  `opened`, `read` e solo se non già in memoria; mai leggere né mostrare il testo di `unlocked` o `draft`; le uniche
  scritture sono `status = 'opened'` + `opened_at` (da `sent`, all'apertura della lettura) e `status = 'read'` +
  `read_at` (da `opened`/`sent`, appena il piè di pagina "Hai letto tutta la revisione." entra nello schermo, senza
  tempo minimo né pulsante; regola in `pianificaLetta`), mai altre colonne; cache aggiornata subito, scritture fallite
  riprovate in silenzio. Pallino sulla voce Revisioni: lettura leggera all'avvio, al ritorno in primo piano e dopo
  la condivisione di un diario.
- Pagina di sviluppo: `/sviluppo/stati?stato=revisioni-1-in-corso|…|revisioni-errore`; esiti dei confronti in
  `~/Desktop/censimenti-app/step7-confronti/`.

## Menu, Account e notifiche (step 11)

- Lotto 1 (menu, La tua nutrizionista, Appuntamenti): logica pura in `src/core/nutrizionista/profilo.ts`
  (profilo, telefono, ferie e sostituta, orari) e `src/core/appuntamenti/appuntamenti.ts` (prossimo e passati in
  ora italiana, etichette), nomi in `src/core/menu/nomi.ts` → `docs/diario-nomi.md`; servizi
  `src/servizi/nutrizionista.ts` (cache su file di un giorno), `appuntamenti.ts`, hook `useMenu.ts`; schermate
  `SchermataMenu`, `SchermataNutrizionista`, `SchermataAppuntamenti`; rotte `app/menu.tsx` (dall'icona Menu,
  `slide_from_bottom`), `app/nutrizionista.tsx` (anche dalla card degli stati), `app/appuntamenti.tsx`.
- Regole (censimento `~/Desktop/censimenti-app/step11-censimento-menu-account.md`): letture con colonne esplicite
  filtrate per cliente, mai `profile_image_url` né `email` del profilo; profilo e ferie incorporati, niente catene di
  query; "oggi" sempre in Europe/Rome; contatto diretto visibile solo con il percorso attivo (stato J); contatti
  del supporto copiati, mai aperti; "Entra" apre `meeting_url` con il tocco; nessuna scrittura in questo lotto.
- Lotto 2 (Peso e misure, Contenuti): `src/core/misure/misure.ts` (BMI, serie del peso, confronto prima/ultima
  misurazione, etichette) e `src/core/contenuti/contenuti.ts` (elenco, griglia a gruppi di quattro, paragrafi);
  servizi `misure.ts` (riletto all'apertura e al rientro) e `contenuti.ts` (cache di un giorno); grafici in
  `src/ui/menu/GraficiMisure.tsx` con react-native-svg; schermate `SchermataPesoMisure`, `SchermataContenuti`,
  `SchermataContenuto`; rotte `app/peso-misure.tsx`, `app/contenuti/index.tsx`, `app/contenuti/[id].tsx`. La
  barra del BMI usa le variabili Figma `grafico/bmi-1 … bmi-4` (sfumatura da sinistra a destra, segno sottile sul
  valore); la curva del peso è un'interpolazione cubica monotona (`src/core/misure/curva.ts`, mai oltre i valori
  reali); la scala di ogni asse del radar parte al 10 % sotto il più basso dei due valori; il selettore
  grafico/tabella si anima come la barra di navigazione (`src/ui/menu/SelettoreVista.tsx`).
- Competenze del profilo: chiavi del matching in `nutritionist_profiles.competences`, etichette italiane in
  `src/core/nutrizionista/competenze.ts` copiate da `BADGE_LABEL` del funnel (`~/Desktop/onboarding-v2/src/ui/pages/NutritionistPage.tsx`);
  il test `competenze.test.ts` segnala la divergenza quando il repo del funnel è sul disco.
- Lotto 3 (Account, Notifiche): `src/core/account/account.ts` (iniziali, dati dell'Account dalla riga `clients`
  già letta allo stato: `email, total_submissions, diary_reminder_enabled, diary_reminder_weekend_enabled,
  stripe_customer_id` aggiunte a `SELEZIONE_STATO`; cascata dei promemoria; card dell'abbonamento dalla risposta
  della edge function `get-client-subscription`; testi) e `src/core/notifiche/notifiche.ts` (lettura di
  `client_notifications` per `user_id`, ultimi 7 giorni, limite 50, colonne esplicite, promemoria esclusi nel
  filtro `not.in`; titolo e testo composti dall'app per tipo, `title`/`body` solo come riserva; destinazioni:
  commento → pannello della giornata, revisione inviata → lettura, sbloccata → Revisioni, ferie → La tua
  nutrizionista). Servizi `account.ts` (function una volta l'ora in memoria; `scriviPromemoria` = una modifica
  su `clients` per id, solo le due colonne; privacy e termini nel browser interno), `notifiche.ts` (memoria +
  copia su file, `aggiornaNotifiche` all'avvio e al rientro per il pallino, `segnaTutteViste` all'apertura
  dell'elenco, `segnaCliccataNotifica` al tocco), hook `useNotifiche.ts`; schermate `SchermataAccount`,
  `SchermataNotifiche`, pannello `src/ui/account/PannelloEliminaAccount.tsx`; rotte `app/(abbonato)/account.tsx`
  (con la barra solo per l'abbonato; dagli stati H e K senza) e `app/notifiche.tsx`.
- **Eliminazione dell'account (31/10/2026, contratto `balanced-client-agents/docs/contratti/contratto-eliminazione-account-v0_1.md` §2,
  server `docs/server-eliminazione-account.md`)**: schermate di avviso e conferma invariate (Figma 499:2568, 499:2709) con i testi
  del contratto (`TESTI_ELIMINAZIONE` in `src/core/account/account.ts`: l'avviso informa, non chiede di disdire prima; "L'eliminazione
  dell'account non disdice l'abbonamento: per disdirlo scrivi a supporto@joinbalanced.it."). "Elimina definitivamente" chiama
  `POST /v1/account/eliminazione` del server degli agenti con la password (`src/servizi/eliminazioneAccount.ts`, logica pura e
  codici d'errore in `src/core/account/eliminazione.ts`); l'hook `src/ui/account/useEliminazioneAccount.ts` governa il percorso
  (servizio iniettato: quello vero dalla rotta, uno finto dalla pagina di sviluppo). Esito positivo, anche `gia_registrata` →
  `esci()` e `/accesso?avviso=eliminazione`, che mostra per 10 s la Notifica breve di conferma (nessun disegno Figma dedicato:
  è la stessa Notifica breve del link di recupero). Password errata e troppi tentativi → messaggio sotto il campo (si resta sul
  pannello; così anche sessione scaduta e account non riconosciuto, perché la Notifica breve d'errore ha sempre "Riprova");
  rete o servizio non disponibile → Notifica breve d'errore con "Riprova" (stessa password), in fondo sopra le azioni del
  pannello per 6 s (`NotificaInBasso` ha zIndex 20, sopra il pannello). L'app non scrive nulla sul database per questo percorso e non
  cambia lo stato del cliente. Pagina di sviluppo: `/sviluppo/stati?stato=account-3-avviso|account-4-conferma|account-4-conferma-errore|account-4-conferma-troppi|account-4-conferma-in-corso|account-elimina-riprova|account-5-confermata|account-elimina-flusso`
  (l'ultima è il flusso completo con i tocchi e il server finto: la password decide l'esito).
- **Account raggiungibile prima dell'abbonamento (31/10/2026, richiesto da Apple e Google per l'eliminazione)**: card
  "Il tuo account" (`src/ui/CardAccount.tsx`, Figma 840:8607…840:8677: stessa card della nutrizionista con le iniziali H2 su
  sfondo/campo nella `RigaElenco` con avatar, prop `iniziali`) negli stati 1, 2, 3 (`SchermataPrenotazione` e
  `SchermataPrenotato`, in fondo al gruppo delle card) e 6, 7, 12 (`SchermataStatoSupporto`, sotto la card della
  nutrizionista; il pulsante "Account" resta); non negli stati 5 e 11. Il tocco apre `/account` (`useAzioniStato.onAccount`):
  senza barra l'Account ha l'`Intestazione` con la freccia e il titolo "Account" (come le pagine del menu; Figma Account · 1.2
  840:8691 disegna la barra, differenza voluta), "Indietro" torna allo stato. Per chi non è abbonato (stato diverso da J):
  abbonamento `ABBONAMENTO_NON_ATTIVO` (Piano "—", Stato "Non attivo", Prossimo rinnovo "—") senza chiamare la function,
  statistiche a zero, nessuna lettura delle revisioni; tutto il resto uguale, compreso "Elimina account" (stessa rotta del
  server, che non richiede l'abbonamento). Pagina di sviluppo: `account-1.2-senza-abbonamento`, `account-flusso-prima-abbonamento`;
  confronti in `~/Desktop/censimenti-app/account-prima-abbonamento/`.
- **Interruttore** (`src/ui/Interruttore.tsx`): al cambio di stato, anche quando lo spegne un altro interruttore
  (diario → weekend), il pomello scorre e il fondo cambia in dissolvenza in 300 ms ease-out
  (`TRANSIZIONI.tacchetteMs`, come selettore grafico/tabella e barra); con "Riduci movimento" solo la dissolvenza
  breve. Verifica: `/sviluppo/stati?stato=account-interruttori`. Privacy e termini si aprono nel browser interno
  (`expo-web-browser` 58.0.6, approvato il 21/10/2026, `apriPaginaWeb` in `src/servizi/account.ts`).
- **Memoria delle revisioni senza cicli** (bug del 21/10/2026: l'Account rileggeva lo stato quando le righe
  mancavano, ogni lettura rimetteva in memoria la cache vuota e notificava, la schermata rileggeva): la fusione
  (`fondiMemoria`) e la scelta di cosa portare dalla cache (`modificaDaCache`) sono pure in
  `src/core/revisioni/memoria.ts` con il test del ciclo; `aggiornaMemoriaRevisioni` notifica solo se qualcosa
  cambia davvero; `aggiornaStatoRevisioni` tiene una sola lettura leggera in corso per cliente. Regola per le
  schermate: un effetto che legge dipende solo dagli identificativi (cliente), mai dal risultato della lettura.
- Pagina di sviluppo: `/sviluppo/stati?stato=menu-1|menu-3-abbonato|menu-3-prenotato|menu-3.1-ferie|menu-4-appuntamenti|menu-6-grafici|menu-6.1-tabelle|menu-5-contenuti|menu-5.1-contenuto|account-1|account-3-avviso|account-4-conferma|menu-2-notifiche|…`;
  esiti dei confronti in `~/Desktop/censimenti-app/step11-confronti/lotto1/`, `lotto2/` e `lotto3/`.

## Stati prima dell'abbonamento (step 12)

- Logica pura in `src/core/prenotazione/` (`orari.ts`: selettore estratto da `SlotPage.tsx` del funnel con l'origine
  dichiarata, giorni **dalle date restituite dalla funzione** e mai dal fuso del telefono, una ripetizione dopo 300 ms,
  scelta azzerata se l'orario sparisce, selezione singola; `conferma.ts`: parametri di `confirm_initial_appointment`,
  traduzione dei codici in esiti, testi; `nomi.ts` → `docs/diario-nomi.md`); servizi `src/servizi/prenotazione.ts`
  (orari con `get_nutritionist_available_slots_v2` e il solo `p_nutritionist_id` = `clients.nutritionist_id`; conferma;
  le due email della web app dopo `confirmed`, una sola volta per appuntamento, errori registrati e mai bloccanti) e hook
  `usePrenotazione.ts`; `impostaStatoConfermato` in `statoCliente.ts` mette G in memoria (mai nel portachiavi).
- Componenti in `src/ui/prenotazione/` (card "I tuoi dati", "La tua Nutrizionista", "La tua consulenza" anche barrata;
  `PannelloSceltaOrario` con le varianti del componente Figma `555:422`: orario passato, non disponibile, modifica,
  nessun orario; "Conferma orario" / "Annulla" e "Chiudi" nel `piede` fisso del `PannelloDalBasso` con `distanzaPiede`
  0, sempre visibili come nel diario, il foglio si apre alto quanto il contenuto e con molti orari scorre solo la
  griglia, decisione del 22/10/2026) e `src/ui/appuntamenti/CardAppuntamento.tsx` (contenuto della card condiviso con Appuntamenti);
  schermate `SchermataPrenotazione` (C e D), `SchermataConsulenzaConfermata` (G); rotte `app/stato/prenotazione.tsx` e
  `app/stato/consulenza-confermata.tsx` (`SchermataPrenotato` e la rotta `/stato/prenotato` di F sono state rimosse il
  10/12/2026: F ha l'app completa). Il menu (`app/menu.tsx`) negli stati C, D, G ha la sola
  voce "La tua nutrizionista" oltre a "Esci".
- Regole (censimento `~/Desktop/censimenti-app/step12-censimento-stati.md`): nessuna logica di prenotazione nuova,
  nessuna scrittura diretta dell'app (scrive solo la funzione del database); orari letti all'apertura del pannello,
  dopo `slot_taken`/`day_full`/`slot_in_past` e su "Riprova", mai al cambio di scheda; elenco vuoto → variante
  "Nessun orario" con il supporto da copiare; **scelta dell'orario sempre in due passaggi** (decisione del 22/10/2026,
  macchina a stati pura in `src/core/prenotazione/pannello.ts`): "Conferma orario" chiude il pannello e aggiorna la card
  con l'orario scelto, tenuto solo in memoria e **mai scritto sul lead**, in ogni variante (modifica, orario passato,
  non più disponibile); prenota soltanto "Conferma la consulenza"; dopo `slot_in_past`/`no_desired_slot` la card resta
  barrata finché non si sceglie un nuovo orario; `p_start_time` in `HH:MM:00`; G compare solo dopo una conferma nell'app e "Torna alla home" rilegge lo
  stato; in F senza link lo stato si rilegge al ritorno in primo piano. Lettura dello stato estesa a `phone_number`,
  `appointments.end_time`, `expertise`, `registration_number`.
- **Durate (decisione del 22/10/2026, tutta l'app)**: al cliente si mostra la durata della visita, non il blocco in
  calendario: prima visita 40 minuti, visita di controllo 20 (`DURATA_VISITA_MINUTI`, `fasciaOraria` in
  `src/core/appuntamenti/appuntamenti.ts`); fascia = inizio – inizio + durata (es. 18:30 – 19:10); `end_time` serve solo
  a decidere se la visita è in corso. Gli orari si scelgono a ore intere.
- Pagina di sviluppo: `/sviluppo/stati?stato=stati-1-da-confermare|stati-2-prima|stati-3-orario-passato|stati-4-scegli|stati-4.1-non-disponibile|stati-4.2-cambia|stati-4.3-nessun-orario|stati-4-molti-orari|stati-5-confermata|…`;
  esiti dei confronti in `~/Desktop/censimenti-app/step12-confronti/`.

## Diario vocale "Racconta" (step 10, lotti 1 e 2)

- Riferimenti: `~/Desktop/censimenti-app/step10-censimento-voce.md`, contratto di prodotto
  `~/Desktop/balanced-client-agents/docs/contratti/contratto-diario-vocale-v0_4.md`, contratto delle funzioni del server
  `~/Desktop/balanced-client-agents/docs/server-diario-vocale.md` (si leggono, non si modificano). Server su Railway,
  indirizzo pubblico in `EXPO_PUBLIC_AGENTI_URL` (`.env`, nome in `.env.example`); ogni chiamata porta
  `Authorization: Bearer <access_token>` della sessione Supabase, mai il `client_id`.
- Logica pura in `src/core/racconta/` (`flusso.ts` macchina a stati con effetti, `audio.ts` qualità, limite dei 3 minuti,
  timer e livello voce, `server.ts` intestazioni, lettura della risposta e traduzione dei codici d'errore in esiti,
  `attesa.ts` nota dell'audio in attesa, `nomi.ts` → `docs/diario-nomi.md`); servizio `src/servizi/racconta.ts` (stato
  condiviso, consenso nel portachiavi, audio in attesa nella cartella documenti, `trascriviAudio` con `expo/fetch` e
  rinnovo del token su 401), hook `src/servizi/useRacconta.ts` (possiede il registratore expo-audio e lo collega al
  flusso, avviso di sistema all'uscita con `usePreventRemove`); componenti `src/ui/racconta/` (PulsanteRegistrazione con
  le varianti Pronto / In registrazione / Da inviare, LivelloVoce con Reanimated, Argomenti, CardRacconto,
  ComandiRegistrazione), tutorial `src/ui/Suggerimento.tsx` e `src/ui/Tutorial.tsx` (velo al 40 %, elemento misurato e
  rifatto sopra il velo, "Ho capito"); schermata `SchermataRacconta.tsx`; rotta `app/racconta.tsx`.
- Registrazione: `expo-audio` 58.0.10 (approvato il 23/10/2026; plugin in `app.json` con il testo italiano del permesso,
  senza modalità in secondo piano), mono AAC-LC in m4a a 24 kHz / 48 kbit/s (`QUALITA_VOCE`; 3 minuti ≈ 1,1 MB, inviato come
  `audio/mp4`), file nella cartella documenti (`directory: 'document'`, nome `racconto-<data>`), limite di 3 minuti con
  arresto automatico un passo di lettura (100 ms, anche per il livello voce) prima e `forDuration` nativo come riserva; pausa quando l'app va in
  secondo piano e ripresa al rientro; le interruzioni di sistema (chiamata) mettono in pausa il registratore da sole e la
  lettura periodica le mostra come "In pausa". Lo stop porta alla 5.2 "Registrazione terminata" (`756:7628`): la
  trascrizione parte solo dal pulsante "Da inviare" (penna, decisione del 23/10/2026). Uscire con una registrazione in
  corso o terminata e non inviata chiede conferma con l'`Alert` di sistema ("Vuoi interrompere la registrazione?");
  solo "Interrompi" scarta il file. **expo-router 58 non emette più `beforeRemove`** (react-navigation incorporato):
  per bloccare l'uscita si usa solo `usePreventRemove` di `expo-router`, che copre freccia (`router.back()`) e tasto
  indietro di Android (bug del 23/10/2026). **Il gesto di scorrimento indietro di iOS** non si può annullare una volta
  partito (la schermata usciva e l'avviso compariva dopo): la rotta lo disattiva con `Stack.Screen gestureEnabled`
  mentre si registra, sulla 5.2 e durante la compilazione (`gestoIndietroDisattivato` in `flusso.ts`); negli altri
  stati resta attivo. Il livello giusto è questo (stack radice, `gestureEnabled` dello screen di react-native-screens,
  che blocca sia il gesto dal bordo sia quello dal contenuto di iOS 26); il registratore parte però solo dopo due
  fotogrammi (`dueFotogrammi` in `useRacconta.ts`), così l'opzione arriva al navigatore nativo prima che la sessione
  audio occupi il thread principale: altrimenti un trascinamento subito dopo il tocco poteva ancora far uscire la
  schermata (corsa osservata una volta su sedici il 23/10/2026). Una lettura del registratore "non sta registrando" a durata 0 è il registratore che sta ancora
  partendo, non una pausa (prima mostrava "In pausa" per un istante). Allo smontaggio il registratore si ferma sempre e l'evento
  `uscita` riporta all'avvio una registrazione rimasta senza registratore (`ripartiDallAvvio` all'apertura). Livello voce: il livello reale del microfono (metering) ammorbidito con Reanimated
  e un'onda per barretta calcolata sul thread dell'interfaccia (`altezzaBarretta`, worklet); ferme con "Riduci movimento".
  I pallini dei caricamenti (`Pulsante` stato `caricamento`) saltellano come nel funnel (1,2 s, ritardi 0,15 s): un solo
  ciclo nativo (una fase 0–1 e tre interpolazioni sfalsate), mai tre cicli separati con `Animated.delay`, perché lo
  sfalsamento dipenderebbe dai timer del thread JS.
- Trascrizione su richiesta (`POST /v1/diario-vocale/trascrivi`, byte del file, `X-Diary-Date`, `X-Audio-Duration-Ms`
  mai oltre 180 000, `X-Request-Id`), schermata 7.1 (`756:7718`); l'audio si cancella subito dopo un testo ricevuto e il
  testo va nella cartella documenti (`balanced.racconta.testo.<client_id>`) fino a fine giornata o alla creazione del
  diario: riaprendo Racconta lo stesso giorno si riparte da "Il tuo racconto". Trascrizione vuota o quasi (meno di dieci
  caratteri utili) → "Non ho capito" (11) senza passare dal racconto. Senza rete l'audio resta nella cartella documenti
  con la nota `balanced.racconta.<client_id>` e si riprova ogni 15 s e al ritorno in primo piano senza cambiare
  schermata; all'apertura successiva un audio di oggi non inviato riparte dalla 5.2, uno di un altro giorno si cancella.
  Errori: `riprovabile` → schermata 12 con "Riprova" e audio conservato; `sessione`, `nonDisponibile`, `definitivo` →
  schermata senza "Riprova" e audio cancellato (`testiErrore`).
- Consenso e tutorial per account (portachiavi, restano dopo "Esci", un altro account li rifà):
  `balanced.racconta.consenso.<client_id>` (la schermata 2 compare finché il permesso non è concesso e il consenso non è
  registrato; "Consenti" registra il consenso e apre la richiesta di sistema) e `balanced.racconta.tutorial.<client_id>`
  (Tutorial · 3 su Pronto, · 4 sulla 5.2, · 5 su "Il tuo racconto", una volta ciascuno, chiusi solo da "Ho capito").
- **Lotto 2 (compilazione, riepilogo, invio)**: logica pura in `src/core/racconta/compila.ts` (corpo `{ data, racconto,
  bozza }` con la bozza di oggi nel formato del server e "oggi riposo", `corpo-libero` del database ↔ `corpo_libero` del
  server in entrambi i versi, risposta tradotta nel modello dell'app con i valori fuori formato a vuoto, codici d'errore,
  testi della 12) e stati `compilazione` / `compilato` / `erroreCompilazione` in `flusso.ts`. "Crea il mio diario" →
  Racconta · 7 "Preparando il tuo diario" (`459:922`, senza freccia, uscita bloccata con `usePreventRemove`, tempo massimo
  75 s) → `POST /v1/diario-vocale/compila`; il diario restituito, già fuso, **sostituisce** il diario di oggi in memoria
  (`aggiornaDiario`) e si salva subito con `salvaBozzaInAttesa` (mai status, mai bozze vuote), poi il racconto salvato si
  cancella e `router.replace('/racconta-riepilogo')`. `non_ho_capito` → 11 (il racconto si cancella); errori → 12 con il
  racconto e "Riprova" (riprovabili e senza rete) o "Scrivi il diario". Giornata già condivisa o diario di oggi non in
  memoria → nessuna chiamata. Riepilogo "Modifica e invia" (`747:7517`): `SchermataRiepilogo` con i componenti della
  Card diario (pasti tutti aperti, `RigaPasto fissa`), hook `src/servizi/useRiepilogo.ts` (copia locale a ogni modifica,
  bozza salvata all'uscita e in secondo piano), "Invia alla nutrizionista" = `condividiOggi` (`src/servizi/condivisione.ts`,
  la stessa di Oggi), conferma ed errori di salvataggio mostrati in Oggi (`mostraNotificaInOggi`). Tutorial · 6
  (`758:7773`) al primo arrivo sul riepilogo, scorso in fondo (`Pagina scorriInFondoAllAvvio` + `onScorsoInFondo`), punto
  `riepilogo` della stessa chiave dei tutorial. Rotta `app/racconta-riepilogo.tsx`. **Tutorial** (`src/ui/Tutorial.tsx`):
  compare solo se l'elemento è misurato e sta per intero nella finestra (`src/core/tutorial/riquadro.ts`), un tocco sul
  velo lo chiude come "Ho capito"; finché l'elemento non è misurabile si riprova ogni 250 ms per 4 s e la `Pagina`
  ripete lo scorrimento in fondo (subito, dopo 400 ms e comunque entro 500 ms anche senza misura del contenuto), perché
  un solo tentativo mancato lasciava il tutorial nascosto (primo arrivo sul riepilogo, 23/10/2026). Un elemento dentro il contenuto scorrevole si misura tramite la `Pagina`
  (`collegaMisura`: posizione nel contenuto + ScrollView nella finestra − scorrimento dagli eventi), perché dopo uno
  `scrollToEnd` programmato `measureInWindow` resta alla posizione di prima: l'evento di scorrimento lo consuma il
  worklet di Reanimated e l'albero di Fabric non riceve il nuovo spostamento (difetto del 23/10/2026, velo senza fumetto).
- Pagina di sviluppo: `/sviluppo/stati?stato=racconta-2-permesso|racconta-3-microfono-disattivato|racconta-4-pronto|racconta-5-registrazione|racconta-5-registrazione-animata|racconta-5-pausa|racconta-5.2-terminata|racconta-tutorial-3-pronto|racconta-tutorial-4-trascrizione|racconta-tutorial-5-crea-diario|racconta-6-racconto|racconta-6-tastiera|racconta-7-trascrizione|racconta-10-senza-connessione|racconta-11-non-ho-capito|racconta-12-errore|racconta-7-preparando|racconta-12-elaborazione|racconta-8-riepilogo|racconta-8-riepilogo-compilato|racconta-8-riepilogo-riposo|racconta-8-riepilogo-vuoto|racconta-8-riepilogo-tastiera|racconta-tutorial-6-invio|…`
  (registrazione finta con timer e livello voce); esiti dei confronti in `~/Desktop/censimenti-app/step10-confronti/lotto1/` e `lotto2/`.

## Piano alimentare (step 8, lotto 1: lettura e regole, senza schermate)

- Riferimenti: contratto `~/Desktop/balanced-agents/docs/piani/contratto-lettura-piani-app-v0_5.md` (§6: funzione e
  risposta), censimento `~/Desktop/censimenti-app/step8-censimento-piano.md`. **L'app legge il piano solo con
  `supabase.rpc('get_my_current_nutrition_plan', { p_known_plan_id, p_known_updated_at })`**: mai le tabelle
  `nutrition_*` né `plans`; nessuna scrittura. Risposta con discriminante `esito`: `nessun_piano` | `invariato` | `piano`.
- Logica pura in `src/core/piano/` (`tipi.ts` forma della risposta e `interpretaRisposta`, che porta a null i valori fuori
  formato e rifiuta le forme sconosciute; `riga.ts` quantità e "nome · quantità", nome breve del pasto; `composizione.ts`
  `componiPiano`; `preselezione.ts` giorno e pasto preselezionati). Regole (decisioni del 24/10/2026): sezioni senza
  righe, pasti senza sezioni visibili e giorni senza pasti visibili si nascondono; un piano senza righe vale "nessun
  piano" ("Piano in elaborazione"). Fisso: pasti per `position`, righe per sezione e poi per riga, senza categorie.
  Variabile: unico giorno, righe per categoria nell'ordine fisso carboidrati, proteine, grassi, fibre, zuccheri
  (sezioni della stessa categoria unite). Quantità: `a_piacere` → "a piacere"; altrimenti `practical_quantity` così
  com'è; altrimenti `quantity` + `measure_type` con i numeri all'italiana; senza nulla solo il nome. Nome del pasto nel
  selettore oltre i 6 caratteri: i primi 5 più "." ("Colaz.", "Spunt."), maiuscole come arrivano. Giorno preselezionato:
  oggi in ora italiana (lunedì = 1) se visibile, altrimenti il primo; pasto preselezionato per fascia (fino alle 10:30
  "colazione", 10:30–15:00 "pranzo", 15:00–18:30 "spuntin", dalle 18:30 "cena", confronto senza maiuscole e spazi ai
  lati, il confine appartiene alla fascia che inizia), altrimenti il primo. "Aggiornato il 12 ottobre" da `updated_at`
  in ora italiana (`etichettaGiornoMese`). Indicazioni per `position`; il pulsante esiste solo se ce n'è almeno una.
- Servizio `src/servizi/piano.ts`: lettura all'avvio dell'app dell'abbonato e al rientro (`aggiornaPiano` in
  `app/(abbonato)/abbonato.tsx`) e all'apertura della scheda (`usePiano`, `src/servizi/usePiano.ts`, sullo stampo di
  `useLetturaMenu`); sempre con la versione nota: `invariato` tiene la copia, `piano` la sostituisce, `nessun_piano` la
  cancella. Copia su file nella cache (`balanced.piano.<clientId>`), servita subito e senza rete; una sola chiamata in
  corso per cliente; memoria con l'esito dell'ultima chiamata (`useMemoriaPiano`). "Esci" la cancella (`svuotaPiano`).
- Vista di sviluppo: `/sviluppo/stati?stato=piano-lettura` (piano composto in forma testuale per l'account in
  sessione; legge lo stato dal portachiavi se la rotta è aperta con `EXPO_PUBLIC_ROTTA_SVILUPPO`). Account: `+test4`
  (fisso inviato), `alessandro@test10.com` (abbonato senza piano → "nessun piano").
- **Lotto 2 (schermate, 25/10/2026)**: `SchermataPiano` (`src/ui/schermate/SchermataPiano.tsx`, Figma 527:2947 fisso,
  527:3070 variabile, 527:3174 in elaborazione): barra superiore, intestazione **fissa** (16 sopra, margini 20, gap 24)
  con la riga del titolo ("Piano" in Accento serif + `AzioneTesto` "Indicazioni", Figma 775:7814, solo se il piano ha
  indicazioni) e il `SelettoreSegmentato` (`src/ui/piano/`, Segmento 528:221: pillola sfondo/campo padding 3/4, voci a
  larghezza uguale, evidenza sfondo/card); sotto, le pagine (giorni del fisso o pasti del variabile) in uno
  ScrollView orizzontale con scatto alla pagina, ciascuna scorrevole in verticale sotto la barra di navigazione
  (`INGOMBRO_BARRA_NAVIGAZIONE + 16`). Selettore e pagine condividono uno shared value di Reanimated (`posizione`):
  trascinando l'evidenza segue il dito, a fine scorrimento si assesta in 300 ms ease-out (`TRANSIZIONI.tacchetteMs`, con
  "Riduci movimento" niente scorrimento animato), il tocco su una voce anima l'evidenza e porta alla pagina. Contenuto:
  `GruppoRighe` (Heading + righe Body con Separatore) e `PieDiPaginaPiano` ("Aggiornato il…"); "Ricetta" non c'è
  (step 9) e non lascia spazio. Fasi: caricamento = segnaposti sulla forma della pagina; errore = Trasversali 3 con
  titolo "Piano"; senza rete senza copia = Trasversali 1; con copia (`daCache`) = Avviso connessione sopra il titolo;
  nessun piano = card "Piano in elaborazione" (padding 32, gap 16). `usePiano` parte dalla copia già in memoria
  (`useLetturaMenu(leggi, iniziale)`). Indicazioni: `SchermataIndicazioni` (Figma 775:7878: freccia sola, titolo in
  Accento serif, Heading + Body per indicazione), rotta `app/indicazioni.tsx` (`animation: 'default'`, gesto dal bordo),
  legge `memoriaPiano()` senza richieste. **Reanimated su nativo ignora gli array di dipendenze** di `useAnimatedStyle`
  e `useAnimatedScrollHandler` e lo segnala con un avviso: non passarli (il plugin Babel traccia da solo).
- Pagina di sviluppo: `/sviluppo/stati?stato=piano-1-fisso|piano-1-fisso-nomi-lunghi|piano-1-fisso-giorno-vuoto|piano-1-senza-indicazioni|piano-2-variabile|piano-2-variabile-nomi-lunghi|piano-3-in-elaborazione|piano-caricamento|piano-errore|piano-senza-rete|piano-senza-rete-copia|piano-1.1-indicazioni|piano-reale|piano-reale-indicazioni|piano-lettura`
  (piani sintetici con i testi di Figma in `src/ui/sviluppo/PianoSchermateSviluppo.tsx`; `piano-reale*` usa l'hook vero
  per l'account in sessione); esiti dei confronti in `~/Desktop/censimenti-app/step8-confronti/`.

## Sostituzione degli alimenti (step 9, lotto 3)

- Riferimenti: contratto `~/Desktop/balanced-client-agents/docs/contratti/contratto-sostituzione-alimenti-v0_8.md` (§1 percorso,
  §3 esiti), server `~/Desktop/balanced-client-agents/docs/server-sostituzione.md` (rotta `POST /v1/sostituzione/alternative`,
  tabella degli errori), contratto di lettura v0.6 (`id` delle righe, §3.1). **L'app non scrive sul database**: il server
  registra da sé ogni chiamata in `food_substitution_events` (mai il profilo).
- Id delle righe: `RigaServer.id` e `RigaPiano.id` (null se fuori formato: la riga resta visibile ma non toccabile). La copia
  del piano sul telefono è versionata (`src/core/piano/copia.ts`, `VERSIONE_COPIA` 2): una copia di un'altra versione (senza
  id) si scarta una volta e la prima lettura parte senza versione nota; `leggiPiano(clientId, { ignoraVersione: true })`
  forza la lettura intera (dopo `riga_non_disponibile`).
- Logica pura in `src/core/sostituzione/` (`server.ts`: corpo `{ riga_id, in_casa }` con il testo pulito e mai oltre 200
  caratteri, lettura della risposta con al massimo tre alternative e `fuori_catalogo` ignorato, codici d'errore → esiti,
  `paragrafiSpiegazione` = spiegazione del server + secondo paragrafo con i motivi degli alimenti in casa non adatti solo se
  il cliente ha scritto qualcosa, come frasi, senza ripetere quelli già nella spiegazione; `pannello.ts`: macchina a stati
  chiuso / avvio / ricerca / alternative / nessunaAlternativa / nonRiconosciuto / errore, ogni apertura riparte da capo, la
  chiamata parte solo da "Trova alternative", la risposta di una richiesta vecchia o dopo la chiusura si ignora,
  `riga_non_disponibile` chiude il pannello ed emette `rileggiPiano`; testi delle card in `testiEsito`).
- Servizi: `src/servizi/agenti.ts` (indirizzo `EXPO_PUBLIC_AGENTI_URL` e `tokenAccesso`, condivisi con il diario vocale),
  `sostituzione.ts` (`trovaAlternative`: `expo/fetch`, attesa massima 35 s, rinnovo del token su 401 e una ripetizione,
  `in_casa_troppo_lungo` → testo accorciato alla metà e una ripetizione; tutorial del Piano nel portachiavi
  `balanced.piano.tutorial.<client_id>`, resta dopo "Esci"), hook `useSostituzione.ts` (stato del pannello, effetti, Notifica
  breve "Il piano è stato aggiornato: tocca di nuovo l’alimento." con rilettura del piano) e `useTutorialPiano`.
- Interfaccia: righe del piano toccabili (`RigaDelPiano` in `src/ui/piano/ContenutoPiano.tsx`, anche "a piacere", fisso e
  variabile); `src/ui/piano/PannelloSostituzione.tsx` (Figma 4 531:3086, 4.1 531:3232, 4.2 531:3374, 4.3 531:3528, 4.4
  789:7727, 4.5 789:7865) sul `PannelloDalBasso` con `spaziatura` 24; `EtichettaAI` (532:3430); Card spiegazione AI con lo
  sfondo `gradienti.cardDiario` e Icona 20/Info; segnaposti della ricerca con il `Segnaposto` (barre 160 e 240); "La tua
  nutrizionista" (4.3, 4.4) chiude il pannello e apre `/nutrizionista`; "Riprova" (4.5) solo per rete, timeout ed errori
  riprovabili; sessione e abbonamento con i testi del diario vocale, senza "Riprova". Errori: rete, tempo scaduto,
  `sostituzione_fallita`, `sostituzione_timeout`, `catalogo_non_disponibile`, `piano_non_leggibile`, `errore_interno` → 4.5.
- Tutorial · 1 (586:5457): solo il fumetto della sostituzione, alla prima visita del Piano con un piano presente, una volta
  per account, sulla prima riga della pagina corrente (misurata con `measureInWindow`, ascissa e larghezza dal margine di
  pagina perché le pagine scorrono in orizzontale), evidenza sfondo/pagina con raggio piccolo (8 ai lati, 3 sopra e sotto);
  `Tutorial` con `disposizione="sottoASinistra"` e `Suggerimento` con `freccia="sopra"` (punta a 32 dal bordo). Un solo
  passo: niente "1 di 2", "Ho capito" come gli altri tutorial. Il fumetto della ricetta arriverà con le ricette.
- Pagina di sviluppo: `/sviluppo/stati?stato=piano-4-sostituzione-avvio|piano-4.1-sostituzione-ricerca|piano-4.2-sostituzione-alternative|piano-4.2-sostituzione-una|piano-4.2-sostituzione-in-casa|piano-4.3-sostituzione-nessuna|piano-4.4-sostituzione-non-riconosciuto|piano-4.5-sostituzione-errore|piano-4.5-sostituzione-sessione|piano-tutorial-1-sostituzione`
  (dati sintetici, nessun server; `piano-reale` usa la sostituzione vera); esiti dei confronti in
  `~/Desktop/censimenti-app/step9-confronti/` (`strumenti/confronto-step9.sh`).

## Ricette e Le tue ricette (step 9, lotto 3)

- Riferimenti: contratto `~/Desktop/balanced-client-agents/docs/contratti/contratto-ricette-v0_2.md` (§1 percorso, §3.2
  porzioni, §5 esiti), server `~/Desktop/balanced-client-agents/docs/server-ricette.md` (rotte `POST /v1/ricette/idee` e
  `/v1/ricette/ricetta`, tabella degli errori), tabella `client_saved_recipes` (migrazione `20261028220205` del repo degli
  agenti). **Unica scrittura dell'app sul database:** inserimento ed eliminazione in `client_saved_recipes` con la sessione
  del cliente (RLS, come il diario), mai modifiche; il server registra da sé ogni chiamata in `recipe_generation_events`.
- Logica pura in `src/core/ricette/` (`server.ts`: corpi delle due chiamate, campo pulito e mai oltre 200 caratteri, lettura
  delle risposte con al massimo tre idee, `richiesta_id` e `stima` rimandati tali e quali, ricetta con la forma `grezza` da
  salvare, codici d'errore → esiti; `tempo.ts`: "20 minuti · Pranzo", "30 minuti · più 3 ore di riposo · Spuntino", "Pranzo ·
  20 min", riga "Per 8 porzioni · La tua porzione: …"; `contesto.ts`: nel fisso il giorno del selettore con i pasti del giorno
  nel loro ordine e senza preselezione, nel variabile il pasto del selettore; `pannello.ts`: macchina a stati chiuso / avvio /
  ricerca / idee / attesaRicetta / nessunaIdea / errore, la chiamata parte solo da "Trova idee" e la seconda solo da "Vedi la
  ricetta" dopo il tocco di un'idea, risposte vecchie o dopo la chiusura ignorate; **ricetta pronta** (decisione del
  29/10/2026): il pannello resta aperto (`ricettaPronta`, stesso aspetto dell'attesa) mentre la pagina della ricetta entra da
  destra sopra di lui, e si chiude **senza animazione** solo a transizione finita (`transitionEnd` della rotta `/ricetta` →
  `segnalaRicettaMostrata` → evento `ricettaMostrata`; riserva di 1,5 s se l'evento non arriva; `PannelloDalBasso
  chiusuraIstantanea`), così tornando indietro si vede il Piano senza pannello e in mezzo non compare mai il Piano;
  `pasto_non_disponibile` chiude il pannello
  ed emette `rileggiPiano` (Notifica breve "Il piano è stato aggiornato: tocca di nuovo “Ricetta”."), `stima_non_plausibile` e
  `idea_non_ammessa` tornano alla ricerca delle idee, "Riprova" ripete la chiamata fallita; `salvate.ts`: riga da inserire,
  elenco dalla più recente, `salvaRicetta` / `eliminaRicetta` con uno scrittore iniettabile per i test; `nomi.ts` →
  `docs/diario-nomi.md`).
- Servizi: `src/servizi/ricette.ts` (`trovaIdee` attesa 65 s, `preparaRicetta` attesa 95 s, `expo/fetch`, rinnovo del token su
  401 e una ripetizione, `campo_troppo_lungo` → testo accorciato alla metà; memoria della ricetta pronta per la pagina),
  `ricetteSalvate.ts` (lettura con colonne esplicite filtrata per cliente e copia su file `balanced.ricette.<clientId>` nella
  cache, inserimento con `select('id, created_at')`, eliminazione per id, memoria aggiornata subito), hook `useRicette.ts`
  (pannello + `useRicetteSalvate`). "Esci" svuota memoria e copia.
- Interfaccia: accesso "Ricetta" sotto il selettore, a destra, in ogni pagina del fisso e del variabile
  (`EtichettaAIToccabile` in `src/ui/piano/EtichettaAI.tsx`, area toccabile 44 con l'hitSlop; riga alta 20 seguita subito dal
  primo pasto, Figma 817:7859); `src/ui/piano/PannelloRicetta.tsx` (Figma 5 536:3448, 5.1 536:3626, 5.2 537:4384, 5.3
  536:3770, 5.3.1 824:8046, 5.3.2 826:8118, 5.3.3 826:8283, 5.7 818:8055, 5.8 818:8193, 5.8.1 826:8443) con le `Opzione` dei pasti a capo (gap 4), le card delle idee (bordo 2
  `bordo/selezione` sulla scelta) e la Card spiegazione AI con la nota fissa e la frase sugli ingredienti;
  `src/ui/piano/BarraAttesa.tsx` (barra 4 che si riempie in 10 s con "Circa 10 secondi", poi ferma quasi piena con "Ancora
  qualche secondo…"; compare aprendosi in 300 ms ease-out, senza animazione con "Riduci movimento"; 10 s perché il server è
  pubblicato con `RICETTE_EFFORT=low`); `SchermataRicetta` (5.4 539:3500, 5.5 818:7834, 5.6 818:7907, Menu 7.2 818:7983: H2,
  sottotitolo, Ingredienti con l'eventuale riga della porzione, Preparazione, Card spiegazione AI, "Salva ricetta" →
  "Salvata" oppure "Elimina ricetta" con l'`Alert` di sistema) e `SchermataRicetteSalvate` (Menu 7 539:3724, 7.1 539:3777,
  righe `RigaElenco dueRighe`). Rotte `app/ricetta.tsx` (legge la memoria, nessuna richiesta), `app/ricette/index.tsx`,
  `app/ricette/[id].tsx`; voce "Le tue ricette" nel menu tra Peso e misure e Contenuti.
- **Tutorial del Piano a due fumetti** (chiave nuova `balanced.piano.tutorial-2.<client_id>`, così chi aveva chiuso quello a
  un fumetto vede la versione nuova): "1 di 2" sulla prima riga con "Avanti" (586:5457), "2 di 2" su "Ricetta" con "Ho capito"
  (586:5598, `Tutorial` con `disposizione="sottoADestra"`, punta sotto il centro dell'elemento, evidenza 8 ai lati e 6 sopra e
  sotto). `Suggerimento` ha `passo`, `azione` e `centroPunta`.
- Disegni aggiunti il 29/10/2026: 5.3.2 attesa oltre il tempo stimato (826:8118, barra ferma a 335/353), 5.3.3 idee con
  ingredienti non usati (826:8283, secondo paragrafo della Card spiegazione AI), 5.8.1 errore nella preparazione (826:8443),
  riposo nel sottotitolo di 5.5 ("50 minuti · più 2 ore di riposo · Spuntino"). La Notifica breve di 5.6 sta in basso come
  tutte le Notifiche brevi.
- Pagina di sviluppo: `/sviluppo/stati?stato=piano-5-ricetta-fisso|piano-5-ricetta-fisso-scelto|piano-5.1-ricetta-variabile|piano-5.2-ricetta-ricerca|piano-5.3-ricetta-idee|piano-5.3-ricetta-idee-selezionata|piano-5.3.3-ricetta-idee-frase|piano-5.3.1-ricetta-attesa|piano-5.3.2-ricetta-attesa-oltre|piano-5.4-ricetta|piano-5.5-ricetta-porzioni|piano-5.6-ricetta-salvata|piano-5.6-ricetta-errore-salvataggio|piano-5.7-ricetta-nessuna-idea|piano-5.8-ricetta-errore|piano-5.8.1-ricetta-errore-ricetta|piano-5.8-ricetta-errore-sessione|piano-tutorial-1-sostituzione|piano-tutorial-2-ricette|menu-7-ricette|menu-7.1-ricette-vuoto|menu-7.2-ricetta-salvata|menu-7-ricette-caricamento|menu-7-ricette-errore|menu-7-ricette-senza-rete-copia`
  (dati sintetici, nessun server; `piano-reale` usa le ricette vere); esiti dei confronti in
  `~/Desktop/censimenti-app/step9-confronti-ricette/` (`strumenti/confronto-step9-ricette.sh`).

## Notifiche push, carosello del primo accesso e consenso AI (step 6, lotto dell'app)

- Riferimenti: contratto `~/Desktop/balanced-client-agents/docs/contratti/contratto-notifiche-v0_2.md`, server
  `~/Desktop/balanced-client-agents/docs/server-notifiche.md` (tipi, testi, `data` della push, id delle categorie Android),
  censimento `~/Desktop/censimenti-app/step6-censimento-notifiche.md`. Tabelle `client_devices` e `client_consents` (migrazioni
  `20261029224322` e `20261029224353` del repo degli agenti, RLS per il cliente): **l'app scrive solo le proprie righe** con la
  sessione del cliente (telefoni: lettura, inserimento, aggiornamento, mai cancellazioni; consensi: lettura e inserimento).
- Logica pura in `src/core/notifiche/push.ts` (categorie Android `nutrizionista` / `promemoria` con gli id del server,
  lettura dei `data` della push, tipo → destinazione del contratto §2, scheda di partenza e rotta), `src/core/notifiche/dispositivo.ts`
  (righe di `client_devices`, azione in Account per permesso), `src/core/consenso/consenso.ts` (`ai_features`, `text_version`
  `v1`, valido se l'ultima riga è `granted`, testi del pannello per funzione), `src/core/primoAccesso/carosello.ts` (macchina a
  stati delle 5 pagine, testi di Figma 586:4905 … 586:5154).
- Servizi: `src/servizi/notifichePush.ts` (**unico import di expo-notifications**: banner anche con l'app aperta, categorie create
  prima della richiesta del permesso, permesso, codice FCM con `getDevicePushTokenAsync` — mai il codice push di Expo —, ascolto,
  notifiche locali di prova solo in `__DEV__`), `dispositivo.ts` (riga del telefono creata o aggiornata all'avvio da
  `app/index.tsx` con permesso, versioni, modello, ultimo accesso; ritrovata per `installation_id` nel portachiavi
  `balanced.installazione` o per codice; "Esci" la disattiva con motivo `logout` **prima** del signOut; il permesso cambiato si
  riscrive da solo; senza codice — iPhone senza credenziali Apple, simulatore — nessuna scrittura), `consenso.ts` (ultima riga
  in memoria, letta all'avvio; `registraConsensoAI(clientId, 'granted' | 'revoked')`), `primoAccesso.ts` ("visto" nel portachiavi
  `balanced.primo-accesso`, per telefono, resta dopo "Esci"), `aperturaNotifiche.ts` (ascolto avviato dal layout radice; la
  destinazione di una notifica toccata ad app chiusa si conserva finché il layout `(abbonato)` non è montato; apertura = chiusura
  delle pagine sopra le schede, `replace` della scheda di partenza e `push` della pagina, così "indietro" torna alla scheda; con
  l'app aperta all'arrivo si aggiornano campanella e pallino di Revisioni), hook `useConsensoAI.ts` e `usePermessoNotifiche.ts`.
- Carosello (`app/primo-accesso.tsx`, `src/ui/primoAccesso/`): dopo la lettura dello stato, per ogni cliente con profilo, una volta
  per telefono; "Salta" (pagine 1–3) → pagina 4; pagina 4 "Accetto" scrive `granted` e passa alla 5 (senza rete resta con la
  Notifica breve), "Non ora" prosegue senza scrivere, "Informativa" apre l'informativa privacy; pagina 5 "Attiva le notifiche"
  chiede il permesso di sistema (dopo le categorie) e aggiorna la riga del telefono, "Più tardi" prosegue. Le anteprime delle
  pagine 2 e 4 sono le schermate vere ridotte all'84 % dentro una card di 380 (`Anteprime.tsx`), la 3 è la Card revisione Nuova
  con foto e nome della nutrizionista del cliente (iniziali senza foto, `autoreRevisione`). **Correzioni del 31/10/2026**: le
  tacche sono l'`IndicatoreAvanzamento` del diario con `larghezzaAttivo="doppia"` (attiva lunga il doppio, Figma 586:4923) e la
  stessa animazione di 300 ms ease-out; nelle pagine 4 e 5 "Salta" non c'è e le tacche occupano tutta la larghezza: lo spazio
  del pulsante (misurato una volta, poi a larghezza fissa così il testo non va a capo) si anima a zero insieme alla dissolvenza,
  niente animazione con "Riduci movimento". L'illustrazione non ha più `overflow: hidden`: con poco spazio (schermi bassi, testo
  di sistema ingrandito) il titolo centrato della pagina 1 veniva tagliato sopra e sotto; lo spazio extra di `Testo` ora segue la
  scala dei font del sistema (`PixelRatio.getFontScale`). Verifica dei titoli: `/sviluppo/titoli` ha anche i cinque titoli del
  carosello; strisce dell'allungamento delle tacche in `step6-confronti/tacche-*.png`.
- Consenso al primo uso: `src/ui/consenso/ConsensoAI.tsx` (`CardConsensoAI` dentro i pannelli Sostituisci e Ricetta al posto del
  contenuto — stato `consenso` degli hook `useSostituzione` / `useRicette`: "Trova" senza consenso valido o risposta 403
  `consenso_mancante` → card; "Accetto" scrive e fa partire o ripetere la chiamata; `PannelloConsensoAI` sopra Racconta, "Non ora"
  torna a Oggi). I codici `consenso_mancante` → esito `consensoMancante` e `consenso_non_verificabile` → `riprovabile` stanno nei
  `server.ts` di sostituzione, ricette e racconta (e in `compila.ts`); in Racconta l'audio resta per il "riprova".
  Il consenso del diario vocale salvato solo sul telefono è stato tolto (la chiave vecchia si cancella all'apertura) e Racconta · 2
  è solo la richiesta del permesso del microfono (testo di Figma 459:676).
- Account: card Notifiche con Messaggio + "Attiva le notifiche" (permesso da chiedere) o "Apri le impostazioni" (negato senza
  poter richiedere), interruttore "Funzioni con intelligenza artificiale" in Privacy e dati (prima riga; `revoked` / `granted`).
  Campanella: tipo `plan_sent` → "Il tuo piano è pronto" / "<Nome> ha preparato il tuo piano alimentare." → Piano.
- Configurazione nativa: plugin `expo-notifications` in `app.json` (icona `assets/notifica-android.png` dal componente Figma
  831:8741, sagoma bianca 96 × 96 generata da `render.swift` sul Mac; colore `#347F75` = `azione/primaria`, unico valore scritto a
  mano perché `app.json` non legge i token; categoria predefinita `nutrizionista`), `android.googleServicesFile` =
  `google-services.json` (in `apps/app/`, **ignorato da git**), `expo-device` per modello e versione del sistema. Su iOS il plugin
  aggiunge l'entitlement `aps-environment = development` senza credenziali: predisposizione, nessuna push finché non c'è
  l'account Apple. Dopo le modifiche: `npx expo prebuild -p android` / `-p ios` e nuova build di sviluppo.
- Prove: `/sviluppo/notifiche-prova` (solo `__DEV__`) programma notifiche locali con gli stessi `data` del server per ogni tipo,
  mostra permesso, codice, riga del telefono, consenso e destinazione in attesa, azzera il carosello. Pagina degli stati:
  `/sviluppo/stati?stato=primo-accesso-1|…|primo-accesso-5|racconta-consenso|piano-4.6-sostituzione-consenso|piano-5.9-ricetta-consenso|account-2-notifiche-disattivate|account-3-notifiche-negate|account-1|menu-2-notifiche`;
  esiti dei confronti in `~/Desktop/censimenti-app/step6-confronti/` (`strumenti/confronto-step6.sh`).
- **Correzioni dopo le prove del 31/10/2026** (esiti in `~/Desktop/censimenti-app/correzioni-step6/`,
  `strumenti/confronto-correzioni-step6.sh`):
  1. Notifica toccata che portava a Oggi senza il pannello: il segnale "layout dell'abbonato montato" era un booleano e un
     `router.replace` sulla stessa scheda (apertura di una notifica, riga della campanella) rimonta il gruppo: il nuovo layout
     metteva vero, lo smontaggio del vecchio rimetteva falso e da lì ogni notifica restava parcheggiata. Ora si contano le istanze
     (`src/core/notifiche/montaggio.ts`, test del rimontaggio). Registro di sviluppo delle aperture (`registroApertura`, solo
     `__DEV__`, ultime 40 righe) nella pagina `/sviluppo/notifiche-prova`. Riprodotto e verificato con +test4 sull'emulatore:
     da Oggi, dalla pagina delle notifiche dopo una riga della campanella, da Piano, due notifiche ravvicinate, processo ucciso.
     Per le prove ad app chiusa: `am force-stop` cancella gli allarmi delle notifiche programmate; usare Home + `am kill`.
  2. Android, "g" di "giornata!" nella Card diario **tagliata in basso** (la prima verifica a occhio era sbagliata; con la
     misura a pixel la "g" scendeva 5,3 dp sotto la base della "i" contro 6,7 su iPhone). Causa: con l'interlinea sotto
     l'altezza naturale lo span dell'interlinea di React Native riduce la discesa dell'ultima riga e la TextView ritaglia il
     disegno al riquadro delle righe, padding compreso. Correzione in `Testo`, solo Android: `overflow: 'visible'` sugli stili
     con interlinea stretta (React Native disegna il layout senza il ritaglio della TextView e le discendenti escono nel padding
     già previsto). Dopo: 6,9 dp su Android a scala 1,0 e 1,3 (serif del carosello da 4,6 a 7,2; Display uguale al riferimento
     con interlinea larga); iPhone identico al pixel (0 pixel diversi a testo normale e molto grande). Verifica: blocco
     "discendenti" di `/sviluppo/titoli` con `strumenti/discesa-g.mjs` (discesa della g rispetto alla i che la segue) e
     `strumenti/profilo-g.mjs` (pixel delle ultime righe: un occhiello intero finisce con pochi pixel, uno tagliato con la riga
     più larga); numeri in `correzioni-step6/punto2-g-android/misure.md`. Il cambio della scala dei caratteri a app aperta
     lascia misure dei testi stantie (una riga serif andava a capo): per le prove riavviare l'app dopo `settings put system
     font_scale`; un elemento in fondo allo schermo è tagliato dal bordo, non dal testo.
  3. Indicazioni: freccia e titolo fissi, scorre solo il testo (`Pagina scorrevole={false}` + ScrollView, Figma 775:7878).
  4. Ricetta salvata: la Notifica breve sta sopra il pulsante "Salvata" (`NotificaInBasso sopra`, Figma 818:7907).
  5. Tutorial · 3 e · 4 di Racconta: l'elemento evidenziato è "Tocca per iniziare" + timer + pulsante (`TimerEPulsanteTutorial`),
     il fumetto sta sopra e il timer resta leggibile; il contenitore misurato è largo tutta la riga perché su Android la copia
     sopra il velo, larga al pixel quanto il testo, andava a capo.
  6. Segnaposti della ricerca (Sostituisci 4.1, Ricetta 5.2): barre 160 × 16 e 240 × 12 (`RigaSegnaposto` con altezza).
  7. **Notifiche viste quando il contenuto è visto** (unico meccanismo): all'apertura del pannello di una giornata
     (`usePannelloGiornata.apriGiornata`) o della lettura di una revisione (`useLetturaRevisione`), da qualunque percorso (push,
     tendina, campanella, Card settimana, Revisioni), `segnaVisteContenuto(riferimento, notificaId?)` prende dall'elenco in
     memoria gli id non visti con lo stesso `reference_id` (`idDaSegnareViste`) e scrive **una sola** modifica
     `viewed_at` (`.in('id', ids).is('viewed_at', null).eq('user_id')`), memoria e copia su file aggiornate subito (pallino della
     campanella spento senza riletture); nessun id → nessuna scrittura; ad app chiusa con l'elenco non caricato vale il
     `notifica_id` della push. Verificato: una PATCH sola nei log di PostgREST, nessuna per una giornata senza notifiche.

## Nuova customer journey · Fase 5 (12/12/2026): promemoria push di consulenze e visite di controllo, lato app

- Riferimenti: contratto delle notifiche v0.4, censimento `~/Desktop/censimenti-app/censimento-fase5-promemoria-push.md`, bozza
  della migrazione `~/Desktop/censimenti-app/fase5-bozza-migrazione.sql` (non applicata: funzioni e job del database li applica
  la chat di progetto; i testi delle push li compone il server degli agenti).
- **Quattro tipi nuovi di `client_notifications`**: `consultation_reminder_day_before`, `consultation_reminder_hour_before`,
  `control_visit_reminder_day_before`, `control_visit_reminder_hour_before`. Sono **solo push**: stanno in `TIPI_ESCLUSI`
  (`src/core/notifiche/notifiche.ts`, mai nella campanella né nel pallino) e in `TIPI_PROMEMORIA` (`src/core/notifiche/push.ts`,
  categoria Android "Promemoria"). Le build precedenti li mostrerebbero nella campanella con i testi della riga.
- **Destinazione `appuntamenti`** (`DestinazionePush`, nome del server `appuntamenti`): `/appuntamenti` sopra la scheda Oggi,
  anche ad app chiusa come le altre destinazioni. Vale per i quattro tipi e per `measurement_update` quando la push non porta
  una destinazione; **la destinazione mandata dal server vince sempre sul tipo**, quindi il promemoria delle misure apre
  Appuntamenti solo da quando il server manda `appuntamenti` al posto di `peso_misure`.
- **Menu · Appuntamenti**: ogni riga di `control_visits` è una "Visita di controllo", anche il primo controllo (`is_initial` non
  si legge più); la durata dei controlli viene dalla riga (`durataDaOrari`, 20 minuti come riserva), quella della prima visita
  (`appointments`) resta 40 minuti qualunque sia il blocco in calendario.
- Analisi: nell'evento `notifica_aperta` i quattro tipi valgono `consulenza_domani`, `consulenza_tra_un_ora`, `controllo_domani`,
  `controllo_tra_un_ora` (`VALORE_PER_TIPO_NOTIFICA` in `src/core/analisi/eventi.ts`, piano di traccia aggiornato).
- Prove: `/sviluppo/notifiche-prova` ha una notifica locale per ogni promemoria (nessuna push vera); verifica dell'apertura
  dal debugger in `~/Desktop/censimenti-app/journey-fase5/`.

## Esperimenti sulla condivisione · "Partire bene" e "Non fermarsi" (30/12/2026, versione 1.2.0), lato app

- Riferimenti: censimento `~/Desktop/censimenti-app/censimento-esperimenti-condivisione.md` (parti A, B, C, D, F); migrazione
  `supabase/migrations/20261230194524_percorso_diario.sql` (applicata dalla chat di progetto, file identico allo statement
  registrato, verificato con l'impronta md5): calendario `percorso_diario(date)` e campo calcolato
  `public.stato_percorso(clients)`; Figma pagina "🧪 App iOS Android · Esperimenti": Partire bene · 1 `1208:461`, Pausa · 1
  `1198:10641`, · 2 `1198:10708`, · 3 `1198:10775`, · 4 `1198:10842`. Confronti in
  `~/Desktop/censimenti-app/esperimenti-condivisione/`.
- **Giorni e regole li decide solo il database.** `stato_percorso` (`{ percorso, giorno, card, ripresa_il }`, anche `null`)
  si legge nella stessa select dello stato (`SELEZIONE_STATO`), senza richieste in più. L'app ne porta nel profilo solo
  `card` e `ripresaIl` (`percorsoDaRiga` in `src/core/percorso/percorso.ts` → `Profilo.percorso`): **nessun conteggio di
  giorni, nessuna soglia, nessuna eccezione per cliente**. `null`, forma sconosciuta o card che questa versione non conosce
  → tutto come nella 1.1.0. Testi e chiavi stanno in quel solo file (`CARD_PERCORSO`, `TESTI_RIPRESA`); un test legge dal
  file della migrazione le card e i tipi di notifica del calendario: un valore nuovo nel database lo fa fallire.
- **Card di Oggi** (`messaggioCard`): finché il diario di oggi non è condiviso la card cambia titolo e sottotitolo, e il
  sottotitolo prende il posto della data (`SalutoDiario sottotitolo`). **Il messaggio resta fino alla condivisione**
  (correzione del 30/12/2026): anche con una bozza (pulsante "Continua") e anche a card aperta, mentre si scrive; la
  regola guarda solo la card del database e "condiviso". Pulsanti, blocchi e tutto il resto restano quelli di sempre; dopo
  la condivisione "Hai condiviso la giornata!". `inizia_piano` → "Inizia il tuo piano, {nome}!", `riparti` → "Riparti da
  oggi, {nome}!" (entrambe "Condividi la giornata con la tua nutrizionista."), `non_perfetti` → "Non serve essere
  perfetti!" / "Riprendi a condividere, un po’ alla volta.", `progressi` → "Una pausa non cancella i tuoi progressi." /
  "Riprendi da oggi, ritroviamo insieme il ritmo.". In corsivo serif il nome, oppure l'ultima parola (senza nome: "Inizia
  il tuo *piano!*", "Riparti da *oggi!*", non disegnati in Figma). La copia della card sopra il velo del tutorial è la
  stessa card.
- **Pannello "Bello rivederti"** (`src/ui/diario/PannelloRipresa.tsx`, Pausa · 4: `PannelloDalBasso` spaziatura 24, titolo
  H1 centrato, foto 48 con le iniziali come riserva, messaggio tra virgolette, "Chiudi" terziario compatto). Compare
  quando `ripresa_il` ha una data diversa dall'ultima mostrata a quel cliente (portachiavi
  `balanced.oggi.ripresa.<client_id>`, resta dopo "Esci" come i tutorial) e **solo con lo stato appena letto dal server**
  (`statoDalServer()` in `statoCliente.ts`), mai con la copia salvata. Due momenti (`src/servizi/ripresa.ts`):
  1. subito dopo la condivisione che chiude la pausa: `useDiario.condividi` e `useRiepilogo.invia` chiamano
     `dopoCondivisione`, che rilegge lo stato in modo forzato (`rileggiStatoDopoCondivisione`) e aspetta al massimo 2
     secondi (`ATTESA_RILETTURA_MS`): **pannello oppure Notifica breve, mai insieme** (`seguitoCondivisione`); rilettura
     fallita o lenta → Notifica breve, e il pannello al rientro successivo. Da Racconta compare dopo il ritorno in Oggi;
  2. alla prima apertura o al primo rientro in Oggi (`useMomentiRipresa`), per la bozza partita da sola alle 23:50.
  Si apre solo con Oggi in vista, card chiusa, nessun altro pannello e nessuna Notifica breve
  (`pannelloRipresaAperto`); **prima il pannello, poi il tutorial della legenda** (`tutorialConRipresa`). La data si
  salva quando il pannello si apre davvero. "Esci" svuota la ripresa in sospeso (`svuotaRipresa`).
- **Rilettura dello stato dopo ogni condivisione riuscita** (scritta o da Racconta): serve anche a togliere la card del
  percorso senza aspettare il rientro. Con `giaCondiviso` (riga già condivisa dal server) non si rilegge: vale il rientro.
- **Notifiche**: `TIPI_PERCORSO_DIARIO` (`diary_start_checkin`, `diary_start_value`, `diary_pause_restart`,
  `diary_pause_not_perfect`, `diary_pause_progress`) in `src/core/notifiche/notifiche.ts`: fuori dalla campanella e dal
  pallino (`TIPI_ESCLUSI`), categoria Android "Promemoria", apertura su Oggi, valori di `notifica_aperta` con lo stesso
  nome (piano di traccia aggiornato; nessun altro evento nuovo). Testi e invii sono del server e del database.
- **Invio serale** (migrazione `supabase/migrations/20261230205309_invio_serale_2040.sql`, applicata dalla chat di
  progetto, file identico allo statement registrato, impronta md5 verificata): il trigger delle push inoltra anche i
  cinque tipi nuovi; `queue_diary_journey_notifications()` scrive le righe alle 20:40 italiane solo per chi ha un
  telefono con le notifiche attive, mai due volte lo stesso tipo nello stesso giorno; il job `diary-journey-app-2040`
  nasce spento. **Mai chiamare la funzione a mano:** scrive per i clienti veri.
- **Decisioni confermate da Alessandro (30/12/2026):** senza nome il corsivo va sull'ultima parola; sugli schermi larghi
  titoli e pannello vanno a capo solo quando non ci stanno (nessun a capo fisso). Il messaggio "solo sulla card chiusa" è
  stato poi sostituito, lo stesso giorno, dalla regola "fino alla condivisione" qui sopra.
- Sviluppo: `/sviluppo/situazione` forza `stato_percorso` dell'account in sessione (card, card sconosciuta, ripresa,
  `null`) senza scrivere dati e azzera la ripresa già mostrata; pagina degli stati
  `percorso-1-inizia-piano|percorso-2-riparti|percorso-3-non-perfetti|percorso-4-progressi|percorso-bozza|percorso-aperta-progressi|percorso-aperta-inizia|percorso-flusso|percorso-sconosciuta|percorso-tutorial-diario|ripresa-pannello|ripresa-pannello-legenda|ripresa-flusso|ripresa-flusso-legenda|ripresa-flusso-lenta|ripresa-flusso-fallita|ripresa-flusso-gia-mostrata|ripresa-flusso-nessuna`
  (parametri `&nome=…`, `&nome=-` senza nome, `&foto=no`; i flussi usano il servizio vero con una rilettura finta);
  `/sviluppo/notifiche-prova` ha una notifica locale per ogni tipo nuovo. **Sul simulatore non si condividono giornate.**

## Aggiornamenti senza store (EAS Update, 30/12/2026, versione 1.2.0)

- **Versione 1.2.0** (`expo.version`). `expo-updates` 58.0.25, configurato in `app.json`: `runtimeVersion: { policy:
  "appVersion" }` (versione di runtime = versione dell'app), `updates.url` del progetto EAS esistente
  (`https://u.expo.dev/<projectId>`), `checkAutomatically: "ON_LOAD"`, `fallbackToCacheTimeout: 0`. Canali in `eas.json`:
  profilo `preview` → canale `preview`, profilo `production` → canale `production`. Nessuna firma degli aggiornamenti
  (code signing) per ora.
- **L'avvio non aspetta mai la rete**: l'app parte subito con il codice che ha già (quello della build o l'ultimo
  aggiornamento scaricato), controlla e scarica in secondo piano, e l'aggiornamento vale dal riavvio successivo. Nessun
  messaggio, nessun riavvio forzato, nessuna chiamata a `checkForUpdateAsync` / `reloadAsync` nel codice. Se un
  aggiornamento fa chiudere l'app all'avvio, expo-updates prova da solo a tornare al codice precedente (misure di
  protezione attive: `disableAntiBrickingMeasures` non è impostato).
- **Regola della versione**: un aggiornamento raggiunge tutte le build con la stessa versione di runtime sul suo canale.
  Per questo **ogni modifica alla parte nativa** (pacchetto con codice nativo, `app.json`, plugin, permessi, icone,
  manifesto della privacy, SDK di Expo) **richiede una versione nuova dell'app e una build per gli store**; senza store
  passa solo ciò che è JavaScript e risorse (schermate, testi, logica, correzioni, immagini e font già previsti).
- **Unico import** in `src/servizi/aggiornamenti.ts`: `canaleAggiornamenti()` e `infoAggiornamenti()` (pagina
  `/sviluppo/monitoraggio`: canale, versione di runtime, se gira il codice della build o un aggiornamento, id). Nelle
  build di sviluppo gli aggiornamenti sono spenti (il codice arriva da Metro).
- **Ambiente degli eventi di analisi**: dalla 1.2.0 si ricava prima dal canale della build (`profiloPerAmbiente` in
  `src/core/analisi/eventi.ts`), perché dopo un aggiornamento `extra.profiloBuild` è quello di chi ha pubblicato (assente)
  e gli eventi dei clienti sarebbero diventati `preview`. I nomi dei canali devono restare uguali ai nomi dei profili.
- **Variabili al momento della pubblicazione**: le `EXPO_PUBLIC_*` entrano nel codice quando si pubblica, quindi un
  aggiornamento si pubblica **sempre con l'ambiente EAS del suo canale** (`eas update --channel production --environment
  production`, oppure `preview` con `preview`): altrimenti l'aggiornamento di produzione porterebbe l'ambiente Sentry
  `preview` e la pagina di monitoraggio, o partirebbe senza indirizzi e chiavi.
- **Sentry dopo un aggiornamento**: l'SDK riconosce expo-updates da solo (contesto `ota_updates` e tag con canale,
  versione di runtime e id dell'aggiornamento; breadcrumb `expo.updates`, che il nostro filtro lascia senza dati); la
  release resta quella della build nativa. Le mappe del codice dell'aggiornamento **non** le carica nessuno in
  automatico: dopo ogni `eas update`, dalla stessa cartella, `SENTRY_AUTH_TOKEN=… npx sentry-expo-upload-sourcemaps dist`
  (organizzazione e progetto li legge dal plugin in `app.json`; il token non sta nel repo). Senza questo passaggio gli
  errori arrivano lo stesso, ma con il codice illeggibile.
- **Cosa manda expo-updates a Expo** a ogni controllo: piattaforma, versione di runtime, canale, id dell'aggiornamento in
  uso, un codice casuale dell'installazione (`EAS-Client-ID`) e, dopo una chiusura anomala, il testo dell'errore fatale
  precedente (al massimo 1024 caratteri); nessun dato dell'account. Vedi il report del 30/12/2026 per le dichiarazioni
  sulla privacy.
- **Mai `eas update` senza approvazione esplicita**, come build e pubblicazioni. Dopo la modifica: `npx expo prebuild -p
  ios` / `-p android` e nuova build di sviluppo (la build precedente si ferma all'avvio: manca il modulo nativo
  `ExpoUpdates`, richiamato anche da PostHog).

## Android (verifica del 29/10/2026 e lotto 1 di correzioni del 30/10/2026)

- Strumenti sul Mac: OpenJDK 17 (formula Homebrew `openjdk@17`, la cask Zulu chiede sudo) e SDK da riga di comando in
  `/opt/homebrew/share/android-commandlinetools` (platform-tools, emulator, platforms 37.0 e 36, build-tools 37.0.0,
  NDK 27.1, CMake, immagine Android 17 con Google Play); AVD `Pixel_9a_API_37`. Variabili d'ambiente in
  `~/Desktop/censimenti-app/strumenti/env-android.sh` (da aggiungere a `~/.zshrc`). Build: `npx expo run:android
  --device emulator-5554` (12 min la prima volta; `npx expo prebuild -p android` dopo ogni modifica ad `app.json`), poi
  `adb reverse tcp:8081 tcp:8081`. Screenshot e tocchi con `strumenti/android-azioni.sh` (pixel fisici 1080×2424;
  `input text` non accetta accenti); debugger di Metro per dispositivo con `strumenti/valuta-su.mjs sdk_gphone|iPhone`.
  Fast Refresh non sempre arriva al bundle Android: dopo una modifica ai moduli del tema riavviare l'app.
- **Le correzioni Android stanno in rami `Platform.OS === 'android'`**: su iOS non cambia nulla, verificato con il
  confronto a pixel prima/dopo (`android-verifica/dopo/ios-confronto/`). Esiti e confronti con Figma in
  `~/Desktop/censimenti-app/android-verifica/` (`report.md`, `dopo/`).
- Indietro di sistema (tasto o gesto): nel layout del gruppo `(abbonato)` un `BackHandler` con `useFocusEffect` porta a
  Oggi da Piano, Revisioni e Account e da Oggi lascia fare al sistema (app in secondo piano, ripresa senza riavvio);
  `Tutorial` e `PannelloDalBasso` hanno il loro gestore (registrato dopo, quindi chiamato prima) e chiudono se stessi;
  Racconta usa `usePreventRemove`. Nelle pagine sopra le schede vale lo stack.
- Testi: `correzioneVerticaleAndroid` in `testo-correzioni.ts` (scelta in `Testo` per piattaforma), misurata con
  `strumenti/misura-titoli2.mjs` (distanza cella → primo pixel del titolo su `/sviluppo/titoli`, emulatore 2,625× vs
  simulatore 3×, tolleranza 0,5 dp); per h1 e h1Accesso conta la riga mista di `TitoloAccento`.
- Alone sfumato (giorno di oggi in Card settimana, pallino della card revisione): `src/ui/Alone.tsx`, sfumatura radiale
  SVG sotto il cerchio con il profilo del rendering Figma 449:253, solo Android; su iOS resta `shadow*`.
- Piede dei pannelli: `paddingInferioreSicuro` (`src/ui/areaSicura.ts`) aggiunge 8 all'area di sistema di Android
  (24 gesti / 48 tre tasti, Figma «Schermo Android» 414:34) così la distanza dal bordo è quella dell'iPhone.
- Avvio: `android.backgroundColor` crema in `app.json` (finestra tra splash e primo frame). Appunti: su Android 13+
  nessuna Notifica breve dopo la copia (il sistema mostra la sua anteprima). Peso e misure: la copia su file compare
  subito (`useLetturaMenu` con `copia`, vale anche per iOS). Permesso microfono «solo questa volta»: alla scadenza
  il flusso riparte dalla schermata del consenso senza errori (nessuna modifica necessaria).
- Scorrimenti: ogni ScrollView, FlatList e pagina orizzontale del Piano prende `{...PROPRIETA_SCORRIMENTO}`
  (`src/ui/scorrimento.ts`): su Android `overScrollMode="never"` (niente stretch overscroll di Android 12+), su iOS
  la costante è vuota. Vale anche per le liste future. Verifica: screenshot a metà di un trascinamento oltre il bordo
  uguale a quello a riposo (`android-verifica/dopo/app/overscroll/`).
- Restano come sono: avvisi di sistema in stile Android, tastiera che segue il tema del telefono, richiesta
  «dispositivi nelle vicinanze» (solo build di sviluppo, `ACCESS_LOCAL_NETWORK` del manifest debug di react-android).

## Build Android firmata ed EAS (lotto 1, 31/10/2026)

- Riferimento: `~/Desktop/censimenti-app/censimento-build-android.md`. Decisioni: pacchetto `it.joinbalanced.app` definitivo,
  versione `1.0.0` con `versionCode` gestito da EAS (`cli.appVersionSource: remote`, `autoIncrement` in produzione: il
  `versionCode 1` del prebuild locale non conta), progetto Expo dell'organizzazione Balanced, keystore generato da EAS e custodito
  da Alessandro in Dashlane (`credentials.json` scaricato con `eas credentials`, mai nel repo: `.gitignore`), nessun profilo
  `development` su EAS (lo sviluppo resta `expo run:android` / `run:ios` in locale), expo-updates dalla 1.2.0 (30/12/2026).
- `apps/app/eas.json`: profili `preview` (APK firmato, `distribution: internal`, ambiente `preview`) e `production` (AAB,
  ambiente `production`, `autoIncrement`), Node fissato; `submit.production` sulla traccia `internal` in bozza, senza chiave del
  service account. I comandi `eas` si lanciano da `apps/app`.
- `apps/app/app.config.js` estende `app.json` e legge `google-services.json` dalla variabile di tipo file `GOOGLE_SERVICES_JSON`
  di EAS (in locale il file accanto ad `app.json`, ignorato da git). Le tre `EXPO_PUBLIC_*` del `.env` stanno anche negli
  ambienti `preview` e `production` di EAS (`eas env:list --environment production`): EAS carica il repo rispettando il
  `.gitignore`, quindi senza di esse l'app di release si chiude all'avvio.
- `app.json`: `android.allowBackup: false` (niente Auto Backup delle bozze), `android.blockedPermissions` con
  `SYSTEM_ALERT_WINDOW` (permesso del template Expo, in Play comparirebbe come «Visualizza sopra altre app»).
- **Copie delle build** (dall'1/11/2026): i file prodotti da EAS si salvano in `~/Desktop/versioni-app/android/` (`.aab` e
  `.apk`) e `~/Desktop/versioni-app/ios/` (iPhone), fuori dal repo e da `censimenti-app`, con versione e numero di build nel nome
  (es. `balanced-1.0.0-2.aab`: versione `1.0.0`, `versionCode` 2). Screenshot e report delle verifiche restano in
  `~/Desktop/censimenti-app/build-android/` (`lotto1/`).
- **Icona e schermata di avvio da Figma** (sezione «Icona e schermata di avvio» `848:26` in Foundations): `assets/icon.png`
  (frame `848:27`, 1024 RGB senza alfa), `assets/android-icon-foreground.png` (logo `849:35` del frame `848:31` su tela 1024
  trasparente, nell'area sicura del 66 %), `assets/android-icon-monochrome.png` (logo bianco `850:31`), sfondo dell'icona
  adattiva = colore `colore/cream` `#FAF8F5` (nessuna immagine), `assets/avvio-logo.png` (frame `848:40` a 2×, 1200 × 420,
  trasparente) con `imageWidth` 161 così il logo largo 560/600 dell'immagine misura 150 dp come nell'anteprima `848:55` e
  resta dentro il cerchio di 192 dp della splash di Android 12+. Le due «Anteprime» su fondo verde non si esportano. Le
  esportazioni PNG del connettore Figma hanno il fondo bianco opaco: si esporta l'SVG del nodo, si toglie il fondo della
  sezione e si rasterizza con Chrome headless (`--default-background-color=00000000`); anteprime cerchio/goccia/quadrato con
  `~/Desktop/censimenti-app/strumenti/anteprime-adattiva.mjs`. I colori in `app.json` (`#FAF8F5`, `#347F75`) sono le variabili
  Figma `colore/cream` e `azione/primaria`: `app.json` non legge i token.
- Dopo ogni modifica ad `app.json`/`app.config.js`: `npx expo prebuild -p android --clean --no-install` e controllo del manifest
  (`SYSTEM_ALERT_WINDOW` con `tools:node="remove"`, `allowBackup="false"`).

## Configurazione iOS per TestFlight (20/11/2026)

- Riferimento: censimento iOS del 20/11/2026. Account Apple Developer dell'organizzazione S4 S.r.l., team `D25F7F547G`
  (`ios.appleTeamId` in `app.json`, `submit.production.ios` in `eas.json` con `ascAppId` `6837398746`). Il profilo
  `production` di EAS vale anche per iOS (store, `autoIncrement` del `buildNumber` con versione remota, contatore separato
  da quello Android). **Il profilo `preview` non si usa per iOS** (`distribution: internal` = ad hoc, con i telefoni
  registrati): le prove su iPhone passano da TestFlight.
- `ios.config.usesNonExemptEncryption: false` (`ITSAppUsesNonExemptEncryption` nell'Info.plist: solo HTTPS di sistema).
  Plugin `expo-secure-store` con `faceIDPermission: false`: niente `NSFaceIDUsageDescription`, l'app non usa la biometria.
- **Manifesto della privacy** in `ios.privacyManifests` (`app.json`): API con motivo dell'app e delle librerie (UserDefaults
  `CA92.1`, FileTimestamp `C617.1`/`0A2A.1`/`3B52.1`, SystemBootTime `35F9.1`, DiskSpace `E174.1`/`85F4.1`), nessun
  tracciamento, dati raccolti come dichiarati a Google: email, ID utente, salute, attività fisica, audio, altri contenuti
  (collegati, funzionalità dell'app); interazioni e altri dati diagnostici (non collegati, analisi); arresti anomali
  (non collegati, analisi e, dalla 1.2.0, funzionalità dell'app: expo-updates manda a Expo l'errore dell'ultimo avvio
  fallito); ID
  dispositivo (collegato, funzionalità e analisi). Dalla 1.1.0 (13/12/2026, prenotazione in app) anche nome, numero di
  telefono, altri dati (fascia d'età e genere) e informazioni sensibili (gravidanza e allattamento), collegati, funzionalità
  dell'app; nome, email e (dalla 1.2.0, come già dichiarato in App Store Connect dal 14/12/2026) numero di telefono anche
  per il marketing dello sviluppatore (email del giorno 3, Klaviyo). Una libreria nuova o un
  dato nuovo richiede di aggiornarlo, insieme alla scheda "Privacy dell'app" di App Store Connect e alla sezione
  "Sicurezza dei dati" di Google Play.
- **Versione 1.2.0** (30/12/2026, `expo.version` in `app.json`, unica per iOS e Android; la 1.1.0 è del 13/12/2026); i numeri
  di build restano di EAS. Dalla 1.2.0 c'è expo-updates (`runtimeVersion` = versione dell'app, canali `preview` e
  `production`): vedi «Aggiornamenti senza store».
- `aps-environment` resta `development` nella configurazione (plugin `expo-notifications` senza `mode`, serve alle build
  locali): la firma di distribuzione lo porta a `production`; da controllare sulla prima build EAS.
- Verifica senza build: `npx expo config --type introspect --json` (Info.plist, entitlement, manifesto risolti).

## Correzioni dal primo test interno su telefono (1/11/2026, build 1.0.0 (2) da Google Play)

- Esiti e confronti prima/dopo in `~/Desktop/censimenti-app/correzioni-test-interno-1/` (`report.md`, `prima/`, `dopo/`);
  strumenti nuovi: `strumenti/apri-rotta-dispositivi.sh "<rotta>" <cartella> <nome> [android|ios|entrambi]` (riavvia Metro con
  la rotta e fotografa emulatore e/o simulatore; con `-` al posto della rotta riusa Metro) e `strumenti/griglia-png.mjs` (provino di
  più screenshot in una riga). La build di sviluppo su Android 17 chiede «dispositivi nelle vicinanze»: `adb shell pm grant
  it.joinbalanced.app android.permission.ACCESS_LOCAL_NETWORK` prima degli screenshot.
- **Carosello del primo accesso**: le pagine si scorrono con il dito, avanti e indietro, dal centro dello schermo (lo ScrollView
  orizzontale era bloccato con `scrollEnabled={false}`: nessun conflitto con il gesto di sistema, che resta sul bordo sinistro);
  il tasto o gesto "indietro" di Android porta alla pagina precedente e dalla prima lascia fare al sistema (`BackHandler` nella
  schermata); le tacchette sono toccabili (area 44, `IndicatoreAvanzamento onSeleziona`) e portano alla pagina con la stessa
  animazione. Regola pura `vaiAPagina` in `src/core/primoAccesso/carosello.ts`: indietro sempre, avanti mai oltre la pagina 4 del
  consenso finché non la si è vista (come "Salta"), dalla 4 alla 5 come "Non ora" (nessuna scrittura); con "Accetto" o "Attiva le
  notifiche" in corso non si scorre. Ogni pagina scorre in verticale quando è più alta dello schermo (testo di sistema ingrandito):
  prima le anteprime finivano sopra il titolo.
- **Pulsante, etichetta su una riga** (`src/ui/Pulsante.tsx`): `numberOfLines={1}` + `adjustsFontSizeToFit` con
  `minimumFontScale` 0,75 (`RIDUZIONE_MINIMA_ETICHETTA`) e `flexShrink` sul testo, per tutti i livelli: come in Figma la pillola resta
  alta 56 e il testo non va mai a capo né esce; se il testo di sistema ingrandito non ci sta, il corpo si riduce fino al 75 %,
  oltre compaiono i puntini. Sul telefono di Alessandro "Attiva le notifiche" andava a capo e usciva dal pulsante; sull'emulatore
  Pixel 9a (scale 1,3 e 2,0, densità 420–600) la pillola cresceva correttamente: il difetto dipende dalla geometria del telefono,
  la regola a una riga lo esclude in ogni caso. Verificato a scala 1,0, 1,3 e 2,0 e con la visualizzazione ingrandita. Subito dopo
  è arrivato il limite unico 1,3 all'ingrandimento (sezione «Token del design system»): esiti in `correzioni-test-interno-1/dopo-limite-1.3/`.
- **Tema sempre chiaro** (decisione di Alessandro): su iOS `UIUserInterfaceStyle` Light (già da `userInterfaceStyle`); su Android
  il plugin locale `apps/app/plugins/with-tema-chiaro.js` (in `app.json`): `MainApplication.onCreate` chiama
  `AppCompatDelegate.setDefaultNightMode(MODE_NIGHT_NO)` prima di ogni attività (expo-system-ui lo fa solo nell'`onCreate`
  dell'attività, quando la configurazione delle risorse è già "notte": gli avvisi di sistema di React Native restavano scuri e la
  barra a tre tasti aveva i tasti bianchi, perché `enableEdgeToEdge` legge `uiMode` dell'attività), `AppTheme` eredita da
  `Theme.AppCompat.Light.NoActionBar` invece di DayNight e dichiara `android:forceDarkAllowed=false` (niente scurimento automatico
  delle app chiare); `Appearance.setColorScheme('light')` e `StatusBar style="dark"` restano in `app/_layout.tsx`, la tastiera ha
  `keyboardAppearance="light"` (vale su iOS; su Android la tastiera è di Gboard e segue il tema del telefono: non si può forzare).
  Dopo la modifica: `npx expo prebuild -p android --clean --no-install` e controllo di `styles.xml` e `MainApplication.kt`.

## Monitoraggio degli errori (step 4, lotto 1, 2/11/2026)

- Riferimenti: `~/Desktop/censimenti-app/censimento-monitoraggio.md` (§B), decisioni di Alessandro del 2/11/2026: Sentry in UE
  (organizzazione `balanced-v3`, progetto `balanced-app`), senza consenso (interesse legittimo), **nessun dato personale o
  sanitario**, avvisi via email, piano gratuito. Mai attivare Session Replay, cattura degli input, screenshot, Sentry Logs,
  tracing o profiling senza una decisione esplicita.
- Codice: `@sentry/react-native` 8.28.0 (la versione indicata da Expo SDK 58), unico import in `src/servizi/monitoraggio.ts`
  (`avviaMonitoraggio`, `segnalaErrore`, `impostaStatoCliente`, `avvolgiRadice`, `avvolgiErrorBoundary`); filtri puri e
  testati in `src/core/monitoraggio/filtro.ts` (`pulisciEvento` per `beforeSend`: via richiesta, utente, nome del telefono,
  messaggi resi sicuri; `pulisciBreadcrumb` per `beforeBreadcrumb`: niente console, chiamate di rete senza query string,
  navigazione con le sole rotte senza parametri; `messaggioSicuro`: identificativi, email, indirizzi, date e token sostituiti,
  testi lunghi tra virgolette tolti, 160 caratteri). Un errore nuovo dell'app porta un **codice**, mai un contenuto, nel
  messaggio. `app/_layout.tsx`: `avviaMonitoraggio()` prima di tutto, `ErrorBoundary` esportato (schermata "Qualcosa è andato
  storto" con "Riprova" = `SchermataErrore`) e
  `export default avvolgiRadice(RootLayout)`; `app/index.tsx`: `.catch` sulla lettura di avvio → stessa schermata.
  **Schermata "Qualcosa è andato storto" = Trasversali · 3.1 · Errore imprevisto (Figma 861:8817, 2/11/2026)**: struttura
  della Trasversali 3 con icona Avviso (istanza 24 resa a 36, `ErroreCaricamento icona="Avviso"`), testo
  "Qualcosa è andato storto. Riprova: se succede ancora, scrivi a supporto@joinbalanced.it.", "Riprova", solo il logo in alto.
  Pagina di sviluppo: `/sviluppo/stati?stato=errore-imprevisto`.
- Attivo solo nelle build di rilascio: ambiente `production`, oppure `preview` con `EXPO_PUBLIC_SENTRY_AMBIENTE=preview`
  (variabile del solo ambiente EAS `preview`, mai in `production`: gli errori delle build di prova non si mescolano con
  quelli veri); in `__DEV__` spento salvo `EXPO_PUBLIC_SENTRY_IN_SVILUPPO=1` nel `.env` (ambiente `sviluppo`). Variabili: `EXPO_PUBLIC_SENTRY_DSN` (pubblica, nel `.env` e negli ambienti EAS `preview` e
  `production`); `SENTRY_AUTH_TOKEN` (token di organizzazione Sentry, **segreta**, solo negli ambienti EAS, mai nel repo né nel
  `.env`): con essa la build EAS carica le mappe del codice (plugin `@sentry/react-native/expo` in `app.json`, Metro con
  `getSentryExpoConfig` in `metro.config.js` per i Debug ID). Release e `dist` vengono dal nativo
  (`it.joinbalanced.app@1.0.0+<versionCode>`): nessuna variabile da impostare.
- Etichette ammesse: `stato_cliente` (codice A-L), `origine`, codici d'errore; nessun `setUser` (identificativo pseudonimo
  rimandato: decisione aperta nel censimento §C3). Pagina di sviluppo `/sviluppo/monitoraggio` (solo `__DEV__`): errore gestito,
  messaggio, promise rifiutata, errore fuori dal render, errore di rendering (ErrorBoundary). Nelle build di rilascio la
  pagina esiste solo con `EXPO_PUBLIC_PAGINA_MONITORAGGIO=1`, variabile del solo ambiente EAS `preview` (mai in
  `production`; verificato il 2/11/2026): si apre con `adb shell am start -a android.intent.action.VIEW -d
  "balanced://sviluppo/monitoraggio"` e serve a verificare le mappe del codice di una build di rilascio su Sentry.

## Analisi dell'uso (step 4, lotto 2, 3/11/2026): PostHog in modalità anonima

- Riferimenti: censimento `~/Desktop/censimenti-app/censimento-monitoraggio.md` (§C, §D), piano di traccia
  `docs/piano-di-traccia.md` (ogni evento con proprietà e domanda di prodotto: **si aggiorna prima di aggiungere un evento**).
  Decisioni di Alessandro del 2/11/2026: PostHog UE (`https://eu.i.posthog.com`, progetto "Balanced app", piano gratuito),
  **modalità anonima**: codice casuale per installazione generato dall'SDK (file nella cartella documenti), **nessun
  `identify`, nessun `reset`, nessun profilo della persona** (`personProfiles: 'never'`), nessun dato personale o sanitario,
  nessun testo dell'utente, nessun identificativo di diari, piani, revisioni, clienti, nutrizioniste o telefoni, IP non
  conservato (impostazione del progetto). Niente cattura automatica dei tocchi o delle schermate (si usa la classe `PostHog`,
  mai il `PostHogProvider`), niente Session Replay, sondaggi, feature flag, configurazione remota, cattura degli errori (li fa
  Sentry), eventi del ciclo di vita dell'SDK (l'unico è il nostro `app_aperta`: all'avvio e al ritorno in primo piano dopo
  almeno 5 s di sfondo, perché i dialoghi di permesso del sistema mettono l'app in secondo piano per un istante). Nessun consenso nell'app (statistiche
  anonime di prima parte, da confermare con il consulente). I numeri ufficiali restano quelli del database.
- Codice: `posthog-react-native` 4.85.2 con `expo-application` 58.1.2 ed `expo-localization` 58.0.5 (moduli nativi: nuova
  build; plugin `expo-localization` in `app.json`), unico import in `src/servizi/analisi.ts` (`avviaAnalisi` dal layout
  radice subito dopo Sentry, `misura(evento, proprietà)` unico punto di invio, `registraChiamata(funzione, inizio, esito)`
  per `errore_chiamata` e `attesa_lunga`, `codiceAnonimo` per la pagina di sviluppo). **Catalogo chiuso** in
  `src/core/analisi/eventi.ts` (`CATALOGO`: evento → proprietà → elenco di valori, booleano o intero 0–4; tipi derivati,
  `validaProprieta` a runtime, `filtraEventoInUscita` come `before_send` che scarta gli eventi fuori catalogo e toglie
  `$device_name` e le proprietà di persona; fasce `fasciaTempo`, `fasciaAttesaLunga` da 10 s, `fasciaAudio`; `codiceErrore`
  e `tipoNotifica` riconducono agli elenchi; `blocchiCompilati`). Test `eventi.test.ts`: nomi stabili, nessun testo libero,
  nessun identificativo, disattivazione in sviluppo. Nomi degli eventi in italiano con i trattini bassi.
- Eventi dello step 4 (21): `app_aperta`, `carosello_completato`, `consenso_ai`, `notifiche_permesso`, `diario_bozza_salvata`,
  `diario_condiviso`, `diario_vocale_avviato|completato|fallito`, `piano_aperto`, `sostituzione_chiesta`, `ricette_idee`,
  `ricetta_aperta`, `ricetta_salvata`, `revisione_aperta`, `revisione_letta`, `notifica_aperta`, `errore_chiamata`,
  `attesa_lunga`, `prova_analisi` (solo pagina di sviluppo). `registraConsensoAI` e `useConsensoAI` hanno il parametro `dove`,
  `condividiOggi` il parametro `modo` (scritto/vocale).
- Attiva solo nelle build di rilascio con `EXPO_PUBLIC_POSTHOG_KEY` (chiave pubblica del progetto, negli ambienti EAS
  `preview` e `production` e nel `.env`, mai nel repo); in `__DEV__` spenta salvo `EXPO_PUBLIC_POSTHOG_IN_SVILUPPO=1` nel
  `.env` (prove sull'emulatore). Pagina `/sviluppo/monitoraggio`: stato dell'analisi, codice anonimo, evento di prova.
  Mai attivare autocapture, Session Replay, sondaggi, `identify` o proprietà di persona senza una decisione esplicita.
- **Nuova journey (12/12/2026)**: 27 eventi. Nuovi: `prenota_passo` (arrivo sulle schermate della prenotazione), `prenota_esito`,
  `consulenza_confermata` (`tipo` prima / riprenotazione, solo su `confirmed`), `orario_non_disponibile`, `riprenota_avviata`,
  `stato_mostrato`; `errore_chiamata` e `attesa_lunga` anche per lead, anteprima, orari, registrazione, conferma, riprenotazione.
  **Regola di privacy dei passi** (`src/core/prenota/traccia.ts`): mai un passo per q6_1–q6_5 (rami GLP-1 e DCA) né per q7a/q7b;
  `q6` una volta sola per percorso, così né il nome del passo né il numero di eventi rivelano una risposta. Gli esiti del
  flusso passano dalla dipendenza `esito` di `creaFlussoPrenota`; l'evento della conferma è deciso da `eventoDopoConferma`
  (`src/core/prenotazione/pannello.ts`); `useStatoMostrato` nelle rotte `app/stato/*`.
- **Proprietà `ambiente` su ogni evento** (`sviluppo`, `preview`, `produzione`): `app.config.js` copia `EAS_BUILD_PROFILE` in
  `extra.profiloBuild`; `ambienteAnalisi` (`eventi.ts`): `__DEV__` → sviluppo, profilo `production` → produzione, tutto il
  resto → preview. La aggiunge `misura`; senza, il filtro in uscita scarta l'evento. Nelle analisi si filtra
  `ambiente = produzione`. Da controllare sulla prima build EAS di produzione che `extra.profiloBuild` sia `production`.
- Verifica della nuova journey: eventi in uscita registrati dal debugger (sostituendo `fetch` e facendo inviare la coda con
  `inviaOra`), file e confronto in `~/Desktop/censimenti-app/journey-fase3-eventi/`.
- Verifica del 3/11/2026 sull'emulatore con +test4 (traffico verso PostHog intercettato dal debugger di Metro sostituendo
  `fetch`): ogni evento parte su `/batch/` con le sole proprietà del catalogo più quelle tecniche dell'SDK, senza
  `$device_name`, `$set` o identificativi; all'avvio l'SDK fa una sola GET della configurazione pubblica del progetto
  (`/array/<chiave>/config`, senza dati: `disableRemoteConfig` non è implementata in 4.85.2) che non può accendere nulla.
  Esiti in `~/Desktop/censimenti-app/android-verifica/` (`c-*`, `d-*`, `r-*`, `p-*`, `v-*`, `n-*`).

## Note su Xcode 27 / Device Hub

- Xcode 27 sostituisce Simulator.app con **Device Hub**
  (`/Applications/Xcode.app/Contents/Applications/DeviceHub.app`). Si apre
  con `open -a DeviceHub`. Expo CLI (SDK 58) lo rileva, avvia i simulatori
  tramite esso e porta in primo piano il dispositivo giusto con il deep link
  `devices://`.
- **Permesso System Events richiesto.** Per attivare Device Hub Expo CLI
  usa AppleScript via System Events: l'app terminale da cui si lancia
  `expo run:ios` deve avere il permesso di automazione su System Events
  (macOS lo chiede al primo avvio; si rivede in Impostazioni di Sistema →
  Privacy e sicurezza → Automazione). Senza, il comando si blocca alla fase
  di apertura dell'app sul simulatore. Concesso al Terminale il 18/10/2026.
- Elenco e avvio manuale dei simulatori: `xcrun simctl list devices
  available`, `xcrun simctl boot "iPhone 17"`.
- Screenshot del simulatore: `xcrun simctl io booted screenshot <file.png>`.
- **Tastiera software dell'iPhone:** in Device Hub si attiva dal menu Dispositivo ›
  Tastiera (disattivando "Simulate Hardware Keyboard"; "Toggle Software Keyboard"
  è ⌥⌘K, "Keyboard Capture" ⌘K). Non esiste più `defaults write
  com.apple.iphonesimulator ConnectHardwareKeyboard` e Device Hub non si pilota
  con AppleScript. Il controllo accanto a "Capturing keyboard" blocca lo schermo
  (schermo nero sfocato): si ripristina con `xcrun simctl shutdown` e `boot`.
- Per riportare l'app al Login senza signOut globale: `xcrun simctl keychain
  booted reset` (toglie sessione e cache locale dal simulatore).
- Expo CLI punta sempre all'ultimo simulatore aperto: con più simulatori
  accesi usare `--device`.
- Requisiti SDK 58: Xcode 26.4+, Node 22.13+/24.3+/26+, iOS 16.4+ a runtime.

## Nuova customer journey · Fase 3, lotto A (12/12/2026): questionario della prima prenotazione in app

- Riferimenti: censimento `~/Desktop/censimenti-app/censimento-fase3-prenotazione-in-app.md` (sezione A: funnel; §R: riuso), funnel
  `~/Desktop/onboarding-v2` (sola lettura), Figma sezione "12 · Nuova journey · Ingresso e prenotazione" `1040:8735` (Prenota · 1
  `1040:8737`, 2 `1040:8767`, 3 `1040:8832`, 4 `1040:8888`, 5 `1040:8948`, 6 `1040:8994`, 7 `1041:8908`, 8 `1041:8945`, 9 `1041:9017`,
  10 `1041:9053`, 11 `1041:9162`, 15 `1042:9304`, 16 `1102:10000`). Stesso questionario e stesse funzioni del funnel standard
  (`upsert-lead-v3`, `generate-plan-preview-v3`, RPC degli orari); endocrinologo escluso, rami GLP-1 e DCA inclusi. Account e conferma
  (Prenota 12–14) sono il lotto B (sezione successiva).
- **Logica pura in `src/core/prenota/`**, portata dal funnel: `vocabolari.ts`, `tipi.ts`, `domande.ts` (17 domande, condizioni come
  nomi: `nonUomo`, `glp1`, `dca`), `sequenza.ts`, `selezione.ts` (regole delle risposte, nel funnel dentro `QuestionTemplate`),
  `competenze.ts` (badge "Perché è adatta a te" e riserve del profilo, nel funnel dentro `NutritionistPage.tsx`), `client.ts`
  (`ClientPrenota`, sola chiave pubblica, `UTM_APP` = `utm_source: "app"`), `ripresa.ts`, `testi.ts`, `flusso.ts` (l'orchestrazione
  di `Questionnaire.tsx` con client, archivio, attese e orologio iniettati), `clientFinto.ts`. **`divergenza.test.ts` importa i
  moduli di `onboarding-v2/src/core` e legge le pagine web**: vocabolari, domande, sequenza in ogni ramo, mappe dei badge, tempi,
  codici e testi devono coincidere (si salta se il repo non è sul disco). Dove i testi divergono vale Figma ("Inizia · 4 minuti",
  nota del numero d'albo, "Biologa Nutrizionista", frase degli obiettivi senza punto).
- **Comportamenti (come il funnel)**: lead creato su "Inizia", un `update` a ogni "Avanti"; temporanei (`network_error`,
  `internal_error`) → ripetizioni a 300 e 900 ms, poi si procede senza aggiornare la copia; ciclo di vita (`lead_not_found`,
  `lead_not_open`, `lead_expired`) → "Percorso scaduto" a metà percorso, ritorno silenzioso all'introduzione alla ripresa;
  intermezzo dopo il gruppo q6 (mai alla ripresa); anteprima: una chiamata, minimo 2,5 s, tempo massimo 30 s, frasi a rotazione
  ogni 2,5 s, riga fissa che dopo 12 s diventa "Ci siamo quasi..", ogni altro errore → frasi di riserva; assegnazione solo dal
  pulsante dell'anteprima (minimo 1,5 s, una ripetizione), 503 → "Nessuna disponibilità"; orari letti all'apertura di "Data e ora",
  `set_desired_slot` su "Continua". Niente "Indietro" in anteprima, nessuna disponibilità e percorso scaduto; in "Nessuna
  disponibilità" c'è "Torna all'accesso" (Figma 1105:10018, solo nell'app): riporta al login **senza cancellare** il percorso salvato.
- **Client vero nelle build di rilascio (13/12/2026)**: `PRENOTA_CLIENT_VERO = true` in `src/servizi/prenota.ts`: la rotta
  `/prenota` e il link del login ci sono sempre (`PRENOTA_DISPONIBILE`). Le funzioni vere si chiamano solo con
  `PRENOTA_SUL_SERVER` (build di rilascio, oppure sviluppo con `EXPO_PUBLIC_PRENOTA_VERO_IN_SVILUPPO=1` per un passo
  approvato): **in sviluppo resta il client finto**, con il seguito finto. **Mai chiamare le funzioni vere da test o simulatore.**
- **Ripresa**: sul telefono solo token e copia delle risposte con i due segni (`assegnata`, `orarioScelto`), nel **portachiavi**
  sotto l'unica chiave `balanced.prenota` (`balanced.prenota.finto` con il client finto), con data di salvataggio: scartata dopo 30
  giorni; cancellata su "Ricomincia", sui codici di ciclo di vita alla ripresa, a un accesso riuscito dal login (`svuotaPrenota`) e,
  nel lotto B, alla creazione dell'account. Sono risposte sulla salute: **mai nei parametri di rotta, in Sentry o in PostHog** (per
  questo `/prenota` è una sola rotta e le fasi sono stato del flusso; `registra` passa solo punto e codice). Tre livelli: orario
  scelto → account senza chiamate; assegnata → assegnazione idempotente → nutrizionista; altrimenti anteprima.
- **Interfaccia**: `SchermataPrenota` (una schermata per fase, sola presentazione), componenti in `src/ui/prenota/` (`ServeAiuto`
  1052:456, `AvanzamentoQuestionario` 1038:453, `BarraTempo`, `IndicatorePassi` 1046:482, `Risposta` 1040:9187, `Recensione`
  1046:483 a testo fisso), `SelettoreOrari` e `NotaAnticipo` in `src/ui/prenotazione/` condivisi con il Pannello scelta orario,
  icone `20/Punto elenco` (SVG), `20/Obiettivi`, `20/Orologio`, stile `bodyDetailsCorsivo` (DM Sans Italic). Colori dei marchi
  (WhatsApp, Trustpilot) in `src/ui/theme/marchi.ts` (`coloriMarchi`): non sono token. **"Serve aiuto?" e "Scrivici su WhatsApp"
  aprono WhatsApp fuori dall'app** con il link del funnel: eccezione voluta alla regola dei contatti copiati. Il gesto dal bordo è
  spento sulla rotta: "Indietro" e il tasto di Android li governa il flusso (`flusso.indietro()`).
- **Transizioni come nel funnel** (`TRANSIZIONI_PRENOTA` in `testi.ts`, tempi verificati dal test di divergenza): tra domande e
  intermezzo **nessuna animazione** (il corpo cambia e riparte dall'alto, la barra scorre al nuovo valore); le card
  dell'anteprima entrano con una piccola salita (`ob2-rise`: opacità e 12 px in 300 ms ease-out, la seconda sezione e la card
  degli obiettivi 150 ms dopo); tra i tre passi finali contenuto e azioni scorrono di lato in 250 ms ease-out (`StepPush.tsx`:
  avanti entra da destra, indietro da sinistra) con "Serve aiuto?" e tacche fermi: la pagina che esce è la stessa istanza
  (`Strato` con chiave per fase) e mostra lo stato di prima, tenuto in `SchermataPrenota` per la durata dello scorrimento; le
  pagine finali alla prima comparsa e le due pagine d'errore entrano in dissolvenza (200 ms, `dissolve.css`). Con "Riduci
  movimento" nessuna. La frase delle attese riserva sempre due righe di H1 (testo in basso): la barra del tempo non si sposta.
- **Colori delle icone** (regola del 12/12/2026): introduzione e anteprima verdi (`azione/primaria`: `20/Punto elenco`,
  `20/Obiettivi`, foglio e calendario dell'introduzione, quest'ultimo con il colore passato a `Icona`); dalla nutrizionista in
  avanti nere (`icona/primaria`: `20/Orologio` e le altre); WhatsApp nel suo verde di marchio. Sotto le tre tacche 8 di spazio.
- **Risposta disattivata** (Figma 1110:10128): nelle multiple, al massimo raggiunto, le risposte non scelte si spengono e non
  sono toccabili, come nel funnel; opacità `OPACITA_RISPOSTA_DISATTIVATA` = 0,5 (SelectableCard e `opacity.disabled` del
  funnel, nel test di divergenza; in Figma la variante è disegnata a 0,4: da allineare lì).
- **Tracciamento**: nessun evento in questo lotto; prima va aggiornato `docs/piano-di-traccia.md`.
- Sviluppo: `/sviluppo/prenota` (percorsi di prova con il client finto e la copia in memoria: base, GLP-1, DCA, anteprima di
  riserva e lenta, nessuna disponibilità, percorso scaduto, riprese, orari); `/prenota?avvio=1` tocca "Inizia" da sé (solo
  `__DEV__`); pagina degli stati `prenota-1-accesso|prenota-2-introduzione|prenota-3-singola|prenota-4-multipla|prenota-4-uomo|prenota-4-lunga|prenota-5-intermezzo|prenota-6-ultima|prenota-7-attesa|prenota-7-quasi|prenota-8-anteprima|prenota-8-riserva|prenota-9-ricerca|prenota-10-nutrizionista|prenota-11-data-ora|prenota-11-nessun-orario|prenota-15-nessuna-disponibilita|prenota-16-scaduto|…`
  (elenco in `src/ui/sviluppo/PrenotaSviluppo.tsx`). Con Metro già acceso si passa da una schermata all'altra dal debugger
  (`router.replace` con `strumenti/valuta.mjs`), senza riavviarlo. Confronti in `~/Desktop/censimenti-app/journey-fase3-lottoA/`
  (`verifica-tocchi/`: percorsi fatti con i tocchi sintetici su un iPhone 16, 393 pt come Figma; il simulatore si crea con
  `xcrun simctl create` e ci si installa l'app già compilata con `simctl install`, senza build). `registra` in sviluppo scrive con
  `console.log`: un `console.warn` apre il riquadro di LogBox sopra le azioni in fondo e i tocchi finiscono lì.

// Testi e tempi delle schermate del questionario in app. Testi dal funnel (~/Desktop/onboarding-v2/src/ui/pages:
// Intro, Intermezzo, PreviewLoading, PreviewPage, AssignLoading, NutritionistPage, SlotPage, NoAvailability,
// ExpiredPage, QuestionTemplate) e, dove divergono, da Figma (sezione "12 · Nuova journey · Ingresso e prenotazione",
// 1040:8735): lì vale Figma. I titoli con la parola in corsivo serif sono divisi in `prima`, `accento`, `dopo`.

export type TitoloAccentato = { prima: string; accento: string; dopo?: string };

/** Stesso link del funnel (src/config.ts): "Serve aiuto?" e "Scrivici su WhatsApp" aprono WhatsApp fuori dall'app. */
export const URL_WHATSAPP = 'https://wa.me/393286415345?text=Ciao!%20Potresti%20aiutarmi%3F';
export const TESTO_AIUTO = 'Serve aiuto?';

export const TESTI_INTRO = {
  titolo: { prima: 'Trova la nutrizionista ', accento: 'giusta per te' } as TitoloAccentato,
  sottotitolo: 'Rispondi a qualche domanda per:',
  card: [
    { titolo: 'Scoprire il tuo percorso', testo: 'Come ti seguiremo e come potrà essere la struttura del tuo piano alimentare.', immagine: 'percorso' },
    { titolo: 'Conoscere la nutrizionista', testo: 'Ti abbiniamo alla nutrizionista più adatta, vedi chi è e le sue competenze.', immagine: 'foto' },
    { titolo: 'Prenotare la consulenza', testo: 'Scegli quando e prenoti la videochiamata con lei, 40 minuti senza impegno.', immagine: 'calendario' },
  ],
  /** Figma 1040:8767 ("·"); nel funnel "Inizia — 4 minuti". */
  inizia: 'Inizia · 4 minuti',
  accedi: 'Hai già un account? Accedi',
  errore: 'Si è verificato un errore. Riprova tra qualche istante.',
} as const;

export const TESTI_DOMANDA = { avanti: 'Avanti', indietro: 'Indietro', errore: 'Si è verificato un errore. Riprova.' } as const;

export const TESTI_INTERMEZZO = {
  titolo: { prima: 'Ora vediamo come seguirti, ', accento: 'giorno per giorno', dopo: '!' } as TitoloAccentato,
  testo: { prima: 'Ti faremo ', evidenza: 'qualche domanda su situazioni reali ed esperienze attuali e passate', dopo: ', per capire meglio come accompagnarti nella tua quotidianità.' },
  continua: 'Continua',
  indietro: 'Indietro',
} as const;

/** Recensione a testo fisso (componente Figma 1046:483; nel funnel è un'immagine): da aggiornare quando cambia su Trustpilot. */
export const RECENSIONE = {
  citazione: '“… mi consente di andare avanti verso i miei obiettivi, con costanza e in maniera sostenibile. Il supporto praticamente quotidiano vale molto …”',
  autore: '— Claudia P.',
  valutazione: 'Con una valutazione di 4,8 / 5 | 64 recensioni',
  fonte: 'Trustpilot',
  stelle: 5,
  etichetta: 'Recensione Trustpilot di Claudia P., valutazione 4,8 su 5',
} as const;

/** Attesa dell'anteprima (PreviewLoading.tsx): frasi a rotazione e riga fissa in basso. */
export const ATTESA_ANTEPRIMA = {
  /** Parola in corsivo come in Figma 1059:9850 per la prima frase; per le altre due la scelta è dell'app. */
  frasi: [
    { prima: 'Leggendo le tue ', accento: 'risposte', dopo: '..' },
    { prima: 'Pensando al tuo ', accento: 'piano alimentare', dopo: '..' },
    { prima: 'Definendo come seguirti ', accento: 'al meglio', dopo: '..' },
  ] as TitoloAccentato[],
  rotazioneMs: 2500,
  dissolvenzaMs: 300,
  rigaFissa: { prima: 'Stiamo elaborando la tua anteprima personalizzata, attendi circa ', evidenza: '10 secondi', dopo: '' },
  /** Dopo 12 s la riga fissa diventa "Ci siamo quasi.." (il funnel scrive due punti: testo del codice, non tre). */
  quasiDopoMs: 12_000,
  rigaQuasi: { prima: 'Ci siamo ', evidenza: 'quasi', dopo: '..' },
  /** Durata stimata mostrata dalla barra del tempo (la riga dice "circa 10 secondi"). */
  stimaMs: 10_000,
} as const;

export const ATTESA_ASSEGNAZIONE = {
  frase: { prima: 'Stiamo trovando la nutrizionista ', accento: 'perfetta per te', dopo: '..' } as TitoloAccentato,
  stimaMs: 2000,
} as const;

export const TESTI_ANTEPRIMA = {
  titoloSupporto: 'Come ti seguiremo nel tuo percorso',
  titoloPiano: 'Quali caratteristiche avrà il tuo piano alimentare',
  /** Senza punto finale come in Figma 1046:10077 (nel funnel la frase finisce con il punto). */
  obiettivi: 'Gli obiettivi del tuo percorso saranno approfonditi con la tua nutrizionista',
  azione: 'Scopri la nutrizionista e prenota',
} as const;

/** Frasi di riserva, fisse, quando la generazione fallisce o supera il tempo massimo (PreviewPage.tsx, FALLBACK_BULLETS). */
export const ANTEPRIMA_DI_RISERVA = {
  supporto: [
    'Una nutrizionista dedicata ti segue giorno per giorno, non solo alle visite.',
    'In chat puoi chiederle un consiglio nei momenti difficili, ed è anche lei a scriverti.',
    'Ogni settimana la tua nutrizionista rivede con te i progressi e ti dà spunti su cosa migliorare.',
  ],
  piano: [
    'Un piano costruito sui tuoi obiettivi, definito insieme alla tua nutrizionista.',
    'Ricette semplici, pensate per adattarsi alla tua quotidianità.',
    'Alternative e varietà per seguire il piano con piacere nel tempo.',
  ],
} as const;

export const TESTI_NUTRIZIONISTA = {
  titolo: { prima: 'La tua ', accento: 'nutrizionista' } as TitoloAccentato,
  /** Figma 1041:9066 (nel funnel "N. Ordine {numero}"). */
  notaAlbo: "Questo numero indica la registrazione all'albo dell'Ordine dei Biologi.",
  competenze: 'Competenze',
  percheAdatta: 'Perché è adatta a te',
  chiSono: 'Chi sono',
  certificazioni: 'Qualifiche e certificazioni',
  azione: 'Scegli data e ora',
  indietro: 'Indietro',
} as const;

export const TESTI_DATA_ORA = {
  titolo: { prima: 'Scegli ', accento: 'data e ora' } as TitoloAccentato,
  sottotitolo: { prima: 'Il primo colloquio è gratuito, ', corsivo: 'scegli tu poi se proseguire' },
  dettagli: 'Dettagli della consulenza',
  righe: [
    { icona: 'Videochiamata', testo: 'Consulenza in videochiamata' },
    { icona: 'Orologio', testo: 'Ha una durata di circa 40 minuti' },
    { icona: 'Link', testo: 'Trovi il link in App' },
  ],
  continua: 'Continua',
  indietro: 'Indietro',
  nonDisponibile: 'Questo orario non è più disponibile, scegline un altro.',
  errore: 'Si è verificato un errore. Riprova.',
  erroreOrari: 'Non riusciamo a caricare le disponibilità.',
} as const;

export const TESTI_NESSUNA_DISPONIBILITA = {
  titolo: { prima: 'Non ci sono disponibilità, ', accento: 'per ora' } as TitoloAccentato,
  testo: { prima: 'In questo momento non ci sono disponibilità per una prima consulenza. ', evidenza: 'Scrivici su WhatsApp', dopo: ' e troviamo insieme una soluzione.' },
  azione: 'Scrivici su WhatsApp',
  /** Figma 1105:10018 (12/12/2026): riporta al login senza cancellare il percorso salvato; nel funnel non c'è. */
  accesso: "Torna all'accesso",
} as const;

export const TESTI_SCADUTO = {
  titolo: { prima: 'Il tuo percorso è ', accento: 'scaduto' } as TitoloAccentato,
  testo: { prima: "È passato un po' di tempo dall'ultima visita e il tuo percorso è scaduto. ", evidenza: 'Ricomincia il questionario:', dopo: ' bastano pochi minuti.' },
  azione: 'Ricomincia',
} as const;

/** Nomi dei tre passi finali per lo screen reader (Indicatore dei passi, Figma 1046:482). */
export const PASSI_FINALI = ['La tua nutrizionista', 'Data e ora', 'Account'] as const;

/**
 * Transizioni del funnel:
 * - dissolvenza d'ingresso delle pagine finali e delle pagine d'errore (dissolve.css: solo opacità, 0,2 s ease-out); tra le
 *   domande e l'intermezzo nessuna, come nel funnel;
 * - scorrimento laterale tra i tre passi finali (StepPush.tsx e step-push.css: 250 ms ease-out, avanti il nuovo entra da
 *   destra e il vecchio esce a sinistra, indietro al contrario; la pagina che esce resta montata per altri 50 ms);
 * - salita delle card dell'anteprima (preview-page.css, ob2-rise: opacità e 12 px dal basso in 300 ms ease-out; la seconda
 *   sezione e la card degli obiettivi partono 150 ms dopo).
 */
export const TRANSIZIONI_PRENOTA = { dissolvenzaMs: 200, scorrimentoMs: 250, margineScorrimentoMs: 50, salitaMs: 300, salitaPx: 12, ritardoSalitaMs: 150 } as const;

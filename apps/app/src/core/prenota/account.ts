// Creazione dell'account alla fine della prenotazione in app (nuova journey, Fase 3, lotto B): validazioni e testi del
// modulo (dal funnel: ~/Desktop/onboarding-v2/src/ui/pages/AccountPage.tsx), corpo e codici di client-signup-v3
// (funzione unica per sito e app: ~/Desktop/onboarding-v2/supabase/functions/client-signup-v3), testi di "Controlla
// la tua email" (CheckEmailPage.tsx, ResendEmailCard.tsx). Regole:
// - le validazioni scattano al tocco sul pulsante; con errori nessuna chiamata parte;
// - un solo tentativo per tocco, MAI ripetizioni automatiche: la creazione dell'account non è idempotente;
// - i testi mostrati sono dell'app, scelti in base al codice: mai il messaggio della funzione;
// - email e password restano solo in memoria per il rientro automatico (flusso.ts): mai su disco, nel portachiavi,
//   nei log, in Sentry o in PostHog.
import type { EsitoApi } from './tipi.ts';

export type CampiAccount = { nome: string; email: string; telefono: string; password: string };
export type CampoAccount = keyof CampiAccount;
export const CAMPI_VUOTI: CampiAccount = { nome: '', email: '', telefono: '', password: '' };

/** Minimo della creazione (funnel e client-signup-v3); il login resta a 6 per gli account esistenti. */
export const PASSWORD_MINIMA_ACCOUNT = 8;
/** Attesa tra due reinvii dell'email: parte all'apertura di "Controlla la tua email" e dopo ogni invio riuscito o limitato. */
export const ATTESA_REINVIO_ACCOUNT_SECONDI = 60;
export const FUNZIONE_ACCOUNT = 'client-signup-v3';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const TESTI_ACCOUNT = {
  titolo: { prima: 'Crea il tuo ', accento: 'account' },
  campi: {
    nome: { etichetta: 'Nome e cognome', segnaposto: 'Maria Rossi', errore: 'Inserisci nome e cognome.' },
    email: { etichetta: 'Email', segnaposto: 'maria.rossi@email.it', errore: 'Inserisci un indirizzo email valido.' },
    telefono: { etichetta: 'Numero di telefono', segnaposto: '333 1234567', errore: 'Inserisci un numero di telefono valido.', nota: 'Servirà alla tua nutrizionista per contattarti su WhatsApp' },
    password: { etichetta: 'Password', segnaposto: 'La tua password', errore: 'La password deve avere almeno 8 caratteri.', nota: 'Almeno 8 caratteri' },
  },
  consenso: { prima: 'Accetto i ', termini: 'Termini', mezzo: " e l'", privacy: 'Informativa privacy' },
  azione: 'Crea account e prenota',
  indietro: 'Indietro',
  emailEsistente: 'Questa email risulta già registrata.',
  accedi: 'Accedi alla tua area personale',
  // Testi dell'app per i codici della funzione (lotto B, proposti il 12/12/2026).
  datiNonValidi: 'Controlla i dati inseriti e riprova.',
  consensoMancante: "Per creare l'account accetta i Termini e l'Informativa privacy.",
  riprova: "Non siamo riusciti a creare l'account. Riprova tra poco.",
} as const;

export const TESTI_CONTROLLA_EMAIL = {
  titolo: { prima: 'Controlla la tua ', accento: 'email' },
  testo: { prima: "Ti abbiamo inviato un'email a ", dopo: ". Apri il link che trovi all'interno per attivare il tuo account e confermare la prenotazione." },
  promemoria: [
    { icona: 'Email', evidenza: 'Non la trovi?', testo: ' Controlla nella cartella spam o promozioni', evidenzaPrima: true },
    { icona: 'Orologio', evidenza: 'confermalo appena dentro', testo: 'Il tuo appuntamento ti aspetta: ', evidenzaPrima: false },
  ],
  domandaReinvio: "Non hai ricevuto l'email o il link è scaduto?",
  reinvia: "Invia di nuovo l'email",
  reinviaTra: (secondi: number) => `Invia di nuovo tra ${secondi} s`,
  /** Esito del reinvio (Prenota · 14.1, 1113:10341): l'email in grassetto tra le due parti. */
  inviata: { prima: 'Ti abbiamo inviato una nuova email a ', dopo: '.' },
  troppi: 'Hai richiesto troppi invii. Riprova tra qualche minuto.',
  errore: "Non siamo riusciti a inviare l'email. Riprova tra poco o scrivici su WhatsApp.",
  problemi: { prima: "Problemi con l'email? ", evidenza: 'Scrivici su WhatsApp' },
  /** Prenota · 14.2 (1113:10343): durante il rientro automatico, mentre l'accesso è in corso. */
  accessoInCorso: 'Accesso in corso',
} as const;

/** Validazioni del funnel: nome con almeno due parole, email valida, telefono con almeno 8 cifre, password di almeno 8 caratteri. */
export function validaAccount(campi: CampiAccount): Partial<Record<CampoAccount, string>> {
  const errori: Partial<Record<CampoAccount, string>> = {};
  if (campi.nome.trim().split(/\s+/).filter(Boolean).length < 2) errori.nome = TESTI_ACCOUNT.campi.nome.errore;
  if (!EMAIL.test(campi.email.trim())) errori.email = TESTI_ACCOUNT.campi.email.errore;
  if ((campi.telefono.match(/\d/g)?.length ?? 0) < 8) errori.telefono = TESTI_ACCOUNT.campi.telefono.errore;
  if (campi.password.length < PASSWORD_MINIMA_ACCOUNT) errori.password = TESTI_ACCOUNT.campi.password.errore;
  return errori;
}

export type DatiRegistrazione = { full_name: string; email: string; phone_number: string; password: string };

/** Dati inviati: spazi tolti ai lati, password così com'è (come il funnel). */
export function datiRegistrazione(campi: CampiAccount): DatiRegistrazione {
  return { full_name: campi.nome.trim(), email: campi.email.trim(), phone_number: campi.telefono.trim(), password: campi.password };
}

/** Corpo di client-signup-v3: gli stessi campi della v2; i consensi viaggiano veri perché il pulsante si sblocca solo con la casella. */
export function corpoRegistrazione(token: string, dati: DatiRegistrazione) {
  return { session_token: token, ...dati, terms_accepted: true, privacy_accepted: true };
}

/**
 * Cosa fa l'app per ogni codice: `creato` → "Controlla la tua email"; `emailEsistente` (409 email_exists) → messaggio
 * sul campo e "Accedi alla tua area personale"; `datiNonValidi` (400 invalid_input) e `consensoMancante` (400
 * consent_required) → messaggio sopra il pulsante; `scaduto` (lead_expired, lead_not_found, lead_not_open,
 * lead_converted) → "Percorso scaduto"; `incompleto` (422 lead_incomplete: manca nutrizionista o orario) → ritorno a
 * "Data e ora", come nel funnel; `riprova` → ogni altro esito (internal_error, compreso il doppio tentativo entro 60
 * secondi, rete, codici ignoti).
 */
export type EsitoRegistrazione = 'creato' | 'emailEsistente' | 'datiNonValidi' | 'consensoMancante' | 'scaduto' | 'incompleto' | 'riprova';

const ESITO_PER_CODICE: Record<string, EsitoRegistrazione> = {
  email_exists: 'emailEsistente',
  invalid_input: 'datiNonValidi',
  consent_required: 'consensoMancante',
  lead_expired: 'scaduto',
  lead_not_found: 'scaduto',
  lead_not_open: 'scaduto',
  lead_converted: 'scaduto',
  lead_incomplete: 'incompleto',
};

export function esitoRegistrazione(esito: EsitoApi<unknown>): EsitoRegistrazione {
  if (esito.ok) return 'creato';
  return ESITO_PER_CODICE[esito.code] ?? 'riprova';
}

/** Secondi che mancano al prossimo reinvio possibile (0 = si può inviare). */
export function secondiAlReinvio(reinvioDalle: number, adesso: number): number {
  return Math.max(0, Math.ceil((reinvioDalle - adesso) / 1000));
}

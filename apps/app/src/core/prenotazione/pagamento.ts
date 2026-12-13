// Riprenotazione della consulenza dagli stati I e K (nuova journey, Fase 4b, decisione del 13/12/2026): l'app sceglie
// l'orario e chiede alla funzione `checkout-v2` (progetto onboarding-v2) di inviare per email il link per completare la
// prenotazione. Qui stanno il corpo della richiesta, la traduzione della risposta in un esito per le schermate, i testi
// e la card "In attesa di conferma", che vive solo sul telefono: prima del completamento nulla si scrive sul database.
// Regola degli store: in questo percorso nessuna parola su prezzi o pagamenti oltre ai testi qui sotto.
import type { EsitoRiprenota } from '../analisi/eventi.ts';
import { istanteRoma } from '../stato/orarioRoma.ts';
import type { OrarioDisponibile } from './orari.ts';

export const FUNZIONE_RICHIESTA_LINK = 'checkout-v2';
export const AZIONE_RICHIESTA_LINK = 'richiedi_link';

/** Corpo della richiesta: giorno e ora italiani, come li restituisce `get_nutritionist_available_slots_v2`. */
export type CorpoRichiestaLink = { action: typeof AZIONE_RICHIESTA_LINK; data: string; ora: string };

export function corpoRichiestaLink(orario: Pick<OrarioDisponibile, 'date' | 'time'>): CorpoRichiestaLink {
  return { action: AZIONE_RICHIESTA_LINK, data: orario.date, ora: orario.time.slice(0, 5) };
}

/** Chiave publishable in `apikey`, sessione del cliente in `Authorization`. */
export function intestazioniRichiestaLink(chiave: string, token: string): Record<string, string> {
  return { apikey: chiave, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

/** Codici con cui la funzione risponde a HTTP 200 (contratto del 13/12/2026): l'app legge solo `code`. */
export const CODICI_RICHIESTA_LINK = ['inviata', 'orario_non_disponibile', 'non_idoneo', 'nutrizionista_non_disponibile', 'troppe_richieste'] as const;
export type CodiceRichiestaLink = (typeof CODICI_RICHIESTA_LINK)[number];

/**
 * Esito per le schermate:
 * - inviata → Journey · 11 con la card "In attesa di conferma";
 * - orarioNonDisponibile → pannello di nuovo aperto con l'avviso, orari riletti;
 * - nonIdoneo → messaggio e rilettura dello stato;
 * - nutrizionistaNonDisponibile, troppeRichieste → messaggio;
 * - errore (HTTP 4xx/5xx, rete, risposta non riconosciuta) → Notifica breve con "Riprova".
 */
export type EsitoRichiestaLink =
  | { tipo: 'inviata' }
  | { tipo: 'orarioNonDisponibile' }
  | { tipo: 'nonIdoneo' }
  | { tipo: 'nutrizionistaNonDisponibile' }
  | { tipo: 'troppeRichieste' }
  | { tipo: 'errore'; codice: string };

const ESITO_PER_CODICE: Record<CodiceRichiestaLink, EsitoRichiestaLink> = {
  inviata: { tipo: 'inviata' },
  orario_non_disponibile: { tipo: 'orarioNonDisponibile' },
  non_idoneo: { tipo: 'nonIdoneo' },
  nutrizionista_non_disponibile: { tipo: 'nutrizionistaNonDisponibile' },
  troppe_richieste: { tipo: 'troppeRichieste' },
};

function campo(corpo: unknown, nome: 'code' | 'dettaglio'): string {
  const valore = typeof corpo === 'object' && corpo !== null ? (corpo as Record<string, unknown>)[nome] : null;
  return typeof valore === 'string' ? valore : '';
}

/**
 * Traduce stato HTTP e corpo. Fuori dal 2xx è sempre un errore: il motivo (`sessione_non_valida`, `dati_non_validi`,
 * `email_non_inviata`, `non_attivo`, `imprevisto`) arriva nel campo `dettaglio` del corpo (riserva: `code`) e serve solo
 * ai registri. Con il 200 conta il solo `code`, e un codice che questa versione non conosce è un errore con "Riprova".
 */
export function interpretaRispostaRichiestaLink(statoHttp: number, corpo: unknown): EsitoRichiestaLink {
  if (statoHttp < 200 || statoHttp >= 300) return { tipo: 'errore', codice: campo(corpo, 'dettaglio') || campo(corpo, 'code') || (statoHttp >= 500 ? 'http_5xx' : 'http_4xx') };
  const codice = campo(corpo, 'code');
  if ((CODICI_RICHIESTA_LINK as readonly string[]).includes(codice)) return ESITO_PER_CODICE[codice as CodiceRichiestaLink];
  return { tipo: 'errore', codice: 'risposta_non_valida' };
}

/** Valore dell'evento `riprenota_esito` (piano di traccia del 13/12/2026): il solo esito, mai orario o nutrizionista. */
const EVENTO_PER_ESITO: Record<EsitoRichiestaLink['tipo'], EsitoRiprenota> = {
  inviata: 'inviata',
  orarioNonDisponibile: 'orario_non_disponibile',
  nonIdoneo: 'non_idoneo',
  nutrizionistaNonDisponibile: 'nutrizionista_non_disponibile',
  troppeRichieste: 'troppe_richieste',
  errore: 'errore',
};
export function esitoPerAnalisi(esito: EsitoRichiestaLink): EsitoRiprenota {
  return EVENTO_PER_ESITO[esito.tipo];
}

export const TESTI_RIPRENOTA = {
  /** Journey · 5 (1043:9492) e · 6 (1043:9560). */
  riprenota: 'Riprenota la consulenza',
  /** Journey · 10 (1043:9887): il pannello degli orari chiude con "Continua", che fa partire la richiesta. */
  continua: 'Continua',
  /** Journey · 11 (1062:10102). */
  titolo: { prima: 'Controlla la tua ', accento: 'email' },
  /** Testo principale: l'email dell'account in grassetto tra le due parti (Figma 1062:10109). */
  inviata: { prima: "Ti abbiamo inviato un'email a ", dopo: ' con il link per completare la prenotazione.' },
  /** Reinvio riuscito, dentro la card del reinvio: come Prenota · 14.1 (1113:10341). */
  reinviata: { prima: 'Ti abbiamo inviato una nuova email a ', dopo: '.' },
  inAttesa: 'In attesa di conferma',
  domandaReinvio: "Non hai ricevuto l'email o il link è scaduto?",
  reinvia: "Invia di nuovo l'email",
  /** Attesa dopo un invio riuscito, come Prenota · 14 e · 14.1. */
  reinviaTra: (secondi: number) => `Invia di nuovo tra ${secondi} s`,
  altroOrario: 'Scegli un altro orario',
  problemi: { prima: "Problemi con l'email? ", evidenza: 'Scrivici su WhatsApp' },
  /** Avviso del pannello riaperto: `TESTI_PANNELLO.linkNonDisponibile` in conferma.ts (stesso testo). */
  orarioNonDisponibile: 'Questo orario non è più disponibile. Scegline un altro.',
  nonIdoneo: 'Al momento non puoi riprenotare da qui. Scrivici su WhatsApp.',
  nutrizionistaNonDisponibile: 'Scrivici su WhatsApp: ti aiutiamo a fissare la consulenza.',
  troppeRichieste: 'Ti abbiamo appena inviato il link: controlla la tua email.',
  errore: 'Si è verificato un errore. Riprova tra qualche istante.',
} as const;

/** Messaggio mostrato nella zona dei pulsanti dopo un esito che non cambia schermata. */
export type MessaggioRiprenota = { tipo: 'errore' | 'info'; testo: string };

export function messaggioPerEsito(esito: EsitoRichiestaLink): MessaggioRiprenota | null {
  switch (esito.tipo) {
    case 'nonIdoneo':
      return { tipo: 'errore', testo: TESTI_RIPRENOTA.nonIdoneo };
    case 'nutrizionistaNonDisponibile':
      return { tipo: 'errore', testo: TESTI_RIPRENOTA.nutrizionistaNonDisponibile };
    case 'troppeRichieste':
      return { tipo: 'info', testo: TESTI_RIPRENOTA.troppeRichieste };
    default:
      return null;
  }
}

// ── Card "In attesa di conferma" ─────────────────────────────────────────────────────────────────────────────────

/** Validità del link inviato per email: dopo, la card sparisce e si torna alla schermata dello stato. */
export const VALIDITA_CARD_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Ciò che la card mostra: giorno, ora e nutrizionista dell'ultima richiesta riuscita, con il momento della richiesta.
 * `richiestaIl` è l'ora dell'ultimo invio riuscito (prima richiesta, reinvio o altro orario): da lì partono sia i sette
 * giorni della card sia i 60 secondi di attesa del reinvio, che così riprendono giusti anche dopo aver chiuso l'app.
 */
export type CardInAttesa = { data: string; ora: string; nutrizionista: { nome: string; foto: string | null } | null; richiestaIl: string };

/** Nel portachiavi, una per account: un altro account sullo stesso telefono non la vede. */
export function chiaveCardInAttesa(clientId: string): string {
  return `balanced.riprenota.attesa.${clientId}`;
}

export function nuovaCardInAttesa(orario: Pick<OrarioDisponibile, 'date' | 'time'>, nutrizionista: { nome: string; foto: string | null } | null, adesso: Date): CardInAttesa {
  return { data: orario.date, ora: orario.time.slice(0, 5), nutrizionista: nutrizionista ? { nome: nutrizionista.nome, foto: nutrizionista.foto } : null, richiestaIl: adesso.toISOString() };
}

/**
 * La card vale per sette giorni dalla richiesta e finché l'orario scelto non è passato (ora italiana); una data di
 * richiesta nel futuro (orologio spostato) non la allunga.
 */
export function cardAncoraValida(card: CardInAttesa, adesso: Date): boolean {
  const richiesta = Date.parse(card.richiestaIl);
  if (Number.isNaN(richiesta)) return false;
  const trascorso = adesso.getTime() - richiesta;
  if (trascorso < 0 || trascorso >= VALIDITA_CARD_MS) return false;
  const orario = istanteRoma(card.data, card.ora);
  return orario !== null && adesso.getTime() < orario.getTime();
}

/** Attesa tra un invio riuscito e il reinvio successivo, come nel login e in Prenota · 14. */
export const ATTESA_REINVIO_S = 60;

/**
 * Secondi che mancano prima di poter reinviare l'email (0 = si può): il minuto si conta dall'ultimo invio riuscito salvato
 * nella card, quindi dopo la riapertura dell'app restano solo i secondi che mancano. Vale anche dopo `troppe_richieste`:
 * il pulsante resta in attesa per ciò che manca al minuto. Mai più di 60, anche con l'orologio spostato.
 */
export function secondiAlReinvio(card: CardInAttesa, adesso: Date): number {
  const richiesta = Date.parse(card.richiestaIl);
  if (Number.isNaN(richiesta)) return 0;
  const mancano = Math.ceil((richiesta + ATTESA_REINVIO_S * 1000 - adesso.getTime()) / 1000);
  return Math.min(ATTESA_REINVIO_S, Math.max(0, mancano));
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const ORA = /^\d{2}:\d{2}$/;

/** Legge la card salvata: null se manca, è illeggibile, fuori formato, scaduta o con l'orario già passato. */
export function cardInAttesaDa(testo: string | null, adesso: Date): CardInAttesa | null {
  if (!testo) return null;
  let valore: unknown;
  try {
    valore = JSON.parse(testo);
  } catch {
    return null;
  }
  if (typeof valore !== 'object' || valore === null) return null;
  const v = valore as Record<string, unknown>;
  if (typeof v.data !== 'string' || !DATA.test(v.data) || typeof v.ora !== 'string' || !ORA.test(v.ora) || typeof v.richiestaIl !== 'string') return null;
  const n = typeof v.nutrizionista === 'object' && v.nutrizionista !== null ? (v.nutrizionista as Record<string, unknown>) : null;
  const nutrizionista = n && typeof n.nome === 'string' ? { nome: n.nome, foto: typeof n.foto === 'string' ? n.foto : null } : null;
  const card: CardInAttesa = { data: v.data, ora: v.ora, nutrizionista, richiestaIl: v.richiestaIl };
  return cardAncoraValida(card, adesso) ? card : null;
}

/** Orario della card nella forma del pannello, per "Invia di nuovo l'email" (stessa richiesta, stesso orario). */
export function orarioDellaCard(card: CardInAttesa): Pick<OrarioDisponibile, 'date' | 'time'> {
  return { date: card.data, time: card.ora };
}

/** Stati da cui si riprenota con il link (I: consulenza non svolta o annullata tardi; K: percorso concluso o ex abbonato). */
export const STATI_RIPRENOTA = ['I', 'K'] as const;
export type CodiceRiprenota = (typeof STATI_RIPRENOTA)[number];

/** La card resta solo finché lo stato è uno di quelli da cui si riprenota: quando cambia (per esempio abbonato) si cancella. */
export function cardDaScartare(codice: string): boolean {
  return !(STATI_RIPRENOTA as readonly string[]).includes(codice);
}

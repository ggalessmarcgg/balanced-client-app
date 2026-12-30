// Smistamento per stato del cliente (mappa dell'app, stati A–O). Funzione pura: riceve la riga letta dal database e
// restituisce lo stato da mostrare. Dalla nuova customer journey (10/12/2026) la regola di accesso sta nel database
// (campo calcolato `stato_accesso` di clients, migrazione 20261210195301_stato_accesso_cliente): qui si traduce soltanto
// la `situazione` nel codice dello stato. Nessun calcolo su appuntamenti, orari o soglie.
import { datiAccount, type DatiAccount, type RigaAccount } from '../account/account.ts';
import { percorsoDaRiga, type Percorso } from '../percorso/percorso.ts';
import { istanteRoma } from './orarioRoma.ts';

/** Valori di appointments.status (CHECK appointments_status_check). */
export type StatoAppuntamentoDb = 'scheduled' | 'completed' | 'cancelled' | 'no_show';

/**
 * Valori di `stato_accesso.situazione` → codice dello stato dell'app. Una situazione che questa versione non conosce
 * (aggiunta dopo nel database) non blocca nessuno: decide `stato_accesso.app_completa` (stati N e O, vedi `calcolaStato`).
 */
export const CODICE_PER_SITUAZIONE = {
  abbonato: 'J',
  consulenza_in_programma: 'F',
  da_confermare: 'C',
  da_confermare_orario_passato: 'D',
  consulenza_svolta: 'H',
  percorso_concluso: 'K',
  ex_abbonato: 'K',
  consulenza_non_svolta: 'I',
  annullata_tardi: 'I',
  annullata_con_preavviso: 'M',
} as const;
export type Situazione = keyof typeof CODICE_PER_SITUAZIONE;

/** Ultima consulenza lunga dentro `stato_accesso` (orari "da orologio" italiani più gli istanti già calcolati). */
export type ConsulenzaAccesso = {
  id: string;
  data: string;
  ora_inizio: string;
  ora_fine: string | null;
  inizio: string;
  fine: string | null;
  stato: string;
  link: string | null;
  annullata_il: string | null;
};
/** Campo calcolato `stato_accesso` di clients, così come arriva (forma verificata da `calcolaStato`). */
export type StatoAccessoRiga = { situazione: string; app_completa: boolean; diario_nel_percorso?: boolean; consulenza: ConsulenzaAccesso | null; calcolata_il: string };

/** Riga di clients letta per user_id = auth.uid(): le colonne dello smistamento più quelle dell'Account (step 11). */
export type ClienteRiga = {
  id: string;
  status: string;
  full_name: string | null;
  gender: string | null;
  nutritionist_id: string | null;
  consultation_lead_v2_id: string | null;
  /** Telefono del cliente (card "I tuoi dati" degli stati C e D, step 12); opzionale per le cache salvate prima. */
  phone_number?: string | null;
} & Partial<RigaAccount>;
/** Slot desiderato in consultation_leads_v2: solo colonne concesse al ruolo authenticated (mai nutritionist_id). */
export type LeadSlotRiga = { desired_date: string | null; desired_start_time: string | null };
/** Riga di nutritionist_profiles (mai profile_image_url: è in base64); specializzazione e numero d'ordine dallo step 12. */
export type NutrizionistaRiga = { id: string; full_name: string | null; title: string | null; app_square_photo_url: string | null; expertise?: string | null; registration_number?: string | null };

export type DatiStato = {
  cliente: ClienteRiga | null;
  lead: LeadSlotRiga | null;
  nutrizionista: NutrizionistaRiga | null;
  accesso: StatoAccessoRiga | null;
  /** Campo calcolato `stato_percorso` (esperimenti sulla condivisione), così come arriva; null o assente = come prima. */
  percorso?: unknown;
};

export type Genere = 'female' | 'male' | 'other';
export type Nutrizionista = { id: string; nome: string; foto: string | null; specializzazione: string | null; numeroAlbo: string | null };
export type Profilo = {
  clientId: string;
  nome: string;
  nomeCompleto: string;
  genere: Genere | null;
  telefono: string | null;
  nutrizionista: Nutrizionista | null;
  account: DatiAccount;
  /** Stato del percorso deciso dal database (card di Oggi, giorno della ripresa); null o assente = tutto come prima. */
  percorso?: Percorso | null;
};
export type Slot = { data: string; ora: string; istante: Date };
/** `fine` è la fine del blocco in calendario (end_time, `HH:MM`); al cliente si mostra la fine della visita (durate in appuntamenti.ts). */
export type Appuntamento = Slot & { id: string; fine: string | null; stato: StatoAppuntamentoDb; linkVideochiamata: string | null };

/**
 * Stati della mappa. A (non autenticato) e B (email non confermata) non nascono dai dati ma dalla sessione
 * e dall'errore di login; E (orario non più disponibile) e G (appena prenotata) sono stati di interfaccia.
 * F e J hanno l'app completa (`haAppCompleta`); H, I, K, M sono le schermate bloccate della nuova journey. N e O
 * sono le due uscite per una situazione che l'app non conosce: N con l'app completa (`abbonato` da clients.status),
 * O con la schermata di supporto (Journey 12). L resta solo per la riga clients assente o invisibile.
 */
export type StatoCliente =
  | { codice: 'A' }
  | { codice: 'B'; email: string }
  | { codice: 'C'; profilo: Profilo; slot: Slot }
  | { codice: 'D'; profilo: Profilo; slot: Slot | null }
  | { codice: 'F'; profilo: Profilo; appuntamento: Appuntamento | null }
  | { codice: 'G'; profilo: Profilo; appuntamento: Appuntamento }
  | { codice: 'H'; profilo: Profilo }
  | { codice: 'I'; profilo: Profilo }
  | { codice: 'J'; profilo: Profilo }
  | { codice: 'K'; profilo: Profilo }
  | { codice: 'L' }
  | { codice: 'M'; profilo: Profilo }
  | { codice: 'N'; profilo: Profilo; abbonato: boolean }
  | { codice: 'O'; profilo: Profilo };
export type CodiceStato = StatoCliente['codice'];

export const NOMI_STATI: Record<CodiceStato, string> = {
  A: 'Non autenticato',
  B: 'Email non confermata',
  C: 'Consulenza da confermare',
  D: 'Orario passato senza conferma',
  F: 'Consulenza in programma (app completa, non abbonato)',
  G: 'Appena prenotata',
  H: 'Consulenza svolta, percorso da attivare',
  I: 'Consulenza non svolta o annullata tardi',
  J: 'Abbonato',
  K: 'Percorso concluso',
  L: 'Account non collegato',
  M: 'Consulenza annullata con preavviso',
  N: 'Situazione non riconosciuta, app completa',
  O: 'Situazione non riconosciuta, supporto',
};

/** Stati con l'app completa: abbonato, consulenza in programma, oppure situazione nuova che il database dichiara completa. */
export type StatoAppCompleta = Extract<StatoCliente, { codice: 'J' | 'F' | 'N' }>;

/**
 * Unica regola "app completa" dell'app (Oggi, Piano, Revisioni, Account con la barra, menu intero, notifiche):
 * vale per l'abbonato e per chi ha la consulenza in programma, come `stato_accesso.app_completa` nel database.
 */
export function haAppCompleta(stato: StatoCliente | null | undefined): stato is StatoAppCompleta {
  return stato?.codice === 'J' || stato?.codice === 'F' || stato?.codice === 'N';
}

/**
 * Abbonamento attivo: contatto diretto della nutrizionista e card dell'abbonamento. Non è "app completa". Per una
 * situazione non riconosciuta con l'app completa (N) resta legato a clients.status.
 */
export function eAbbonato(stato: StatoCliente | null | undefined): boolean {
  return stato?.codice === 'J' || (stato?.codice === 'N' && stato.abbonato);
}

/**
 * Prima del percorso (stato F: consulenza in programma, non abbonato): promemoria della consulenza in Oggi, "Il tuo piano
 * arriverà dopo la consulenza", "Le revisioni partono con il percorso", tutorial del diario. Unico punto della regola.
 */
export function primaDelPercorso(stato: StatoCliente | null | undefined): stato is Extract<StatoCliente, { codice: 'F' }> {
  return stato?.codice === 'F';
}

/** Piano e revisioni si leggono dal server solo con l'app completa e il percorso avviato: mai prima del percorso. */
export function leggeContenutiDelPercorso(stato: StatoCliente | null | undefined): boolean {
  return haAppCompleta(stato) && !primaDelPercorso(stato);
}

/** Primo nome dal nome completo (per i saluti "Ciao Giulia,"). */
export function primoNome(nomeCompleto: string | null | undefined): string {
  return (nomeCompleto ?? '').trim().split(/\s+/)[0] ?? '';
}

function genere(valore: string | null): Genere | null {
  return valore === 'female' || valore === 'male' || valore === 'other' ? valore : null;
}

function nomeNutrizionista(riga: NutrizionistaRiga): string {
  return [riga.title, riga.full_name].filter((p) => p && p.trim()).join(' ').trim();
}

function profiloDi(cliente: ClienteRiga, nutrizionista: NutrizionistaRiga | null, percorso: unknown): Profilo {
  return {
    percorso: percorsoDaRiga(percorso),
    clientId: cliente.id,
    nome: primoNome(cliente.full_name),
    nomeCompleto: (cliente.full_name ?? '').trim(),
    genere: genere(cliente.gender),
    telefono: cliente.phone_number?.trim() || null,
    account: datiAccount(cliente),
    nutrizionista:
      nutrizionista && nutrizionista.id === cliente.nutritionist_id
        ? {
            id: nutrizionista.id,
            nome: nomeNutrizionista(nutrizionista),
            foto: nutrizionista.app_square_photo_url,
            specializzazione: nutrizionista.expertise?.trim() || null,
            numeroAlbo: nutrizionista.registration_number?.trim() || null,
          }
        : null,
  };
}

function slotDiLead(lead: LeadSlotRiga | null): Slot | null {
  const istante = istanteRoma(lead?.desired_date, lead?.desired_start_time);
  if (!istante || !lead?.desired_date || !lead.desired_start_time) return null;
  return { data: lead.desired_date, ora: lead.desired_start_time.slice(0, 5), istante };
}

function statoAppuntamento(valore: string): StatoAppuntamentoDb | null {
  return valore === 'scheduled' || valore === 'completed' || valore === 'cancelled' || valore === 'no_show' ? valore : null;
}

/** Consulenza di `stato_accesso` nel modello dell'app; null se manca o è fuori formato. */
export function appuntamentoDaConsulenza(c: ConsulenzaAccesso | null | undefined): Appuntamento | null {
  if (!c || typeof c.id !== 'string' || typeof c.data !== 'string' || typeof c.ora_inizio !== 'string' || typeof c.stato !== 'string') return null;
  const stato = statoAppuntamento(c.stato);
  const istante = typeof c.inizio === 'string' ? new Date(c.inizio) : null;
  if (!stato || !istante || Number.isNaN(istante.getTime())) return null;
  return { id: c.id, data: c.data, ora: c.ora_inizio.slice(0, 5), fine: typeof c.ora_fine === 'string' ? c.ora_fine.slice(0, 5) : null, istante, stato, linkVideochiamata: typeof c.link === 'string' ? c.link : null };
}

/** Situazione dichiarata dal database, se questa versione dell'app la conosce; altrimenti null. */
export function situazioneDi(accesso: StatoAccessoRiga | null | undefined): Situazione | null {
  const valore = accesso?.situazione;
  return typeof valore === 'string' && Object.hasOwn(CODICE_PER_SITUAZIONE, valore) ? (valore as Situazione) : null;
}

/** clients.status dell'abbonato: usato solo per la situazione non riconosciuta (N), dove la situazione non lo dice. */
const STATUS_ABBONATO = 'subscribed';

/**
 * Stato del cliente dalla riga letta (o dall'ultima salvata, senza rete): solo traduzione di `stato_accesso.situazione`.
 * - riga clients assente (o invisibile per ruolo mancante) → L;
 * - situazione assente o non riconosciuta (compresa `sconosciuta`): decide `app_completa` del database → N se vero
 *   (app completa con i contenuti normali), altrimenti O (schermata di supporto);
 * - C e D portano lo slot desiderato del lead che serve alla schermata; C senza slot leggibile → D;
 * - F porta la consulenza in programma (promemoria e link), quando è leggibile.
 */
export function calcolaStato(dati: DatiStato): StatoCliente {
  const { cliente } = dati;
  if (!cliente) return { codice: 'L' };
  const profilo = profiloDi(cliente, dati.nutrizionista, dati.percorso);
  const situazione = situazioneDi(dati.accesso);
  if (!situazione) return dati.accesso?.app_completa === true ? { codice: 'N', profilo, abbonato: cliente.status === STATUS_ABBONATO } : { codice: 'O', profilo };
  const codice = CODICE_PER_SITUAZIONE[situazione];
  switch (codice) {
    case 'C': {
      const slot = slotDiLead(dati.lead);
      return slot ? { codice, profilo, slot } : { codice: 'D', profilo, slot };
    }
    case 'D':
      return { codice, profilo, slot: slotDiLead(dati.lead) };
    case 'F': {
      const appuntamento = appuntamentoDaConsulenza(dati.accesso?.consulenza);
      return { codice, profilo, appuntamento: appuntamento?.stato === 'scheduled' ? appuntamento : null };
    }
    default:
      return { codice, profilo };
  }
}

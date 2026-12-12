// Client finto del questionario in app: stessa interfaccia del client vero (client.ts), nessuna rete e nessuna
// scrittura. Lo usano i test del flusso, la pagina di sviluppo e, finché `PRENOTA_CLIENT_VERO` è falso
// (src/servizi/prenota.ts), il flusso aperto dal login in sviluppo. Tiene i lead in memoria e risponde con gli stessi
// codici del server, così ogni ramo (anteprima di riserva, nessuna disponibilità, percorso scaduto, orario non più
// valido) si percorre senza toccare il database.
import { aggiungiGiorni, dataOggiRoma } from '../diario/data.ts';
import type { TipoErroreAccesso } from '../accesso/errori.ts';
import type { OrarioDisponibile } from '../prenotazione/orari.ts';
import type { AccessoPrenota, ClientPrenota, EsitoAccesso } from './client.ts';
import type { Anteprima, CodiceErrore, ErroreApi, NutrizionistaAssegnata, Risposte } from './tipi.ts';

export type PuntoFinto = 'crea' | 'risposta' | 'anteprima' | 'assegnazione' | 'orari' | 'orario' | 'registrazione';

export type ScenarioFinto = {
  /** Codice d'errore con cui risponde ogni chiamata di quel punto (es. `{ anteprima: 'generation_failed' }`). */
  errori?: Partial<Record<PuntoFinto, CodiceErrore>>;
  /** Quante volte fallisce prima di riuscire (predefinito: sempre). Serve a provare le ripetizioni. */
  volte?: Partial<Record<PuntoFinto, number>>;
  /** Attesa di ogni chiamata in millisecondi (predefinito 0; in sviluppo qualche centinaio per vedere le attese). */
  ritardoMs?: Partial<Record<PuntoFinto, number>> & { tutte?: number };
  /** Elenco degli orari restituito (predefinito: `orariFinti` da oggi). */
  orari?: OrarioDisponibile[];
  /**
   * Rientro automatico: a quale tentativo di accesso l'email risulta confermata (1 = al primo ritorno in primo piano,
   * predefinito; 2 = al secondo; 0 = mai, resta "email non confermata").
   */
  emailConfermataAlTentativo?: number;
  /** Esito del reinvio dell'email (predefinito: inviata). */
  reinvio?: TipoErroreAccesso;
};

/** Accesso finto: nessuna chiamata ad Auth; conta i tentativi e non conserva né email né password. */
export function creaAccessoFinto(scenario: ScenarioFinto = {}, attendi: (ms: number) => Promise<void> = async () => {}): AccessoPrenota & { tentativi: number; reinvii: number } {
  const finto = {
    tentativi: 0,
    reinvii: 0,
    async accedi(): Promise<EsitoAccesso> {
      finto.tentativi += 1;
      await attendi(scenario.ritardoMs?.tutte ?? 0);
      const quando = scenario.emailConfermataAlTentativo ?? 1;
      return quando > 0 && finto.tentativi >= quando ? { ok: true } : { ok: false, errore: 'emailNonConfermata' };
    },
    async reinvia(): Promise<EsitoAccesso> {
      finto.reinvii += 1;
      await attendi(scenario.ritardoMs?.tutte ?? 0);
      return scenario.reinvio ? { ok: false, errore: scenario.reinvio } : { ok: true };
    },
  };
  return finto;
}

/** Nutrizionista sintetica (nessun profilo reale): competenze scelte per far comparire i badge nei rami più comuni. */
export const NUTRIZIONISTA_FINTA: NutrizionistaAssegnata = {
  id: '00000000-0000-4000-8000-000000000001',
  full_name: 'Ludovica Damiani',
  title: 'Dott.ssa',
  registration_number: 'AA_088614',
  app_square_photo_url: null,
  who_are_you: 'Mi occupo di educazione alimentare e di percorsi per costruire abitudini sostenibili nel tempo. Credo in un approccio senza divieti, in cui il cibo torna a essere un piacere e non una fonte di ansia.',
  certifications: ['Laurea magistrale in Biologia della nutrizione', 'Master in nutrizione sportiva', 'Corso di alimentazione intuitiva'],
  competences: ['weight-loss', 'sports-nutrition', 'eating-disorders', 'glp1-medical-path', 'pregnancy-breastfeeding', 'nutrition-education-counseling'],
};

/** Anteprima personalizzata di esempio (i testi del disegno Figma 1041:8945). */
export const ANTEPRIMA_FINTA: Anteprima = {
  support_bullets: [
    'Soluzioni pratiche per gestire turni, viaggi e poco tempo senza perdere il filo.',
    'Strategie per vivere eventi sociali e cene fuori restando allineato al tuo obiettivo.',
    'Ti aiutiamo a ripartire quando ti scoraggi, così non abbandoni dopo pochi giorni.',
  ],
  diet_bullets: [
    'Percorso guidato per perdere peso in modo sostenibile, senza diete estreme.',
    'Ricette rapide e soluzioni semplici, pensate per turni di lavoro e poco tempo.',
    'Schema chiaro pasto-per-pasto, così sai sempre cosa mangiare in ogni momento.',
  ],
  used_usps: { support: [], diet: [] },
};

/**
 * Orari di esempio a partire dal giorno dopo `oggi` (YYYY-MM-DD), solo feriali, con un giorno vuoto nella prima scheda
 * e orari anche nella seconda: la stessa forma della funzione del database (`date`, `time` a ore intere).
 */
export function orariFinti(oggi: string): OrarioDisponibile[] {
  const ore: string[][] = [['09:00', '11:00'], ['11:00', '12:00'], [], ['15:00', '16:00', '17:00', '18:00'], ['15:00', '16:00', '17:00', '18:00'], ['10:00'], [], ['09:00', '14:00', '15:00'], ['16:00'], ['11:00', '12:00']];
  const esito: OrarioDisponibile[] = [];
  let data = aggiungiGiorni(oggi, 1);
  for (const oreDelGiorno of ore) {
    while ([0, 6].includes(new Date(`${data}T00:00:00Z`).getUTCDay())) data = aggiungiGiorni(data, 1);
    for (const time of oreDelGiorno) esito.push({ date: data, time });
    data = aggiungiGiorni(data, 1);
  }
  return esito;
}

export type ClientFinto = ClientPrenota & {
  /** Chiamate ricevute, nell'ordine: punto e, per le risposte, campo e valore (per i test). */
  chiamate: { punto: PuntoFinto; dettaglio?: unknown }[];
  /** Risposte salvate per token. */
  lead: Map<string, { risposte: Risposte; nutrizionista: boolean; orario: OrarioDisponibile | null }>;
  /** Account finti creati: mai email, password o altri dati, solo quanti. */
  account: number;
};

export function creaClientFinto(scenario: ScenarioFinto = {}, opzioni: { attendi?: (ms: number) => Promise<void>; oggi?: () => string } = {}): ClientFinto {
  const attendi = opzioni.attendi ?? ((ms: number) => new Promise<void>((risolvi) => setTimeout(risolvi, ms)));
  const oggi = opzioni.oggi ?? (() => dataOggiRoma(new Date()));
  const restanti: Partial<Record<PuntoFinto, number>> = { ...scenario.volte };
  const lead: ClientFinto['lead'] = new Map();
  const chiamate: ClientFinto['chiamate'] = [];
  let contatore = 0;

  /** Registra la chiamata, aspetta e dice se deve fallire (e con quale codice). */
  async function entra(punto: PuntoFinto, dettaglio?: unknown): Promise<ErroreApi | null> {
    chiamate.push({ punto, dettaglio });
    const ritardo = scenario.ritardoMs?.[punto] ?? scenario.ritardoMs?.tutte ?? 0;
    if (ritardo > 0) await attendi(ritardo);
    const codice = scenario.errori?.[punto];
    if (!codice) return null;
    const rimaste = restanti[punto];
    if (rimaste !== undefined) {
      if (rimaste <= 0) return null;
      restanti[punto] = rimaste - 1;
    }
    return { ok: false, code: codice, message: `errore finto: ${codice}` };
  }
  // Un token non ancora visto (percorso ripreso dopo un riavvio dell'app: la memoria del client finto è ripartita) vale
  // come lead esistente: gli errori di ciclo di vita si provano con `errori`.
  const riga = (token: string) => {
    if (!lead.has(token)) lead.set(token, { risposte: {}, nutrizionista: false, orario: null });
    return lead.get(token)!;
  };

  const finto: ClientFinto = {
    chiamate,
    lead,
    account: 0,
    async crea(parametri) {
      const errore = await entra('crea', parametri);
      if (errore) return errore;
      contatore += 1;
      const token = `finto-${String(contatore).padStart(4, '0')}`;
      lead.set(token, { risposte: {}, nutrizionista: false, orario: null });
      return { ok: true, data: { session_token: token } };
    },
    async salvaRisposta(token, campo, valore) {
      const errore = await entra('risposta', { campo, valore });
      if (errore) return errore;
      riga(token).risposte = { ...riga(token).risposte, [campo]: valore };
      return { ok: true, data: { success: true } };
    },
    async generaAnteprima(token) {
      const errore = await entra('anteprima');
      if (errore) return errore;
      return { ok: true, data: { preview: ANTEPRIMA_FINTA } };
    },
    async assegnaNutrizionista(token) {
      const errore = await entra('assegnazione');
      if (errore) return errore;
      riga(token).nutrizionista = true;
      return { ok: true, data: { nutritionist: NUTRIZIONISTA_FINTA } };
    },
    async orari(nutritionistId) {
      const errore = await entra('orari', nutritionistId);
      if (errore) return errore;
      return { ok: true, data: scenario.orari ?? orariFinti(oggi()) };
    },
    async impostaOrario(token, data, ora) {
      const errore = await entra('orario', { data, ora });
      if (errore) return errore;
      riga(token).orario = { date: data, time: ora };
      return { ok: true, data: { success: true } };
    },
    async registra() {
      // Nei dettagli della chiamata non entra nulla: nome, email, telefono e password non si registrano nemmeno nel finto.
      const errore = await entra('registrazione');
      if (errore) return errore;
      finto.account += 1;
      return { ok: true, data: { client_id: `cliente-finto-${finto.account}` } };
    },
  };
  return finto;
}

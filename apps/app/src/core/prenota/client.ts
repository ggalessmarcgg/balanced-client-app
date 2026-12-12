// Client delle funzioni del funnel standard per il questionario in app, portato da
// ~/Desktop/onboarding-v2/src/core/api.ts: stesse funzioni (upsert-lead-v3 con le azioni create, update,
// assign_nutritionist, set_desired_slot; generate-plan-preview-v3; RPC get_nutritionist_available_slots_v2), stessi
// corpi, stessi codici d'errore. Nessuna sessione: ogni chiamata porta la sola chiave pubblica del progetto. Nessun
// errore lanciato: ogni esito è un EsitoApi. La creazione dell'account passa da client-signup-v3 (lotto B), con la
// chiave publishable nella sola intestazione `apikey`, come consiglia onboarding-v2 per le chiavi nuove.
// `ClientPrenota` è l'interfaccia che usa il flusso: in sviluppo la implementa un client finto (src/servizi/prenota).
import type { TipoErroreAccesso } from '../accesso/errori.ts';
import { normalizzaOrari, type OrarioDisponibile } from '../prenotazione/orari.ts';
import { corpoRegistrazione, FUNZIONE_ACCOUNT, type DatiRegistrazione } from './account.ts';
import type { Anteprima, CampoRisposta, EsitoApi, NutrizionistaAssegnata, Utm, ValoreRisposta } from './tipi.ts';

/** Ultima protezione contro l'attesa infinita dell'anteprima (la generazione reale misura 11–12 s): se scatta, anteprima di riserva. */
export const TEMPO_MASSIMO_ANTEPRIMA_MS = 30_000;
/** I lead creati dall'app si riconoscono da utm_source (decisione della nuova journey v0.9 §3). */
export const UTM_APP: Utm = { utm_source: 'app' };

export const FUNZIONE_LEAD = 'upsert-lead-v3';
export const FUNZIONE_ANTEPRIMA = 'generate-plan-preview-v3';
export const FUNZIONE_ORARI = 'get_nutritionist_available_slots_v2';

export type ClientPrenota = {
  /** Crea il lead → token di sessione (UUID generato dal server). */
  crea(parametri?: { utm?: Utm; landing_page?: string }): Promise<EsitoApi<{ session_token: string }>>;
  /** Salva UN campo per chiamata; il server valida il valore contro la whitelist (422 invalid_field). */
  salvaRisposta(token: string, campo: CampoRisposta, valore: ValoreRisposta): Promise<EsitoApi<unknown>>;
  /** Genera l'anteprima o restituisce quella già salvata (`cached`). Una sola chiamata, mai ripetuta. */
  generaAnteprima(token: string): Promise<EsitoApi<{ preview: Anteprima; cached?: boolean }>>;
  /** Assegna la nutrizionista (idempotente: risponde sempre con la stessa). 503 no_nutritionist_available. */
  assegnaNutrizionista(token: string): Promise<EsitoApi<{ nutritionist: NutrizionistaAssegnata }>>;
  /** Orari prenotabili, già filtrati dal server (14 giorni, feriali, ferie, anticipo di 8 ore). */
  orari(nutritionistId: string): Promise<EsitoApi<OrarioDisponibile[]>>;
  /** Registra l'orario desiderato sul lead (`date` YYYY-MM-DD, `start_time` HH:MM): nessun appuntamento viene creato. */
  impostaOrario(token: string, data: string, ora: string): Promise<EsitoApi<unknown>>;
  /**
   * Crea l'account (scheda cliente, utente con email di conferma, lead convertito). NON idempotente: un solo tentativo
   * per tocco, mai ripetizioni automatiche.
   */
  registra(token: string, dati: DatiRegistrazione): Promise<EsitoApi<{ client_id?: string }>>;
};

/** Accesso e reinvio di Auth come li usa il flusso per il rientro automatico (nell'app: src/servizi/accesso.ts). */
export type EsitoAccesso = { ok: true } | { ok: false; errore: TipoErroreAccesso };
export type AccessoPrenota = { accedi(email: string, password: string): Promise<EsitoAccesso>; reinvia(email: string): Promise<EsitoAccesso> };

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; statusText: string; json(): Promise<unknown> }>;

export type ConfigurazioneClient = { baseUrl: string; chiave: string; fetch?: Fetch };

export function intestazioni(chiave: string): Record<string, string> {
  return { Authorization: `Bearer ${chiave}`, apikey: chiave, 'Content-Type': 'application/json' };
}

/** Intestazioni di client-signup-v3: la chiave publishable solo in `apikey` (non è un JWT). */
export function intestazioniAccount(chiave: string): Record<string, string> {
  return { apikey: chiave, 'Content-Type': 'application/json' };
}

export function creaClientPrenota(configurazione: ConfigurazioneClient): ClientPrenota {
  const chiama = configurazione.fetch ?? (globalThis.fetch as unknown as Fetch);

  /** POST su un percorso del progetto (funzione o REST): stessa gestione di errori e tempo massimo. */
  async function richiesta<T>(percorso: string, corpo: object, tempoMassimoMs?: number, testate: Record<string, string> = intestazioni(configurazione.chiave)): Promise<EsitoApi<T>> {
    const controllo = tempoMassimoMs != null ? new AbortController() : null;
    const timer = controllo ? setTimeout(() => controllo.abort(), tempoMassimoMs) : null;
    let risposta: Awaited<ReturnType<Fetch>>;
    try {
      risposta = await chiama(`${configurazione.baseUrl}${percorso}`, { method: 'POST', headers: testate, body: JSON.stringify(corpo), signal: controllo?.signal });
    } catch (errore) {
      if (controllo?.signal.aborted) return { ok: false, code: 'timeout', message: `nessuna risposta da ${percorso} entro ${tempoMassimoMs} ms` };
      return { ok: false, code: 'network_error', message: errore instanceof Error ? errore.message : String(errore) };
    } finally {
      if (timer != null) clearTimeout(timer);
    }
    const json = (await risposta.json().catch(() => null)) as { code?: string; message?: string; detail?: string } | null;
    if (!risposta.ok) {
      // invalid_field arriva con `detail` (quale campo o regola è fallita).
      return { ok: false, code: json?.code ?? `http_${risposta.status}`, message: json?.message ?? json?.detail ?? risposta.statusText };
    }
    return { ok: true, data: json as T };
  }
  const funzione = <T>(nome: string, corpo: object, tempoMassimoMs?: number) => richiesta<T>(`/functions/v1/${nome}`, corpo, tempoMassimoMs);

  return {
    crea: (parametri = {}) => funzione(FUNZIONE_LEAD, { action: 'create', utm: parametri.utm ?? {}, landing_page: parametri.landing_page }),
    salvaRisposta: (token, campo, valore) => funzione(FUNZIONE_LEAD, { action: 'update', session_token: token, fields: { [campo]: valore } }),
    generaAnteprima: (token) => funzione(FUNZIONE_ANTEPRIMA, { session_token: token }, TEMPO_MASSIMO_ANTEPRIMA_MS),
    assegnaNutrizionista: (token) => funzione(FUNZIONE_LEAD, { action: 'assign_nutritionist', session_token: token }),
    orari: async (nutritionistId) => {
      const esito = await richiesta<unknown>(`/rest/v1/rpc/${FUNZIONE_ORARI}`, { p_nutritionist_id: nutritionistId });
      return esito.ok ? { ok: true, data: normalizzaOrari(esito.data) } : esito;
    },
    impostaOrario: (token, data, ora) => funzione(FUNZIONE_LEAD, { action: 'set_desired_slot', session_token: token, date: data, start_time: ora }),
    registra: (token, dati) => richiesta(`/functions/v1/${FUNZIONE_ACCOUNT}`, corpoRegistrazione(token, dati), undefined, intestazioniAccount(configurazione.chiave)),
  };
}

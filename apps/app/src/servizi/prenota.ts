// Questionario della prima prenotazione in app (nuova journey, Fase 3, lotto A): collegamento tra il flusso puro
// (src/core/prenota/flusso.ts) e il telefono.
// - Client: finché `PRENOTA_CLIENT_VERO` è falso il flusso usa il client finto (nessuna rete, nessuna scrittura) ed è
//   raggiungibile solo in sviluppo: in una build di rilascio il link del login resta il testo di oggi. Il client vero è
//   scritto (src/core/prenota/client.ts: stesse funzioni del funnel con la sola chiave pubblica) ma non viene chiamato.
// - Archivio: token del lead e copia delle risposte nel portachiavi, sotto un'unica chiave (`balanced.prenota`; con il
//   client finto `balanced.prenota.finto`, così un token finto non arriva mai al server). Sono risposte sulla salute:
//   mai nei parametri di rotta, in Sentry o in PostHog. Si cancellano su "Ricomincia", sugli errori di ciclo di vita
//   alla ripresa, dopo 30 giorni, a un accesso riuscito dal login (`svuotaPrenota`) e alla creazione dell'account.
// - Account e rientro (lotto B): client-signup-v3 con la chiave publishable nella sola intestazione `apikey`; email e
//   password restano solo nella memoria del flusso per il rientro automatico al ritorno in primo piano (accesso e reinvio
//   veri in src/servizi/accesso.ts, finti con il client finto). Entrati: con il client vero si passa dallo smistamento
//   (`/`), con il finto dalla rotta di sviluppo `/sviluppo/prenota-seguito` (schermate e hook veri, servizi finti).
// - "Serve aiuto?" e "Scrivici su WhatsApp" aprono WhatsApp fuori dall'app con il link del funnel: eccezione voluta
//   alla regola "i contatti del supporto si copiano" (decisione del 12/12/2026).
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Linking } from 'react-native';

import type { EsitoPrenota, Funzione } from '@/core/analisi/eventi';
import { creaClientPrenota, type ClientPrenota } from '@/core/prenota/client';
import { creaAccessoFinto, creaClientFinto, type ScenarioFinto } from '@/core/prenota/clientFinto';
import { creaFlussoPrenota, type ArchivioPrenota, type FlussoPrenota, type StatoPrenota } from '@/core/prenota/flusso';
import { CHIAVE_PRENOTA, serializzaCopia, type CopiaPrenota } from '@/core/prenota/ripresa';
import { creaTracciaPassi } from '@/core/prenota/traccia';
import { URL_WHATSAPP } from '@/core/prenota/testi';
import type { OrarioDisponibile } from '@/core/prenotazione/orari';
import { accedi, reinviaConferma } from '@/servizi/accesso';
import { misura, registraChiamata } from '@/servizi/analisi';
import { leggi, rimuovi, scrivi } from '@/servizi/archivio';
import { segnalaErrore } from '@/servizi/monitoraggio';

/**
 * Acceso il 13/12/2026 per la build di produzione: le build di rilascio chiamano le funzioni vere (upsert-lead-v3,
 * generate-plan-preview-v3, client-signup-v3, Auth) e il link "Clicca per prenotare una consulenza" del login c'è sempre.
 */
export const PRENOTA_CLIENT_VERO: boolean = true;
/** Il link "Clicca per prenotare una consulenza" del login esiste solo se il flusso è apribile. */
export const PRENOTA_DISPONIBILE = PRENOTA_CLIENT_VERO || __DEV__;
/**
 * Il flusso usa davvero le funzioni del server: sempre nelle build di rilascio; in sviluppo (simulatore, emulatore) resta
 * il client finto, così nessuna prova crea lead o account veri, salvo `EXPO_PUBLIC_PRENOTA_VERO_IN_SVILUPPO=1` nel `.env`
 * per un passo approvato.
 */
export const PRENOTA_SUL_SERVER: boolean = PRENOTA_CLIENT_VERO && (!__DEV__ || process.env.EXPO_PUBLIC_PRENOTA_VERO_IN_SVILUPPO === '1');

const CHIAVE_FINTA = `${CHIAVE_PRENOTA}.finto`;
/** Attese del client finto in sviluppo: abbastanza per vedere caricamenti e schermate di attesa. */
const SCENARIO_PREDEFINITO: ScenarioFinto = { ritardoMs: { tutte: 250, anteprima: 4000, assegnazione: 1200 } };

function archivioPortachiavi(chiave: string): ArchivioPrenota {
  return { leggi: () => leggi(chiave), scrivi: (valore) => scrivi(chiave, valore), rimuovi: () => rimuovi(chiave) };
}

function clientVero(): ClientPrenota {
  const baseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const chiave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!baseUrl || !chiave) throw new Error('Mancano EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  return creaClientPrenota({ baseUrl, chiave });
}

/** Solo sviluppo: scenario e punto di partenza del prossimo flusso aperto (pagina /sviluppo/prenota). */
let prova: { scenario: ScenarioFinto; copia: Omit<CopiaPrenota, 'salvatoIl' | 'token'> | null } | null = null;

/**
 * Pagina di sviluppo: il prossimo flusso usa questo scenario del client finto e, se data, parte da questa copia tenuta
 * in memoria (il portachiavi non viene toccato). `null` torna al comportamento normale.
 */
export function impostaProvaPrenota(nuova: typeof prova): void {
  if (__DEV__) prova = nuova;
}

function creaFlusso(): FlussoPrenota {
  const registra = (punto: string, codice: string) => {
    // Solo il punto e il codice del server: mai risposte, token o testi.
    // In sviluppo una riga nel registro di Metro (non un avviso: il riquadro di LogBox coprirebbe le azioni in fondo).
    if (__DEV__) console.log(`prenota · ${punto}: ${codice}`);
    else segnalaErrore(new Error(`prenota_${punto}`), { origine: 'prenota', codice });
  };
  const esito = (nome: EsitoPrenota) => misura('prenota_esito', { esito: nome });
  if (PRENOTA_SUL_SERVER) return creaFlussoPrenota({ client: conMisure(clientVero()), accesso: { accedi, reinvia: reinviaConferma }, archivio: archivioPortachiavi(CHIAVE_PRENOTA), registra, esito });
  const attendi = (ms: number) => new Promise<void>((risolvi) => setTimeout(risolvi, ms));
  if (prova) {
    let memoria = prova.copia ? serializzaCopia({ token: 'finto-prova', ...prova.copia, salvatoIl: Date.now() }) : null;
    const archivio: ArchivioPrenota = { leggi: async () => memoria, scrivi: async (valore) => void (memoria = valore), rimuovi: async () => void (memoria = null) };
    const scenario = { ...SCENARIO_PREDEFINITO, ...prova.scenario };
    return creaFlussoPrenota({ client: conMisure(creaClientFinto(scenario)), accesso: creaAccessoFinto(scenario, attendi), archivio, registra, esito });
  }
  return creaFlussoPrenota({ client: conMisure(creaClientFinto(SCENARIO_PREDEFINITO)), accesso: creaAccessoFinto(SCENARIO_PREDEFINITO, attendi), archivio: archivioPortachiavi(CHIAVE_FINTA), registra, esito });
}

/**
 * Le chiamate della prenotazione nell'analisi (`errore_chiamata`, `attesa_lunga`): solo la funzione, il codice stabile e
 * la durata a fasce. `lead` = creazione, risposte, assegnazione e orario desiderato. Restano anche in Sentry (`registra`).
 */
function conMisure(client: ClientPrenota): ClientPrenota {
  const misurata = <A extends unknown[], R extends { ok: boolean; code?: string }>(funzione: Funzione, chiama: (...argomenti: A) => Promise<R>) => {
    return async (...argomenti: A): Promise<R> => {
      const inizio = Date.now();
      const esito = await chiama(...argomenti);
      registraChiamata(funzione, inizio, esito.ok ? { tipo: 'ok' } : { tipo: 'errore', errore: { codice: esito.code ?? 'altro' } });
      return esito;
    };
  };
  return {
    crea: misurata('lead', client.crea),
    salvaRisposta: misurata('lead', client.salvaRisposta),
    generaAnteprima: misurata('anteprima', client.generaAnteprima),
    assegnaNutrizionista: misurata('lead', client.assegnaNutrizionista),
    orari: misurata('orari', client.orari),
    impostaOrario: misurata('lead', client.impostaOrario),
    registra: misurata('registrazione', client.registra),
  };
}

/** Il flusso della schermata: nasce con la schermata e alla chiusura smette di ascoltare le risposte in viaggio. */
export function usePrenota(): { stato: StatoPrenota; flusso: FlussoPrenota } {
  const [flusso] = useState(creaFlusso);
  const stato = useSyncExternalStore(flusso.ascolta, flusso.stato);
  // Evento `prenota_passo` all'arrivo su una schermata (regole in core/prenota/traccia.ts: mai i rami GLP-1 e DCA, q6 una volta).
  const [traccia] = useState(creaTracciaPassi);
  const fase = stato.fase;
  useEffect(() => {
    const passo = traccia(fase);
    if (passo) misura('prenota_passo', { passo });
  }, [fase, traccia]);
  useEffect(() => () => flusso.chiudi(), [flusso]);
  return { stato, flusso };
}

/** Cancella token e copia delle risposte dal telefono (accesso riuscito dal login; nel lotto B: account creato). */
export async function svuotaPrenota(): Promise<void> {
  await Promise.all([rimuovi(CHIAVE_PRENOTA), rimuovi(CHIAVE_FINTA)]).catch(() => {});
}

/** Apre WhatsApp del supporto (stesso link del funnel); se non si può aprire non succede nulla. */
export function apriWhatsApp(): void {
  Linking.openURL(URL_WHATSAPP).catch(() => {});
}

/** Email da precompilare nel login dopo "Accedi alla tua area personale" (email già registrata): in memoria, letta una volta. */
let emailPerIlLogin: string | null = null;
export function passaEmailAlLogin(email: string): void {
  emailPerIlLogin = email;
}
export function prendiEmailPerIlLogin(): string {
  const email = emailPerIlLogin ?? '';
  emailPerIlLogin = null;
  return email;
}

/**
 * Solo con il client finto: ciò che serve alla rotta di sviluppo che prosegue il percorso dopo "email confermata"
 * (conferma della consulenza, Stati 5, carosello, Oggi) con servizi finti. Nome, email e telefono sono quelli scritti nel
 * modulo; mai la password. Resta in memoria fino alla chiusura dell'app.
 */
export type SeguitoFinto = { nome: string; email: string; telefono: string; nutrizionista: { nome: string; foto: string | null; qualifica: string; numeroAlbo: string | null } | null; orario: OrarioDisponibile | null };
let seguitoFinto: SeguitoFinto | null = null;
export function impostaSeguitoFinto(dati: SeguitoFinto | null): void {
  if (__DEV__) seguitoFinto = dati;
}
export function seguitoFintoCorrente(): SeguitoFinto | null {
  return seguitoFinto;
}

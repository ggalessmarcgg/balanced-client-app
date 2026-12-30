// Lettura dello stato del cliente: una sola richiesta (clients per user_id con le tabelle collegate e il campo calcolato
// `stato_accesso`), all'avvio e a ogni ritorno in primo piano, mai due insieme; risultato tenuto in memoria per la
// sessione e salvato nel portachiavi per ripartire anche senza rete.
import { useSyncExternalStore } from 'react';

import { classificaErrore } from '@/core/accesso/errori';
import type { DatiAccount } from '@/core/account/account';
import { datiDaRiga, SELEZIONE_STATO, TABELLA_STATO, type RigaStato } from '@/core/stato/letture';
import { calcolaStato, type Appuntamento, type CodiceStato, type StatoCliente } from '@/core/stato/stato';
import { accessoForzato, type PercorsoForzato, type SituazioneForzata } from '@/core/stato/sviluppo';
import { segnaConnessione } from '@/servizi/connessione';
import { leggi, rimuovi, scrivi } from '@/servizi/archivio';
import { supabase } from '@/servizi/supabase';

export type EsitoStato =
  | { tipo: 'ok'; stato: StatoCliente; daCache: boolean }
  | { tipo: 'nonAutenticato' }
  | { tipo: 'rete' }
  | { tipo: 'errore'; messaggio: string };

const CHIAVE_CACHE = 'balanced.stato';
type Cache = { userId: string; riga: RigaStato | null; letto: string };

let inMemoria: StatoCliente | null = null;
let ultimaCache: Cache | null = null;
/** Lettura in corso: chi chiede intanto riceve la stessa (mai due letture insieme). */
let inCorso: Promise<EsitoStato> | null = null;
/** Cambia a ogni svuotamento: una lettura partita prima dell'uscita non rimette lo stato in memoria. */
let generazione = 0;
/** Solo in sviluppo: situazione forzata al posto di quella letta (pagina /sviluppo/situazione). */
let forzata: SituazioneForzata | null = null;
/** Solo in sviluppo: `stato_percorso` forzato (undefined = quello letto). */
let percorsoForzato: PercorsoForzato | undefined;
/** Lo stato in memoria viene dall'ultima lettura riuscita sul server (falso: copia salvata, senza rete). */
let dalServer = false;

const ascoltatori = new Set<() => void>();

/**
 * Mette lo stato in memoria e avvisa chi lo osserva, solo se è cambiato davvero (una rilettura identica tiene lo stesso
 * oggetto: nessun nuovo disegno delle schermate).
 */
function memorizza(stato: StatoCliente | null): StatoCliente | null {
  if (stato !== null && inMemoria !== null && JSON.stringify(stato) === JSON.stringify(inMemoria)) return inMemoria;
  if (stato === inMemoria) return inMemoria;
  inMemoria = stato;
  ascoltatori.forEach((a) => a());
  return inMemoria;
}

function osserva(ascoltatore: () => void): () => void {
  ascoltatori.add(ascoltatore);
  return () => ascoltatori.delete(ascoltatore);
}

/** Stato già letto in questa sessione dell'app (null se non ancora letto o dopo l'uscita). */
/** La situazione dell'ultima riga letta dal database (`stato_accesso.situazione`), per l'analisi; null se non c'è. */
export function situazioneLetta(): string | null {
  if (__DEV__ && forzata && forzata !== 'riga_assente') return forzata;
  const situazione = ultimaCache?.riga?.stato_accesso?.situazione;
  return typeof situazione === 'string' ? situazione : null;
}

export function statoCorrente(): StatoCliente | null {
  return inMemoria;
}

/**
 * Come `statoCorrente`, ma la schermata si ridisegna quando lo stato cambia (rilettura al ritorno in primo piano): per
 * ciò che mostra dati dello stato, come il promemoria della consulenza in Oggi.
 */
export function useStatoCliente(): StatoCliente | null {
  return useSyncExternalStore(osserva, statoCorrente, statoCorrente);
}

/**
 * Vero se lo stato in memoria è stato appena letto dal server e non viene dalla copia salvata: il pannello "Bello
 * rivederti" vale solo così.
 */
export function statoDalServer(): boolean {
  return inMemoria !== null && dalServer;
}

export function svuotaStatoInMemoria(): void {
  memorizza(null);
  dalServer = false;
  ultimaCache = null;
  generazione += 1;
}

export async function svuotaCacheStato(): Promise<void> {
  svuotaStatoInMemoria();
  await rimuovi(CHIAVE_CACHE);
}

/** Solo in sviluppo: forza la situazione delle prossime letture (null la toglie). Nelle versioni per i clienti non fa nulla. */
export function forzaSituazione(situazione: SituazioneForzata | null): void {
  if (__DEV__) forzata = situazione;
}

export function situazioneForzata(): SituazioneForzata | null {
  return __DEV__ ? forzata : null;
}

/** Solo in sviluppo: forza `stato_percorso` nelle prossime letture (undefined lo toglie). Nelle versioni per i clienti non fa nulla. */
export function forzaPercorso(percorso: PercorsoForzato | undefined): void {
  if (__DEV__) percorsoForzato = percorso;
}

export function percorsoForzatoCorrente(): PercorsoForzato | undefined {
  return __DEV__ ? percorsoForzato : undefined;
}

/** Stato dalla riga letta o salvata; in sviluppo con la situazione forzata (la copia salvata resta quella vera). */
function statoDi(letta: RigaStato | null): StatoCliente {
  const riga = __DEV__ && letta && percorsoForzato !== undefined ? { ...letta, stato_percorso: percorsoForzato } : letta;
  if (!__DEV__ || !forzata) return calcolaStato(datiDaRiga(riga));
  if (forzata === 'riga_assente' || !riga) return calcolaStato(datiDaRiga(null));
  return calcolaStato(datiDaRiga({ ...riga, stato_accesso: accessoForzato(forzata, riga.stato_accesso, new Date()) }));
}

/**
 * Dopo una scrittura dell'Account andata a buon fine (promemoria): aggiorna il profilo in memoria e la riga salvata,
 * così la schermata mostra il valore nuovo anche senza rileggere lo stato.
 */
export function aggiornaAccountInMemoria(modifica: Partial<DatiAccount>, colonne: Record<string, boolean | string | null>): void {
  if (inMemoria && 'profilo' in inMemoria) {
    memorizza({ ...inMemoria, profilo: { ...inMemoria.profilo, account: { ...inMemoria.profilo.account, ...modifica } } });
  }
  if (ultimaCache?.riga) {
    ultimaCache = { ...ultimaCache, riga: { ...ultimaCache.riga, ...colonne } };
    scrivi(CHIAVE_CACHE, JSON.stringify(ultimaCache)).catch(() => {});
  }
}

/**
 * Dopo `confirmed` (step 12): lo stato in memoria diventa G con l'appuntamento appena creato, così la rotta
 * /stato/consulenza-confermata mostra la schermata di conferma. G non si salva nel portachiavi: "Torna alla home"
 * rilegge lo stato dal server (consulenza in programma) e porta all'app completa.
 */
export function impostaStatoConfermato(appuntamento: Appuntamento): boolean {
  if (!inMemoria || !('profilo' in inMemoria)) return false;
  memorizza({ codice: 'G', profilo: inMemoria.profilo, appuntamento });
  return true;
}

/**
 * Copia salvata per questo utente. Le copie di prima della nuova journey (senza `stato_accesso`) non si usano: lo stato
 * non si ricalcola sul telefono, quindi senza rete vale solo l'ultimo stato ricevuto dal database.
 */
async function cacheDi(userId: string): Promise<RigaStato | null | undefined> {
  try {
    const testo = await leggi(CHIAVE_CACHE);
    if (!testo) return undefined;
    const cache = JSON.parse(testo) as Cache;
    if (cache.userId !== userId) return undefined;
    return cache.riga === null || cache.riga.stato_accesso ? cache.riga : undefined;
  } catch {
    return undefined;
  }
}

async function leggiDalServer(): Promise<EsitoStato> {
  const partenza = generazione;
  const { data: sessione, error: erroreSessione } = await supabase.auth.getSession();
  if (erroreSessione) return { tipo: 'errore', messaggio: erroreSessione.message };
  const userId = sessione.session?.user.id;
  if (!userId) return { tipo: 'nonAutenticato' };

  const { data, error } = await supabase.from(TABELLA_STATO).select(SELEZIONE_STATO).eq('user_id', userId).maybeSingle<RigaStato>();
  if (error) {
    const tipo = classificaErrore(error);
    const rete = tipo === 'rete' || error.code === '' || /network|fetch/i.test(error.message);
    if (rete) {
      segnaConnessione(true);
      // Senza rete: l'ultimo stato ricevuto, così com'è (nessun ricalcolo con l'ora corrente).
      const salvata = await cacheDi(userId);
      if (salvata !== undefined) {
        const letto = statoDi(salvata);
        if (partenza !== generazione) return { tipo: 'ok', stato: letto, daCache: true };
        ultimaCache = { userId, riga: salvata, letto: new Date().toISOString() };
        dalServer = false;
        return { tipo: 'ok', stato: memorizza(letto) ?? letto, daCache: true };
      }
      return { tipo: 'rete' };
    }
    return { tipo: 'errore', messaggio: error.message };
  }

  segnaConnessione(false);
  const letto = statoDi(data);
  if (partenza !== generazione) return { tipo: 'ok', stato: letto, daCache: false };
  const cache: Cache = { userId, riga: data, letto: new Date().toISOString() };
  ultimaCache = cache;
  dalServer = true;
  scrivi(CHIAVE_CACHE, JSON.stringify(cache)).catch(() => {});
  return { tipo: 'ok', stato: memorizza(letto) ?? letto, daCache: false };
}

/**
 * Legge lo stato. `forza` ignora la copia in memoria (ma non la rete: se manca, usa la cache salvata).
 * Senza sessione → nonAutenticato. Errore di rete senza cache → rete. Altro errore → errore.
 * Una sola lettura alla volta: se ce n'è una in corso, si attende quella.
 */
export function leggiStato({ forza = false } = {}): Promise<EsitoStato> {
  if (inMemoria && !forza) return Promise.resolve({ tipo: 'ok', stato: inMemoria, daCache: false });
  if (!inCorso) {
    inCorso = leggiDalServer().finally(() => {
      inCorso = null;
    });
  }
  return inCorso;
}

/**
 * Dopo una condivisione riuscita del diario (scritta o da Racconta): rilettura forzata, perché lo stato del percorso lo
 * calcola il database e cambia con la condivisione. Se una lettura era già in corso (partita prima della scrittura) si
 * aspetta che finisca e se ne fa una nuova: quella vecchia potrebbe non vedere ancora la giornata condivisa.
 */
export async function rileggiStatoDopoCondivisione(): Promise<EsitoStato> {
  if (inCorso) await inCorso.catch(() => {});
  return leggiStato({ forza: true });
}

/**
 * Ritorno in primo piano: rilegge lo stato e restituisce il codice nuovo solo se è cambiato (null = nessuna navigazione).
 * Non parte senza uno stato già letto (login, avvio ancora in corso: ci pensa la lettura di avvio) né sulla schermata
 * della consulenza appena confermata (G vive solo in memoria: "Torna alla home" rilegge lo stato).
 */
export async function rileggiStatoInPrimoPiano(): Promise<CodiceStato | null> {
  const prima = inMemoria;
  if (!prima || prima.codice === 'G') return null;
  const esito = await leggiStato({ forza: true });
  if (esito.tipo !== 'ok' || inMemoria !== esito.stato) return null;
  return esito.stato.codice !== prima.codice ? esito.stato.codice : null;
}

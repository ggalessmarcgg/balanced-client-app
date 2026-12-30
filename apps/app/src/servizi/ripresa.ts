// Pannello "Bello rivederti" (esperimento "Non fermarsi", 30/12/2026). Regole pure in src/core/percorso/percorso.ts.
// Il giorno della ripresa lo decide il database (`stato_percorso.ripresa_il`); qui si tiene la ripresa che aspetta di
// essere mostrata (memoria di sessione) e il giorno dell'ultima già mostrata (portachiavi, una chiave per cliente come
// i tutorial: resta dopo "Esci"). Nessuna scrittura sul database.
//
// Due momenti, entrambi con uno stato appena letto dal server e mai con la copia salvata:
// 1. subito dopo la condivisione che chiude la pausa (`dopoCondivisione`: rilettura forzata, al massimo 2 secondi);
// 2. alla prima apertura di Oggi o al primo rientro in primo piano (`useMomentiRipresa`), per la bozza partita da sola
//    alle 23:50 e per la rilettura arrivata tardi.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  ATTESA_RILETTURA_MS,
  chiaveRipresa,
  ripresaDaMostrare,
  seguitoCondivisione,
  ultimaRipresaDa,
  type Percorso,
  type RiletturaDopoCondivisione,
  type SeguitoCondivisione,
} from '@/core/percorso/percorso';
import type { StatoCliente } from '@/core/stato/stato';
import { leggi, rimuovi, scrivi } from '@/servizi/archivio';
import { leggiStato, rileggiStatoDopoCondivisione, statoCorrente, statoDalServer, type EsitoStato } from '@/servizi/statoCliente';

/** Ripresa che aspetta il pannello: il cliente e il giorno. Una sola alla volta. */
let inSospeso: { clientId: string; data: string } | null = null;
const ascoltatori = new Set<() => void>();

function imposta(nuovo: { clientId: string; data: string } | null): void {
  if (nuovo?.clientId === inSospeso?.clientId && nuovo?.data === inSospeso?.data) return;
  inSospeso = nuovo;
  ascoltatori.forEach((a) => a());
}

function osserva(ascoltatore: () => void): () => void {
  ascoltatori.add(ascoltatore);
  return () => ascoltatori.delete(ascoltatore);
}

/** Il giorno della ripresa che aspetta il pannello per questo cliente (null = nessuna). */
export function useRipresaInSospeso(clientId: string): string | null {
  const leggiSospeso = () => (inSospeso?.clientId === clientId ? inSospeso.data : null);
  return useSyncExternalStore(osserva, leggiSospeso, leggiSospeso);
}

async function ultimaMostrata(clientId: string): Promise<string | null> {
  try {
    return ultimaRipresaDa(await leggi(chiaveRipresa(clientId)));
  } catch {
    return null;
  }
}

/** Il pannello è comparso: quel giorno non si mostra più a questo cliente. */
export function segnaRipresaMostrata(clientId: string, data: string): void {
  scrivi(chiaveRipresa(clientId), data).catch(() => {});
}

/** "Chiudi", velo o gesto: il pannello sparisce e i tutorial di Oggi possono comparire. */
export function chiudiRipresa(): void {
  imposta(null);
}

/** All'uscita: nessuna ripresa in attesa passa all'account successivo (il "già mostrato" nel portachiavi resta). */
export function svuotaRipresa(): void {
  imposta(null);
}

/** Solo per le pagine di sviluppo: il cliente torna a "nessuna ripresa mostrata". */
export async function azzeraRipresa(clientId: string): Promise<void> {
  if (inSospeso?.clientId === clientId) imposta(null);
  await rimuovi(chiaveRipresa(clientId)).catch(() => {});
}

/**
 * Mette in attesa il pannello se lo stato del percorso porta una ripresa non ancora mostrata. `daServer` falso (copia
 * salvata) non propone mai nulla. Restituisce il giorno proposto, o null.
 */
export async function proponiRipresa(clientId: string, percorso: Percorso | null | undefined, daServer: boolean): Promise<string | null> {
  if (!daServer || !percorso?.ripresaIl) return null;
  const data = ripresaDaMostrare({ ripresaIl: percorso.ripresaIl, ultimaMostrata: await ultimaMostrata(clientId), daServer });
  if (data) imposta({ clientId, data });
  return data;
}

function percorsoDi(stato: StatoCliente, clientId: string): Percorso | null {
  return 'profilo' in stato && stato.profilo.clientId === clientId ? (stato.profilo.percorso ?? null) : null;
}

function riletturaDa(esito: EsitoStato | null, clientId: string): RiletturaDopoCondivisione {
  if (!esito || esito.tipo !== 'ok' || esito.daCache) return { tipo: 'fallita' };
  return { tipo: 'riuscita', ripresaIl: percorsoDi(esito.stato, clientId)?.ripresaIl ?? null };
}

/**
 * Dopo una condivisione riuscita, scritta o da Racconta: rilegge lo stato in modo forzato e dice che cosa mostrare, il
 * pannello (messo in attesa: lo apre Oggi) oppure la Notifica breve di conferma, mai insieme. Se la rilettura fallisce
 * o supera i 2 secondi vale la Notifica breve: la rilettura prosegue e il pannello comparirà al rientro successivo.
 * `rileggi` si sostituisce solo nelle pagine di sviluppo.
 */
export async function dopoCondivisione(clientId: string, rileggi: () => Promise<EsitoStato> = rileggiStatoDopoCondivisione): Promise<SeguitoCondivisione> {
  let scadenza: ReturnType<typeof setTimeout> | undefined;
  const scaduta = new Promise<RiletturaDopoCondivisione>((risolvi) => {
    scadenza = setTimeout(() => risolvi({ tipo: 'scaduta' }), ATTESA_RILETTURA_MS);
  });
  const letta = rileggi().then(
    (esito) => riletturaDa(esito, clientId),
    (): RiletturaDopoCondivisione => ({ tipo: 'fallita' }),
  );
  const rilettura = await Promise.race([letta, scaduta]);
  clearTimeout(scadenza);
  const seguito = seguitoCondivisione(rilettura, await ultimaMostrata(clientId));
  if (seguito.tipo === 'pannello') imposta({ clientId, data: seguito.ripresa });
  return seguito;
}

/**
 * Da montare in Oggi: propone il pannello all'apertura (se lo stato in memoria viene dal server) e a ogni ritorno in
 * primo piano, con lo stato riletto. La rilettura è la stessa del layout radice (`leggiStato` condivide quella in
 * corso): nessuna richiesta in più.
 */
export function useMomentiRipresa(clientId: string): void {
  useEffect(() => {
    let attivo = true;
    const stato = statoCorrente();
    if (stato && statoDalServer()) void proponiRipresa(clientId, percorsoDi(stato, clientId), true);
    const sub = AppState.addEventListener('change', (fase: AppStateStatus) => {
      if (fase !== 'active') return;
      leggiStato({ forza: true })
        .then((esito) => {
          if (attivo && esito.tipo === 'ok' && !esito.daCache) void proponiRipresa(clientId, percorsoDi(esito.stato, clientId), true);
        })
        .catch(() => {});
    });
    return () => {
      attivo = false;
      sub.remove();
    };
  }, [clientId]);
}

/**
 * Pannello della ripresa per Oggi: `ripresa` è il giorno in attesa (finché c'è, niente tutorial); `puoAprirsi` dice se
 * le condizioni della pagina lo permettono adesso. Alla prima comparsa il giorno si salva come mostrato; da lì il
 * pannello resta aperto finché il cliente non lo chiude, e se Oggi viene smontata mentre è aperto non ricompare.
 */
export function usePannelloRipresa(clientId: string, puoAprirsi: (ripresa: string | null) => boolean): { ripresa: string | null; aperto: boolean; chiudi: () => void } {
  const ripresa = useRipresaInSospeso(clientId);
  const [comparsa, setComparsa] = useState<string | null>(null);
  const aperto = ripresa !== null && (comparsa === ripresa || puoAprirsi(ripresa));
  // Stato derivato in render: una volta comparso per questo giorno resta aperto anche se le condizioni cambiano.
  if (aperto && comparsa !== ripresa) setComparsa(ripresa);
  const mostrata = useRef(false);
  useEffect(() => {
    if (!aperto || !ripresa) return;
    mostrata.current = true;
    segnaRipresaMostrata(clientId, ripresa);
  }, [aperto, ripresa, clientId]);
  useEffect(
    () => () => {
      if (mostrata.current) chiudiRipresa();
    },
    [],
  );
  return { ripresa, aperto, chiudi: useCallback(() => chiudiRipresa(), []) };
}

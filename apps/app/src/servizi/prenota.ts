// Questionario della prima prenotazione in app (nuova journey, Fase 3, lotto A): collegamento tra il flusso puro
// (src/core/prenota/flusso.ts) e il telefono.
// - Client: finché `PRENOTA_CLIENT_VERO` è falso il flusso usa il client finto (nessuna rete, nessuna scrittura) ed è
//   raggiungibile solo in sviluppo: in una build di rilascio il link del login resta il testo di oggi. Il client vero è
//   scritto (src/core/prenota/client.ts: stesse funzioni del funnel con la sola chiave pubblica) ma non viene chiamato.
// - Archivio: token del lead e copia delle risposte nel portachiavi, sotto un'unica chiave (`balanced.prenota`; con il
//   client finto `balanced.prenota.finto`, così un token finto non arriva mai al server). Sono risposte sulla salute:
//   mai nei parametri di rotta, in Sentry o in PostHog. Si cancellano su "Ricomincia", sugli errori di ciclo di vita
//   alla ripresa, dopo 30 giorni e a un accesso riuscito dal login (`svuotaPrenota`).
// - "Serve aiuto?" e "Scrivici su WhatsApp" aprono WhatsApp fuori dall'app con il link del funnel: eccezione voluta
//   alla regola "i contatti del supporto si copiano" (decisione del 12/12/2026).
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Linking } from 'react-native';

import { creaClientPrenota, type ClientPrenota } from '@/core/prenota/client';
import { creaClientFinto, type ScenarioFinto } from '@/core/prenota/clientFinto';
import { creaFlussoPrenota, type ArchivioPrenota, type FlussoPrenota, type StatoPrenota } from '@/core/prenota/flusso';
import { CHIAVE_PRENOTA, serializzaCopia, type CopiaPrenota } from '@/core/prenota/ripresa';
import { URL_WHATSAPP } from '@/core/prenota/testi';
import { leggi, rimuovi, scrivi } from '@/servizi/archivio';
import { segnalaErrore } from '@/servizi/monitoraggio';

/** Falso finché il flusso non è completo (lotto B: account e conferma). Con falso nessuna funzione reale viene chiamata. */
export const PRENOTA_CLIENT_VERO: boolean = false;
/** Il link "Clicca per prenotare una consulenza" del login esiste solo se il flusso è apribile. */
export const PRENOTA_DISPONIBILE = PRENOTA_CLIENT_VERO || __DEV__;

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
  if (PRENOTA_CLIENT_VERO) return creaFlussoPrenota({ client: clientVero(), archivio: archivioPortachiavi(CHIAVE_PRENOTA), registra });
  if (prova) {
    let memoria = prova.copia ? serializzaCopia({ token: 'finto-prova', ...prova.copia, salvatoIl: Date.now() }) : null;
    const archivio: ArchivioPrenota = { leggi: async () => memoria, scrivi: async (valore) => void (memoria = valore), rimuovi: async () => void (memoria = null) };
    return creaFlussoPrenota({ client: creaClientFinto({ ...SCENARIO_PREDEFINITO, ...prova.scenario }), archivio, registra });
  }
  return creaFlussoPrenota({ client: creaClientFinto(SCENARIO_PREDEFINITO), archivio: archivioPortachiavi(CHIAVE_FINTA), registra });
}

/** Il flusso della schermata: nasce con la schermata e alla chiusura smette di ascoltare le risposte in viaggio. */
export function usePrenota(): { stato: StatoPrenota; flusso: FlussoPrenota } {
  const [flusso] = useState(creaFlusso);
  const stato = useSyncExternalStore(flusso.ascolta, flusso.stato);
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

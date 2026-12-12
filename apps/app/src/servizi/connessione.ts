// Ultimo esito di rete noto all'app: lo aggiornano le letture che già si fanno (stato del cliente all'avvio e a ogni
// ritorno in primo piano, diario di oggi, revisioni). Nessuna chiamata in più e nessun ascolto della rete: senza rete
// l'app mostra i dati salvati e le schermate dell'app completa mettono in cima l'Avviso connessione (Figma 563:4517).
import { useSyncExternalStore } from 'react';

let senzaRete = false;
const ascoltatori = new Set<() => void>();

/** `true` quando una lettura è fallita per la rete (dati dalla copia salvata), `false` quando è riuscita. */
export function segnaConnessione(assente: boolean): void {
  if (senzaRete === assente) return;
  senzaRete = assente;
  for (const avvisa of ascoltatori) avvisa();
}

function ascolta(avvisa: () => void): () => void {
  ascoltatori.add(avvisa);
  return () => void ascoltatori.delete(avvisa);
}

/** L'ultima lettura è fallita per la rete: le schermate mostrano l'Avviso connessione sopra i dati salvati. */
export function useSenzaRete(): boolean {
  return useSyncExternalStore(ascolta, () => senzaRete);
}

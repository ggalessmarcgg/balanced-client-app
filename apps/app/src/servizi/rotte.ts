// Rotta dell'app per ogni stato del cliente (mappa dell'app → file in app/).
import type { CodiceStato } from '@/core/stato/stato';

export const ROTTA_PER_STATO = {
  A: '/accesso',
  B: '/accesso',
  C: '/stato/prenotazione',
  D: '/stato/prenotazione',
  // Consulenza in programma: app completa come l'abbonato (nuova journey).
  F: '/abbonato',
  G: '/stato/consulenza-confermata',
  H: '/stato/percorso-non-attivo',
  I: '/stato/consulenza-non-svolta',
  J: '/abbonato',
  K: '/stato/percorso-concluso',
  L: '/stato/account-non-collegato',
  M: '/stato/consulenza-annullata',
  // Situazione che questa versione non conosce: app completa se il database la dichiara, altrimenti supporto.
  N: '/abbonato',
  O: '/stato/situazione-non-riconosciuta',
} as const satisfies Record<CodiceStato, string>;

export function rottaPerStato(codice: CodiceStato): (typeof ROTTA_PER_STATO)[CodiceStato] {
  return ROTTA_PER_STATO[codice];
}

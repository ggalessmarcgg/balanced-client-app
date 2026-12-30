// Solo per le versioni di sviluppo: situazione forzata al posto di quella letta dal database, per vedere ogni stato sul
// simulatore senza scrivere dati. La riga del cliente resta quella vera; cambia solo il campo `stato_accesso`.
import { CODICE_PER_SITUAZIONE, type Situazione, type StatoAccessoRiga } from './stato.ts';

/**
 * `riga_assente` simula l'account senza riga in clients (stato L); le due `sconosciuta_*` una situazione che questa
 * versione dell'app non conosce, con `app_completa` vero (stato N) o falso (stato O).
 */
export type SituazioneForzata = Situazione | 'sconosciuta_app_completa' | 'sconosciuta_bloccata' | 'riga_assente';
/** Nome di situazione che l'app non conosce (solo per le prove). */
const SITUAZIONE_DI_PROVA = 'situazione_di_prova_non_riconosciuta';

export const SITUAZIONI_FORZABILI: SituazioneForzata[] = [...(Object.keys(CODICE_PER_SITUAZIONE) as Situazione[]), 'sconosciuta_app_completa', 'sconosciuta_bloccata', 'riga_assente'];

const GIORNO_MS = 86_400_000;

/**
 * `stato_accesso` con la situazione forzata. Per la consulenza in programma senza una consulenza vera ancora da svolgere
 * se ne aggiunge una finta, domani alla stessa ora (solo in memoria), così le schermate hanno una data da mostrare.
 */
export function accessoForzato(situazione: Exclude<SituazioneForzata, 'riga_assente'>, letto: StatoAccessoRiga | null | undefined, adesso: Date): StatoAccessoRiga {
  const consulenza = letto?.consulenza ?? null;
  if (situazione === 'sconosciuta_app_completa' || situazione === 'sconosciuta_bloccata') {
    return { situazione: SITUAZIONE_DI_PROVA, app_completa: situazione === 'sconosciuta_app_completa', consulenza, calcolata_il: adesso.toISOString() };
  }
  if (situazione !== 'consulenza_in_programma') {
    return { situazione, app_completa: situazione === 'abbonato', consulenza, calcolata_il: adesso.toISOString() };
  }
  const inizio = new Date(adesso.getTime() + GIORNO_MS);
  const fine = new Date(inizio.getTime() + GIORNO_MS / 24);
  const ora = (d: Date) => `${d.toISOString().slice(11, 16)}:00`;
  return {
    situazione,
    app_completa: true,
    consulenza:
      consulenza?.stato === 'scheduled' && new Date(consulenza.inizio).getTime() > adesso.getTime()
        ? consulenza
        : { id: 'consulenza-di-sviluppo', data: inizio.toISOString().slice(0, 10), ora_inizio: ora(inizio), ora_fine: ora(fine), inizio: inizio.toISOString(), fine: fine.toISOString(), stato: 'scheduled', link: null, annullata_il: null },
    calcolata_il: adesso.toISOString(),
  };
}

/**
 * Solo per le prove: `stato_percorso` forzato al posto di quello letto (card di Oggi e giorno della ripresa degli
 * esperimenti sulla condivisione). `null` come valore forza "nessun percorso", cioè il comportamento di prima.
 */
export type PercorsoForzato = { card: string | null; ripresa_il: string | null } | null;

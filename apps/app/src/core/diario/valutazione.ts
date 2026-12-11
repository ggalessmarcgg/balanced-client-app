// Valutazione della giornata da parte della nutrizionista: daily_submissions.review_status (CHECK positive |
// needs_review | null, scritto dal CRM). L'app la legge soltanto, nelle letture già esistenti della settimana e dei
// mesi dello storico: positive → approvata (verde), needs_review → da rivedere (senape), null → in attesa (bianco).
// Una giornata condivisa fuori dal percorso (status outside_path) si vede come una condivisa non ancora valutata
// (cerchio bianco), qualunque cosa porti review_status: non entra in revisioni né nel CRM e non fa comparire la legenda.
import { fuoriPercorso } from './letture.ts';

export type Valutazione = 'approvata' | 'daRivedere' | 'inAttesa';

export type RigaConValutazione = { review_status: string | null };

/** Valutazione di una giornata condivisa: quella della nutrizionista, sempre "in attesa" se è fuori dal percorso. */
export function valutazioneGiornata(riga: { status: string; review_status: string | null }): Valutazione {
  return fuoriPercorso(riga.status) ? 'inAttesa' : valutazioneDi(riga.review_status);
}

export function valutazioneDi(review_status: string | null | undefined): Valutazione {
  if (review_status === 'positive') return 'approvata';
  if (review_status === 'needs_review') return 'daRivedere';
  return 'inAttesa';
}

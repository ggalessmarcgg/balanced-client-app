// Evento `stato_mostrato` (piano di traccia del 12/12/2026): una volta per apertura di una schermata di stato bloccata,
// con la sola situazione (elenco chiuso). La situazione viene dall'ultima riga letta dal database: serve a distinguere i
// due casi che condividono una schermata (I: non svolta / annullata tardi; K: percorso concluso / ex abbonato).
import { useEffect } from 'react';

import { situazioneMostrata } from '@/core/analisi/eventi';
import type { CodiceStato } from '@/core/stato/stato';
import { misura } from '@/servizi/analisi';
import { situazioneLetta } from '@/servizi/statoCliente';

export function useStatoMostrato(codice: CodiceStato | null | undefined): void {
  useEffect(() => {
    if (!codice) return;
    const situazione = situazioneMostrata(codice, situazioneLetta());
    if (situazione) misura('stato_mostrato', { situazione });
  }, [codice]);
}

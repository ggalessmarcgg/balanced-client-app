import { Redirect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { statoCorrente } from '@/servizi/statoCliente';
import { useAzioniStato } from '@/servizi/useAzioniStato';
import { usePrenotazione, type StatoPrenotazione } from '@/servizi/usePrenotazione';
import { useStatoMostrato } from '@/servizi/useStatoMostrato';
import { FlussoRiprenotazione } from '@/ui/prenotazione/FlussoRiprenotazione';

/**
 * Situazione M (consulenza annullata con preavviso), nuova journey Fase 4a: riprenotazione gratuita con la nutrizionista
 * della scheda cliente. Stessi orari e stesso pannello degli stati C e D; prenota `rebook_free_appointment`, solo da
 * "Conferma la consulenza". Dopo la conferma: Stati 5, poi lo smistamento (lo stato diventa F da solo).
 */
export default function Rotta() {
  const stato = statoCorrente();
  if (!stato || stato.codice !== 'M') return <Redirect href="/" />;
  return <Riprenotazione stato={stato} />;
}

function Riprenotazione({ stato }: { stato: Extract<StatoPrenotazione, { codice: 'M' }> }) {
  const router = useRouter();
  const azioni = useAzioniStato();
  const prenotazione = usePrenotazione(stato);
  useStatoMostrato(stato.codice);
  const onMenu = useCallback(() => router.push('/menu'), [router]);
  return <FlussoRiprenotazione profilo={stato.profilo} prenotazione={prenotazione} onMenu={onMenu} {...azioni} />;
}

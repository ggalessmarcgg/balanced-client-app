import { Redirect } from 'expo-router';

import { apriWhatsApp } from '@/servizi/prenota';
import { statoCorrente } from '@/servizi/statoCliente';
import { useAzioniStato } from '@/servizi/useAzioniStato';
import { useRiprenotazioneLink, type StatoRiprenotaLink } from '@/servizi/useRiprenotazioneLink';
import { useStatoMostrato } from '@/servizi/useStatoMostrato';
import { FlussoRiprenotazioneLink } from '@/ui/prenotazione/FlussoRiprenotazioneLink';

/**
 * Situazioni `consulenza_non_svolta` e `annullata_tardi` (stato I), nuova journey Fase 4b: Journey · 6 con "Riprenota la
 * consulenza" → pannello degli orari → richiesta del link per email → Journey · 11. Nessuna scrittura sul database.
 */
export default function Rotta() {
  const stato = statoCorrente();
  if (!stato || stato.codice !== 'I') return <Redirect href="/" />;
  return <Riprenotazione stato={stato} />;
}

function Riprenotazione({ stato }: { stato: StatoRiprenotaLink }) {
  const azioni = useAzioniStato();
  const riprenota = useRiprenotazioneLink(stato);
  useStatoMostrato(stato.codice);
  // Finché la card salvata non è letta non si mostra nulla: Journey · 6 non lampeggia prima di Journey · 11.
  if (!riprenota.pronta) return null;
  return <FlussoRiprenotazioneLink codice={stato.codice} profilo={stato.profilo} riprenota={riprenota} onWhatsApp={apriWhatsApp} {...azioni} />;
}

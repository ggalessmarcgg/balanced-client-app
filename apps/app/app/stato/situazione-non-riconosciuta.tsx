import { Redirect } from 'expo-router';

import { statoCorrente } from '@/servizi/statoCliente';
import { useAzioniStato } from '@/servizi/useAzioniStato';
import { useStatoMostrato } from '@/servizi/useStatoMostrato';
import { SchermataSituazioneNonRiconosciuta } from '@/ui/schermate/SchermateStato';

export default function Rotta() {
  const stato = statoCorrente();
  const azioni = useAzioniStato();
  useStatoMostrato(stato?.codice === 'O' ? stato.codice : null);
  if (!stato || !(stato.codice === 'O')) return <Redirect href="/" />;
  return <SchermataSituazioneNonRiconosciuta profilo={stato.profilo} {...azioni} />;
}

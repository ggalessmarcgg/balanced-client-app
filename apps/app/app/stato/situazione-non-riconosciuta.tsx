import { Redirect } from 'expo-router';

import { statoCorrente } from '@/servizi/statoCliente';
import { useAzioniStato } from '@/servizi/useAzioniStato';
import { SchermataSituazioneNonRiconosciuta } from '@/ui/schermate/SchermateStato';

export default function Rotta() {
  const stato = statoCorrente();
  const azioni = useAzioniStato();
  if (!stato || !(stato.codice === 'O')) return <Redirect href="/" />;
  return <SchermataSituazioneNonRiconosciuta profilo={stato.profilo} {...azioni} />;
}

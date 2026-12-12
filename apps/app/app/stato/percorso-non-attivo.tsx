import { Redirect } from 'expo-router';

import { statoCorrente } from '@/servizi/statoCliente';
import { useAzioniStato } from '@/servizi/useAzioniStato';
import { useStatoMostrato } from '@/servizi/useStatoMostrato';
import { SchermataPercorsoNonAttivo } from '@/ui/schermate/SchermateStato';

export default function Rotta() {
  const stato = statoCorrente();
  const azioni = useAzioniStato();
  useStatoMostrato(stato?.codice === 'H' ? stato.codice : null);
  if (!stato || !(stato.codice === 'H')) return <Redirect href="/" />;
  return <SchermataPercorsoNonAttivo profilo={stato.profilo} {...azioni} />;
}

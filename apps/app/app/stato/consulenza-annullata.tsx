import { Redirect } from 'expo-router';

import { statoCorrente } from '@/servizi/statoCliente';
import { useAzioniStato } from '@/servizi/useAzioniStato';
import { SchermataConsulenzaAnnullata } from '@/ui/schermate/SchermateStato';

export default function Rotta() {
  const stato = statoCorrente();
  const azioni = useAzioniStato();
  if (!stato || !(stato.codice === 'M')) return <Redirect href="/" />;
  return <SchermataConsulenzaAnnullata profilo={stato.profilo} {...azioni} />;
}

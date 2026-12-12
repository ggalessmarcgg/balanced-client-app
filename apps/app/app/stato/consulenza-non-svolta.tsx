import { Redirect } from 'expo-router';

import { statoCorrente } from '@/servizi/statoCliente';
import { useAzioniStato } from '@/servizi/useAzioniStato';
import { useStatoMostrato } from '@/servizi/useStatoMostrato';
import { SchermataConsulenzaNonSvolta } from '@/ui/schermate/SchermateStato';

export default function Rotta() {
  const stato = statoCorrente();
  const azioni = useAzioniStato();
  useStatoMostrato(stato?.codice === 'I' ? stato.codice : null);
  if (!stato || !(stato.codice === 'I')) return <Redirect href="/" />;
  return <SchermataConsulenzaNonSvolta profilo={stato.profilo} {...azioni} />;
}

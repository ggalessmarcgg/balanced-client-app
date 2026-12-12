import { Redirect } from 'expo-router';

import { statoCorrente } from '@/servizi/statoCliente';
import { useAzioniStato } from '@/servizi/useAzioniStato';
import { useStatoMostrato } from '@/servizi/useStatoMostrato';
import { SchermataAccountNonCollegato } from '@/ui/schermate/SchermateStato';

export default function Rotta() {
  const stato = statoCorrente();
  const azioni = useAzioniStato();
  useStatoMostrato(stato?.codice === 'L' ? stato.codice : null);
  if (!stato || !(stato.codice === 'L')) return <Redirect href="/" />;
  return <SchermataAccountNonCollegato onEsci={azioni.onEsci} onEmailSupporto={azioni.onEmailSupporto} onTelefonoSupporto={azioni.onTelefonoSupporto} sovrapposti={azioni.sovrapposti} />;
}

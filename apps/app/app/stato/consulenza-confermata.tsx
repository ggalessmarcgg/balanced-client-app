import { Redirect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { statoCorrente } from '@/servizi/statoCliente';
import { SchermataConsulenzaConfermata } from '@/ui/schermate/SchermataConsulenzaConfermata';

/**
 * Stato G (consulenza appena confermata nell'app, step 12): vive solo in memoria. "Torna alla home" rilegge lo stato
 * (consulenza in programma) e porta all'app completa.
 */
export default function Rotta() {
  const stato = statoCorrente();
  const router = useRouter();
  const tornaAllaHome = useCallback(() => router.replace('/'), [router]);
  if (stato?.codice !== 'G') return <Redirect href="/" />;
  return <SchermataConsulenzaConfermata onTornaAllaHome={tornaAllaHome} />;
}

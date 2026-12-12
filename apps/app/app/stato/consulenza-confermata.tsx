import { Redirect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { statoCorrente } from '@/servizi/statoCliente';
import { SchermataConsulenzaConfermata } from '@/ui/schermate/SchermataConsulenzaConfermata';

/**
 * Stato G (consulenza appena confermata nell'app, step 12): vive solo in memoria. "Continua" passa dallo smistamento,
 * che rilegge lo stato (consulenza in programma): carosello del primo accesso se non ancora visto, poi l'app completa.
 */
export default function Rotta() {
  const stato = statoCorrente();
  const router = useRouter();
  const continua = useCallback(() => router.replace('/'), [router]);
  if (stato?.codice !== 'G') return <Redirect href="/" />;
  return <SchermataConsulenzaConfermata onContinua={continua} />;
}

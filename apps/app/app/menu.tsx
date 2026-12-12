import Constants from 'expo-constants';
import { Redirect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { haAppCompleta } from '@/core/stato/stato';
import { statoCorrente } from '@/servizi/statoCliente';
import { useAzioniStato } from '@/servizi/useAzioniStato';
import { SchermataMenu, type VoceMenu } from '@/ui/schermate/SchermataMenu';

/** Le voci dell'app completa (abbonato o consulenza in programma) nell'ordine di Figma (Menu · 1 508:2614). */
const VOCI_COMPLETE: VoceMenu[] = ['nutrizionista', 'appuntamenti', 'pesoEMisure', 'ricette', 'contenuti'];
/** Prima della consulenza confermata (stati C, D, G; step 12): solo la nutrizionista, oltre a "Esci". */
const VOCI_PRENOTAZIONE: VoceMenu[] = ['nutrizionista'];
const ROTTE: Record<VoceMenu, '/nutrizionista' | '/appuntamenti' | '/peso-misure' | '/ricette' | '/contenuti'> = { nutrizionista: '/nutrizionista', appuntamenti: '/appuntamenti', pesoEMisure: '/peso-misure', ricette: '/ricette', contenuti: '/contenuti' };

/** Menu a tutta pagina (step 11): dall'icona Menu della barra superiore dell'abbonato e, dallo step 12, degli stati prima dell'abbonamento. */
export default function RottaMenu() {
  const router = useRouter();
  const stato = statoCorrente();
  const { onEsci, sovrapposti } = useAzioniStato();
  const onVoce = useCallback((voce: VoceMenu) => router.push(ROTTE[voce]), [router]);
  const onChiudi = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);
  if (!stato) return <Redirect href="/" />;
  const voci = haAppCompleta(stato) ? VOCI_COMPLETE : stato.codice === 'C' || stato.codice === 'D' || stato.codice === 'G' || stato.codice === 'M' ? VOCI_PRENOTAZIONE : null;
  if (!voci) return <Redirect href="/" />;
  return <SchermataMenu voci={voci} versione={Constants.expoConfig?.version ?? '0.0.0'} onVoce={onVoce} onChiudi={onChiudi} onEsci={onEsci} sovrapposti={sovrapposti} />;
}

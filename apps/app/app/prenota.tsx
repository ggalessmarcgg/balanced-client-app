import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';
import { BackHandler } from 'react-native';

import { apriWhatsApp, usePrenota } from '@/servizi/prenota';
import { SchermataPrenota, type AzioniPrenota } from '@/ui/schermate/SchermataPrenota';

/**
 * Prenotazione della prima consulenza senza account (nuova journey, Fase 3, lotto A; Figma Prenota · 2 … 11, 15, 16):
 * introduzione, questionario, anteprima, nutrizionista, data e ora. Una sola rotta: le fasi sono lo stato del flusso
 * (src/core/prenota/flusso.ts), così nessuna risposta passa mai dai parametri di rotta. Si apre dal login; la freccia
 * dell'introduzione e "Hai già un account? Accedi" tornano al login. Il tasto indietro di Android segue "Indietro".
 */
export default function RottaPrenota() {
  const router = useRouter();
  const { stato, flusso } = usePrenota();
  // Solo sviluppo: /prenota?avvio=1 tocca "Inizia" da sé, per fotografare le prove di /sviluppo/prenota senza tocchi.
  const { avvio } = useLocalSearchParams<{ avvio?: string }>();
  useEffect(() => {
    if (__DEV__ && avvio === '1') void flusso.inizia();
  }, [avvio, flusso]);
  const esci = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/accesso');
  }, [router]);

  useEffect(() => {
    const ascolto = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!flusso.indietro()) esci();
      return true;
    });
    return () => ascolto.remove();
  }, [flusso, esci]);

  const azioni = useMemo<AzioniPrenota>(
    () => ({
      onEsci: esci,
      onInizia: () => void flusso.inizia(),
      onTocca: flusso.tocca,
      onAvanti: () => void flusso.avanti(),
      onIndietro: () => void flusso.indietro(),
      onContinua: flusso.continua,
      onScopriNutrizionista: () => void flusso.scopriNutrizionista(),
      onScegliDataEOra: flusso.scegliDataEOra,
      onScheda: flusso.scheda,
      onOrario: flusso.orario,
      onRiprovaOrari: flusso.riprovaOrari,
      onConfermaOrario: () => void flusso.confermaOrario(),
      onRicomincia: () => void flusso.ricomincia(),
      onWhatsApp: apriWhatsApp,
    }),
    [flusso, esci],
  );
  return <SchermataPrenota stato={stato} azioni={azioni} />;
}

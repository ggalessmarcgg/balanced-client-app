import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';
import { AppState, BackHandler } from 'react-native';

import { URL_PRIVACY, URL_TERMINI } from '@/core/account/account';
import { profiloMostrato } from '@/core/prenota/competenze';
import { apriPaginaWeb } from '@/servizi/account';
import { apriWhatsApp, impostaSeguitoFinto, passaEmailAlLogin, PRENOTA_CLIENT_VERO, seguitoFintoCorrente, usePrenota } from '@/servizi/prenota';
import { SchermataPrenota, type AzioniPrenota } from '@/ui/schermate/SchermataPrenota';

/**
 * Prenotazione della prima consulenza senza account (nuova journey, Fase 3; Figma Prenota · 2 … 16): introduzione,
 * questionario, anteprima, nutrizionista, data e ora, account, "Controlla la tua email". Una sola rotta: le fasi sono
 * lo stato del flusso (src/core/prenota/flusso.ts), così nessuna risposta e nessuna credenziale passa mai dai parametri
 * di rotta. Si apre dal login; la freccia dell'introduzione e "Hai già un account? Accedi" tornano al login. Il tasto
 * indietro di Android segue "Indietro".
 * Rientro automatico: a ogni ritorno in primo piano, su "Controlla la tua email", il flusso prova ad accedere con le
 * credenziali che tiene in memoria. Entrati, con il client vero si passa dallo smistamento (`/`: stato C, conferma
 * della consulenza); con il client finto dalla rotta di sviluppo che prosegue con servizi finti.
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

  // Rientro automatico: al ritorno in primo piano (mai a intervalli).
  useEffect(() => {
    const ascolto = AppState.addEventListener('change', (statoApp) => {
      if (statoApp === 'active') void flusso.ritornoInPrimoPiano();
    });
    return () => ascolto.remove();
  }, [flusso]);

  const fase = stato.fase;
  // Solo con il client finto: ciò che la rotta di sviluppo del seguito mostrerà (mai la password).
  useEffect(() => {
    if (PRENOTA_CLIENT_VERO || !__DEV__) return;
    const prima = seguitoFintoCorrente() ?? { nome: '', email: '', telefono: '', nutrizionista: null, orario: null };
    if (fase.tipo === 'dataOra') {
      const profilo = profiloMostrato(fase.nutrizionista, {});
      impostaSeguitoFinto({ ...prima, orario: fase.scelta ?? prima.orario, nutrizionista: { nome: profilo.nome, foto: profilo.foto, qualifica: profilo.qualifica, numeroAlbo: profilo.numeroAlbo } });
    } else if (fase.tipo === 'account') {
      impostaSeguitoFinto({ ...prima, nome: fase.campi.nome.trim(), email: fase.campi.email.trim(), telefono: fase.campi.telefono.trim() });
    }
  }, [fase]);

  const entrato = fase.tipo === 'entrato';
  useEffect(() => {
    if (!entrato) return;
    // Il login sotto questa rotta si chiude: da qui in poi "indietro" non deve tornarci.
    if (router.canDismiss()) router.dismissAll();
    router.replace(PRENOTA_CLIENT_VERO ? '/' : '/sviluppo/prenota-seguito');
  }, [entrato, router]);

  const emailEsistente = fase.tipo === 'account' ? fase.campi.email.trim() : '';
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
      onCampo: flusso.campo,
      onConsenso: flusso.consenso,
      onCreaAccount: () => void flusso.creaAccount(),
      onAccediEsistente: () => {
        // Email già registrata: si torna al login con l'email compilata (passata in memoria, non nella rotta).
        passaEmailAlLogin(emailEsistente);
        router.dismissTo('/accesso');
      },
      onTermini: () => void apriPaginaWeb(URL_TERMINI),
      onPrivacy: () => void apriPaginaWeb(URL_PRIVACY),
      onReinvia: () => void flusso.reinvia(),
      onWhatsApp: apriWhatsApp,
    }),
    [flusso, esci, router, emailEsistente],
  );
  return <SchermataPrenota stato={stato} azioni={azioni} />;
}

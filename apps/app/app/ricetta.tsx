import { Redirect, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { TESTI_RICETTE_SALVATE } from '@/core/ricette/salvate';
import { misura } from '@/servizi/analisi';
import { segnalaRicettaMostrata, useRicettaPronta } from '@/servizi/ricette';
import { salvaRicetta } from '@/servizi/ricetteSalvate';
import { haAppCompleta } from '@/core/stato/stato';
import { statoCorrente } from '@/servizi/statoCliente';
import type { NotificaPiano } from '@/servizi/useSostituzione';
import { SchermataRicetta, type AzioneRicetta } from '@/ui/schermate/SchermataRicetta';

/**
 * La ricetta appena preparata (Piano · 5.4 / 5.5 / 5.6): legge la memoria del servizio, nessuna richiesta. "Salva
 * ricetta" inserisce in client_saved_recipes con la sessione del cliente (unica scrittura dell'app) e mostra la Notifica
 * breve; senza rete o in errore, la notifica d'errore e il pulsante di nuovo attivo.
 */
export default function RottaRicetta() {
  const router = useRouter();
  const navigation = useNavigation();
  const stato = statoCorrente();
  const appCompleta = haAppCompleta(stato);
  const pronta = useRicettaPronta();
  // Analisi anonima (step 4, lotto 2): la pagina della ricetta appena preparata, una volta per apertura.
  const apertaMisurata = useRef(false);
  useEffect(() => {
    if (apertaMisurata.current || !pronta) return;
    apertaMisurata.current = true;
    misura('ricetta_aperta', { origine: 'nuova' });
  }, [pronta]);
  // A transizione d'ingresso completata il pannello "Ricetta" del Piano si chiude sotto questa pagina, senza animazione
  // (decisione del 29/10/2026: niente Piano visibile tra pannello e ricetta).
  useEffect(() => {
    const annulla = navigation.addListener('transitionEnd' as never, ((e: { data?: { closing?: boolean } }) => {
      if (!e.data?.closing) segnalaRicettaMostrata();
    }) as never);
    return annulla;
  }, [navigation]);
  const [statoSalvataggio, setStatoSalvataggio] = useState<AzioneRicetta['stato'] & ('normale' | 'inCorso' | 'salvata')>('normale');
  const [notifica, setNotifica] = useState<NotificaPiano | null>(null);
  const onIndietro = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/piano')), [router]);
  const clientId = stato && 'profilo' in stato ? stato.profilo.clientId : null;
  const salva = useCallback(() => {
    if (!pronta || !clientId) return;
    setStatoSalvataggio('inCorso');
    salvaRicetta(clientId, pronta).then((esito) => {
      if (esito.tipo === 'ok') {
        misura('ricetta_salvata', {});
        setStatoSalvataggio('salvata');
        setNotifica({ chiave: Date.now(), testo: TESTI_RICETTE_SALVATE.notificaSalvata, tipo: 'conferma' });
      } else {
        setStatoSalvataggio('normale');
        setNotifica({ chiave: Date.now(), testo: TESTI_RICETTE_SALVATE.notificaErroreSalvataggio, tipo: 'errore' });
      }
    });
  }, [pronta, clientId]);
  const chiudiNotifica = useCallback(() => setNotifica(null), []);
  if (!appCompleta || !pronta) return <Redirect href="/piano" />;
  return (
    <SchermataRicetta
      ricetta={pronta.ricetta}
      pasto={pronta.pasto.nome}
      azione={{ tipo: 'salva', stato: statoSalvataggio, onPress: salva }}
      onIndietro={onIndietro}
      notifica={notifica}
      onNotificaScomparsa={chiudiNotifica}
      onRiprovaNotifica={salva}
    />
  );
}

// Stato del cliente riletto a ogni ritorno in primo piano, in tutti gli stati (nuova journey): una consulenza che
// finisce, un abbonamento attivato o un annullamento cambiano la schermata senza riavviare l'app.
import { useRouter, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { impostaStatoCliente } from '@/servizi/monitoraggio';
import { rottaPerStato } from '@/servizi/rotte';
import { scartaCardInAttesaSeCambiato } from '@/servizi/riprenotazioneLink';
import { rileggiStatoInPrimoPiano, statoCorrente } from '@/servizi/statoCliente';

/** Durante il carosello del primo accesso non si naviga: alla fine il carosello va alla rotta dello stato corrente. */
const PERCORSO_CAROSELLO = '/primo-accesso';

/**
 * Da montare una volta nel layout radice. Se il codice dello stato cambia si chiudono le pagine aperte sopra e si va
 * alla schermata dello stato nuovo; se non cambia, nessuna navigazione. Una sola lettura alla volta (`leggiStato`).
 */
export function useStatoInPrimoPiano(): void {
  const router = useRouter();
  const pathname = usePathname();
  const percorso = useRef(pathname);
  useEffect(() => {
    percorso.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (stato: AppStateStatus) => {
      if (stato !== 'active') return;
      rileggiStatoInPrimoPiano()
        .then((codice) => {
          if (!codice) return;
          impostaStatoCliente(codice);
          // Lo stato è cambiato (per esempio abbonato): la card "In attesa di conferma" della riprenotazione si cancella.
          const nuovo = statoCorrente();
          if (nuovo) scartaCardInAttesaSeCambiato(nuovo);
          if (percorso.current.startsWith(PERCORSO_CAROSELLO)) return;
          if (router.canDismiss()) router.dismissAll();
          router.replace(rottaPerStato(codice));
        })
        .catch(() => {});
    });
    return () => sub.remove();
  }, [router]);
}

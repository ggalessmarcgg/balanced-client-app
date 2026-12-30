import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { promemoriaConsulenza } from '@/core/appuntamenti/appuntamenti';
import { andamentoSettimana } from '@/core/diario/andamento';
import { iniziali, nomeSenzaTitolo } from '@/core/diario/commento';
import { dataValida } from '@/core/diario/data';
import { giorniSettimana } from '@/core/diario/settimana';
import { settimanaConGiornateValutate } from '@/core/diario/tutorialOggi';
import { pannelloRipresaAperto, tutorialConRipresa } from '@/core/percorso/percorso';
import { haAppCompleta, primaDelPercorso, type Appuntamento, type Profilo } from '@/core/stato/stato';
import { useNuovaRevisione } from '@/servizi/memoriaRevisioni';
import { aggiornaNotifiche, useNotificheNuove } from '@/servizi/notifiche';
import { aggiornaPiano } from '@/servizi/piano';
import { aggiornaStatoRevisioni } from '@/servizi/revisioni';
import { useMomentiRipresa, usePannelloRipresa } from '@/servizi/ripresa';
import { useStatoCliente } from '@/servizi/statoCliente';
import { useTutorialOggi } from '@/servizi/tutorialOggi';
import { useSenzaRete } from '@/servizi/connessione';
import { useDiario } from '@/servizi/useDiario';
import { usePannelloGiornata } from '@/servizi/usePannelloGiornata';
import { SchermataOggi } from '@/ui/schermate/SchermataOggi';
import { SchermataCaricamento, SchermataErroreCaricamento, SchermataSenzaConnessione } from '@/ui/schermate/SchermateTrasversali';

/**
 * App completa (abbonato o consulenza in programma), pagina Oggi (step 5). La barra di navigazione (e il passaggio tra le schede) è del layout
 * del gruppo app/(abbonato); Piano, campanella e menu restano segnaposti.
 * `/abbonato?giornata=YYYY-MM-DD` apre direttamente il pannello di quella giornata (per la push del commento, step 6).
 */
export default function RottaAbbonato() {
  // Osservato: dopo una rilettura in primo piano il promemoria della consulenza segue lo stato nuovo.
  const stato = useStatoCliente();
  if (!haAppCompleta(stato)) return <Redirect href="/" />;
  // Prima del percorso (consulenza in programma): promemoria in cima e tutorial del diario.
  return <Oggi profilo={stato.profilo} primaDelPercorso={primaDelPercorso(stato)} consulenza={primaDelPercorso(stato) ? stato.appuntamento : null} />;
}

const STRUTTURA = { barraSuperiore: 'completa', barraNavigazione: 'oggi' } as const;

function Oggi({ profilo, primaDelPercorso: prima, consulenza }: { profilo: Profilo; primaDelPercorso: boolean; consulenza: Appuntamento | null }) {
  const router = useRouter();
  // `apri` cambia a ogni apertura da una notifica (step 6): la stessa giornata si riapre anche se era già stata aperta.
  const { giornata: giornataRichiesta, apri } = useLocalSearchParams<{ giornata?: string; apri?: string }>();
  const diario = useDiario(profilo.clientId, profilo.nutrizionista);
  const senzaRete = useSenzaRete();
  const pannello = usePannelloGiornata(profilo.clientId, profilo.nutrizionista, diario.mostraNotifica);
  // Pallino "Nuova revisione" sulla barra: una lettura leggera dello stato delle revisioni all'avvio dell'app
  // dell'abbonato, a ogni ritorno in primo piano (e dopo la condivisione di un diario, in useDiario); nessun testo.
  // Lo stesso per il pallino sulla campanella (notifiche degli ultimi 7 giorni, filtrate per utente) e per la copia
  // del piano alimentare (una chiamata con la versione nota: "invariato" non scarica nulla).
  const revisioneNuova = useNuovaRevisione();
  const notificheNuove = useNotificheNuove();
  useEffect(() => {
    aggiornaStatoRevisioni(profilo.clientId);
    aggiornaNotifiche();
    aggiornaPiano(profilo.clientId);
    const sub = AppState.addEventListener('change', (stato: AppStateStatus) => {
      if (stato === 'active') {
        aggiornaStatoRevisioni(profilo.clientId);
        aggiornaNotifiche();
        aggiornaPiano(profilo.clientId);
      }
    });
    return () => sub.remove();
  }, [profilo.clientId]);

  // Rotta diretta: appena la pagina è pronta si apre il pannello della data richiesta, una volta per valore.
  const giornataAperta = useRef<string | null>(null);
  const { apriGiornata } = pannello;
  useEffect(() => {
    const chiave = giornataRichiesta ? `${giornataRichiesta}:${apri ?? ''}` : null;
    if (diario.fase.tipo !== 'pronto' || !giornataRichiesta || !chiave || !dataValida(giornataRichiesta) || giornataAperta.current === chiave) return;
    giornataAperta.current = chiave;
    apriGiornata(giornataRichiesta);
  }, [diario.fase.tipo, giornataRichiesta, apri, apriGiornata]);

  const onRacconta = useCallback(() => router.push('/racconta'), [router]);
  const onMenu = useCallback(() => router.push('/menu'), [router]);
  const onNotifiche = useCallback(() => router.push('/notifiche'), [router]);
  const onApriStorico = useCallback(() => router.push('/storico'), [router]);
  const onAppuntamenti = useCallback(() => router.push('/appuntamenti'), [router]);
  // Tutorial di Oggi: diario prima del percorso, legenda dei colori alla prima settimana con giornate valutate.
  const giorni = useMemo(() => (diario.locale ? giorniSettimana(diario.locale.data, diario.settimana) : []), [diario.locale, diario.settimana]);
  const tutorial = useTutorialOggi(profilo.clientId, { primaDelPercorso: prima, giornateValutate: settimanaConGiornateValutate(giorni) });
  // Pannello "Bello rivederti" (esperimento "Non fermarsi"): proposto all'apertura di Oggi e a ogni rientro con lo stato
  // appena letto dal server, oppure subito dopo la condivisione (useDiario, useRiepilogo). Si apre con Oggi in vista
  // (dopo Racconta: al ritorno), la card chiusa, nessun altro pannello e nessuna Notifica breve; prima il pannello, poi
  // i tutorial di Oggi.
  useMomentiRipresa(profilo.clientId);
  const oggiInVista = useIsFocused() && diario.fase.tipo === 'pronto' && diario.locale !== null;
  const ripresa = usePannelloRipresa(profilo.clientId, (giorno) =>
    pannelloRipresaAperto({ ripresa: giorno, oggiInVista, cardAperta: diario.blocco !== null, pannelloGiornata: pannello.pannello !== null, notifica: diario.notifica !== null }),
  );
  const tutorialDaMostrare = tutorialConRipresa(tutorial.tutorial, ripresa.ripresa);
  const { riprova: riprovaBozza } = diario;
  const { salvaModifiche } = pannello;
  const onRiprova = useCallback(() => {
    riprovaBozza();
    salvaModifiche(true);
  }, [riprovaBozza, salvaModifiche]);

  if (diario.fase.tipo === 'caricamento' || !diario.locale) {
    if (diario.fase.tipo === 'rete') return <SchermataSenzaConnessione onRiprova={diario.carica} {...STRUTTURA} />;
    if (diario.fase.tipo === 'errore') return <SchermataErroreCaricamento onRiprova={diario.carica} descrizione="Non riusciamo a caricare il tuo diario. Riprova tra poco." {...STRUTTURA} />;
    return <SchermataCaricamento {...STRUTTURA} />;
  }

  const notifica = diario.notifica
    ? {
        chiave: diario.notifica.testo,
        tipo: diario.notifica.tipo,
        testo: diario.notifica.testo,
        onRiprova: diario.notifica.tipo === 'errore' && diario.notifica.riprova ? onRiprova : undefined,
        onScomparsa: diario.notifica.tipo === 'conferma' ? diario.nascondiNotifica : undefined,
      }
    : undefined;

  return (
    <SchermataOggi
      nome={profilo.nome}
      locale={diario.locale}
      giorni={giorni}
      promemoria={consulenza ? { ...promemoriaConsulenza(consulenza, new Date()), onPress: onAppuntamenti } : null}
      tutorial={tutorialDaMostrare ? { tipo: tutorialDaMostrare, onHoCapito: tutorial.hoCapito } : null}
      percorso={profilo.percorso ?? null}
      ripresa={{
        aperto: ripresa.aperto,
        foto: profilo.nutrizionista?.foto ?? null,
        iniziali: profilo.nutrizionista ? iniziali(nomeSenzaTitolo(profilo.nutrizionista.nome)) : undefined,
        onChiudi: ripresa.chiudi,
      }}
      andamento={andamentoSettimana(diario.locale.data, diario.settimana, { diario: diario.locale.diario, condiviso: diario.locale.riga.tipo === 'condiviso' })}
      blocco={diario.blocco}
      inviando={diario.inviando}
      onScrivi={diario.scrivi}
      onRacconta={onRacconta}
      onChiudi={diario.chiudi}
      onAvanti={diario.avanti}
      onIndietro={diario.indietro}
      onVaiA={diario.vaiA}
      onAggiorna={diario.aggiorna}
      onCondividi={diario.condividi}
      revisioneNuova={revisioneNuova}
      notificheNuove={notificheNuove}
      senzaRete={senzaRete}
      onNotifiche={onNotifiche}
      onMenu={onMenu}
      onApriStorico={onApriStorico}
      notifica={notifica}
      giornata={{
        pannello: pannello.pannello,
        onApriGiorno: pannello.apriGiornata,
        onChiudiPannello: pannello.chiudiPannello,
        onRiprovaPannello: pannello.riprovaPannello,
        onModifica: pannello.modificaGiornata,
        onChiudiModifica: pannello.chiudiModifica,
        onAvantiModifica: pannello.avantiModifica,
        onIndietroModifica: pannello.indietroModifica,
        onVaiAModifica: pannello.vaiAModifica,
        onAggiornaGiornata: pannello.aggiornaGiornata,
      }}
    />
  );
}

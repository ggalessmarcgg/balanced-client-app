// Hook della riprenotazione dagli stati I e K (nuova journey, Fase 4b): "Riprenota la consulenza" apre il pannello degli
// orari (lo stesso della riprenotazione gratuita, nutrizionista della scheda cliente), "Continua" chiede il link per
// email e la risposta porta a Journey · 11 con la card "In attesa di conferma", salvata sul telefono per account. Da lì
// si può reinviare l'email (stessa richiesta, stesso orario) o scegliere un altro orario (nuova richiesta). Nessuna
// scrittura sul database. Regole, codici e testi in src/core/prenotazione/pagamento.ts.
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { MotivoPannello } from '@/core/prenotazione/conferma';
import type { OrarioDisponibile, StatoOrari } from '@/core/prenotazione/orari';
import { cardAncoraValida, esitoPerAnalisi, messaggioPerEsito, nuovaCardInAttesa, orarioDellaCard, secondiAlReinvio, TESTI_RIPRENOTA, type CardInAttesa, type CodiceRiprenota, type EsitoRichiestaLink, type MessaggioRiprenota } from '@/core/prenotazione/pagamento';
import { apriPannello, chiudiPannello, orariLetti, scegliOrario, STATO_PANNELLO_INIZIALE } from '@/core/prenotazione/pannello';
import type { StatoCliente } from '@/core/stato/stato';
import { misura, registraChiamata } from '@/servizi/analisi';
import { leggiOrari, type EsitoOrari } from '@/servizi/prenotazione';
import { leggiCardInAttesa, richiediLinkRiprenotazione, rimuoviCardInAttesa, salvaCardInAttesa } from '@/servizi/riprenotazioneLink';
import { rottaPerStato } from '@/servizi/rotte';
import { rileggiStatoInPrimoPiano } from '@/servizi/statoCliente';

export type StatoRiprenotaLink = Extract<StatoCliente, { codice: CodiceRiprenota }>;

type Router = ReturnType<typeof useRouter>;
type Orario = Pick<OrarioDisponibile, 'date' | 'time'>;

/** Ciò che l'hook chiama fuori da sé: veri nelle rotte, finti nella pagina di sviluppo (nessuna chiamata reale). */
export type ServiziRiprenotaLink = {
  leggiOrari: (nutritionistId: string) => Promise<EsitoOrari>;
  richiediLink: (orario: Orario) => Promise<EsitoRichiestaLink>;
  leggiCard: (clientId: string) => Promise<CardInAttesa | null>;
  salvaCard: (clientId: string, card: CardInAttesa) => void;
  rimuoviCard: (clientId: string) => void;
  /** `non_idoneo`: lo stato si rilegge e, se è cambiato, si va alla sua schermata. */
  rileggiStato: (router: Router) => void;
};

export const SERVIZI_RIPRENOTA_LINK: ServiziRiprenotaLink = {
  leggiOrari,
  richiediLink: richiediLinkRiprenotazione,
  leggiCard: leggiCardInAttesa,
  salvaCard: salvaCardInAttesa,
  rimuoviCard: rimuoviCardInAttesa,
  rileggiStato: (router) => {
    rileggiStatoInPrimoPiano()
      .then((codice) => {
        if (codice) router.replace(rottaPerStato(codice));
      })
      .catch(() => {});
  },
};

export type EsitoReinvio = 'inviata' | 'troppeRichieste';

export type RiprenotaLink = {
  /** Falso finché la card salvata non è stata letta: la rotta non mostra nulla, così Journey · 5/6 non lampeggia prima di Journey · 11. */
  pronta: boolean;
  /** Con la card si mostra Journey · 11, senza la schermata dello stato (Journey · 5 o · 6). */
  card: CardInAttesa | null;
  pannello: { aperto: boolean; motivo: MotivoPannello };
  orari: StatoOrari;
  scheda: number;
  scelta: OrarioDisponibile | null;
  /** Richiesta in corso dal pannello ("Continua" in caricamento) o da "Invia di nuovo l'email". */
  invio: 'pannello' | 'reinvio' | null;
  /** Messaggio nella zona dei pulsanti (non idoneo, nutrizionista non disponibile, link appena inviato). */
  messaggio: MessaggioRiprenota | null;
  /** Esito di "Invia di nuovo l'email", dentro la card del reinvio: nuova email inviata oppure link appena inviato. */
  esitoReinvio: EsitoReinvio | null;
  /** Richiesta non riuscita: Notifica breve con "Riprova". */
  avviso: { chiave: number; testo: string } | null;
  onRiprenota: () => void;
  onAltroOrario: () => void;
  onChiudiPannello: () => void;
  onScheda: (scheda: number) => void;
  onOrario: (orario: OrarioDisponibile) => void;
  onContinua: () => void;
  onRiprovaOrari: () => void;
  onReinvia: () => void;
  onRiprova: () => void;
  nascondiAvviso: () => void;
};

export function useRiprenotazioneLink(statoCliente: StatoRiprenotaLink, servizi: ServiziRiprenotaLink = SERVIZI_RIPRENOTA_LINK): RiprenotaLink {
  const router = useRouter();
  const clientId = statoCliente.profilo.clientId;
  const nutrizionista = statoCliente.profilo.nutrizionista;
  const nutritionistId = nutrizionista?.id ?? null;
  // La card letta porta il suo cliente: un altro account riparte da "non ancora letta" senza setState nell'effetto.
  const [letta, setLetta] = useState<{ clientId: string; card: CardInAttesa | null } | null>(null);
  const [stato, setStato] = useState(STATO_PANNELLO_INIZIALE);
  const [orari, setOrari] = useState<StatoOrari>({ tipo: 'caricamento' });
  const [scheda, setScheda] = useState(0);
  const [letturaOrari, setLetturaOrari] = useState(0);
  const [invio, setInvio] = useState<'pannello' | 'reinvio' | null>(null);
  const [messaggio, setMessaggio] = useState<MessaggioRiprenota | null>(null);
  const [esitoReinvio, setEsitoReinvio] = useState<EsitoReinvio | null>(null);
  const [avviso, setAvviso] = useState<{ chiave: number; testo: string } | null>(null);
  const montato = useRef(true);
  const inCorso = useRef(false);
  /** Ultima richiesta non riuscita, per "Riprova" della Notifica breve. */
  const ultima = useRef<{ orario: Orario; origine: 'pannello' | 'reinvio' } | null>(null);
  useEffect(() => {
    montato.current = true;
    return () => {
      montato.current = false;
    };
  }, []);

  useEffect(() => {
    let attivo = true;
    servizi.leggiCard(clientId).then((card) => {
      if (attivo) setLetta({ clientId, card });
    });
    return () => {
      attivo = false;
    };
  }, [clientId, servizi]);
  // Al ritorno in primo piano la card si rivaluta: se sono passati i sette giorni o l'orario scelto, torna Journey · 5/6.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (statoApp) => {
      if (statoApp !== 'active') return;
      setLetta((l) => (l && l.card && !cardAncoraValida(l.card, new Date()) ? { clientId: l.clientId, card: null } : l));
    });
    return () => sub.remove();
  }, []);
  const pronta = letta?.clientId === clientId;
  const card = pronta ? letta.card : null;

  // Una lettura degli orari a ogni apertura del pannello e su "Riprova"; mai al cambio di scheda (come negli stati C, D e M).
  const aperto = stato.pannello.aperto;
  useEffect(() => {
    if (!aperto) return;
    let attivo = true;
    // Senza nutrizionista sulla scheda non ci sono orari da leggere: variante "Nessun orario" con il supporto.
    const lettura = nutritionistId ? servizi.leggiOrari(nutritionistId) : Promise.resolve({ tipo: 'ok' as const, orari: [] });
    lettura.then((esito) => {
      if (!attivo) return;
      if (esito.tipo === 'ok') {
        setOrari({ tipo: 'pronto', orari: esito.orari });
        setStato((s) => orariLetti(s, esito.orari));
      } else setOrari({ tipo: 'errore' });
    });
    return () => {
      attivo = false;
    };
  }, [aperto, nutritionistId, letturaOrari, servizi]);

  const rileggiOrari = useCallback(() => {
    setOrari({ tipo: 'caricamento' });
    setLetturaOrari((n) => n + 1);
  }, []);
  const apri = useCallback(
    (motivo: MotivoPannello) => {
      setScheda(0);
      setMessaggio(null);
      setEsitoReinvio(null);
      rileggiOrari();
      setStato((s) => apriPannello(s, motivo));
    },
    [rileggiOrari],
  );
  const onRiprenota = useCallback(() => {
    misura('riprenota_avviata', { tipo: 'riprenotazione_a_pagamento' });
    apri('nuova');
  }, [apri]);
  const onAltroOrario = useCallback(() => apri('nuova'), [apri]);
  const onChiudiPannello = useCallback(() => {
    // Durante la richiesta il pannello resta aperto con "Continua" in caricamento.
    if (!inCorso.current) setStato(chiudiPannello);
  }, []);
  const onOrario = useCallback((orario: OrarioDisponibile) => {
    if (!inCorso.current) setStato((s) => scegliOrario(s, orario));
  }, []);
  const nascondiAvviso = useCallback(() => setAvviso(null), []);

  /** Una richiesta alla volta, un solo tentativo: l'esito decide la schermata (regole in core/prenotazione/pagamento.ts). */
  const invia = useCallback(
    async (orario: Orario, origine: 'pannello' | 'reinvio') => {
      if (inCorso.current) return;
      inCorso.current = true;
      setInvio(origine);
      setAvviso(null);
      setMessaggio(null);
      setEsitoReinvio(null);
      const inizio = Date.now();
      const esito = await servizi.richiediLink(orario);
      inCorso.current = false;
      // Analisi (piano di traccia del 13/12/2026): il solo esito, mai orario, nutrizionista o email.
      registraChiamata('richiesta_link', inizio, esito.tipo === 'errore' ? { tipo: 'errore', errore: { codice: esito.codice } } : { tipo: 'ok' });
      misura('riprenota_esito', { esito: esitoPerAnalisi(esito) });
      if (esito.tipo === 'orarioNonDisponibile') misura('orario_non_disponibile', { tipo: 'riprenotazione_a_pagamento' });
      if (!montato.current) return;
      setInvio(null);
      switch (esito.tipo) {
        case 'inviata': {
          const nuova = nuovaCardInAttesa(orario, nutrizionista, new Date());
          servizi.salvaCard(clientId, nuova);
          setLetta({ clientId, card: nuova });
          setStato(chiudiPannello);
          if (origine === 'reinvio') setEsitoReinvio('inviata');
          return;
        }
        case 'orarioNonDisponibile':
          // L'orario (anche quello della card, al reinvio) non è più libero: la card non vale più e si sceglie di nuovo.
          if (origine === 'reinvio') {
            servizi.rimuoviCard(clientId);
            setLetta({ clientId, card: null });
          }
          setScheda(0);
          rileggiOrari();
          setStato((s) => apriPannello(s, 'linkNonDisponibile'));
          return;
        case 'errore':
          // console.log e non warn: il riquadro di LogBox coprirebbe la Notifica breve in fondo.
          if (__DEV__) console.log('[riprenotazione] richiesta del link non riuscita', esito.codice);
          ultima.current = { orario, origine };
          setAvviso({ chiave: Date.now(), testo: TESTI_RIPRENOTA.errore });
          return;
        default:
          setStato(chiudiPannello);
          // "Link appena inviato" dopo un reinvio sta nella card del reinvio; gli altri messaggi nella zona dei pulsanti.
          if (esito.tipo === 'troppeRichieste' && origine === 'reinvio') setEsitoReinvio('troppeRichieste');
          else setMessaggio(messaggioPerEsito(esito));
          if (esito.tipo === 'nonIdoneo') servizi.rileggiStato(router);
          return;
      }
    },
    [clientId, nutrizionista, rileggiOrari, router, servizi],
  );

  const scelta = stato.scelta;
  const onContinua = useCallback(() => {
    if (scelta) void invia(scelta, 'pannello');
  }, [invia, scelta]);
  const onReinvia = useCallback(() => {
    // Entro il minuto dall'ultimo invio riuscito il pulsante è in attesa: nessuna richiesta.
    if (card && secondiAlReinvio(card, new Date()) === 0) void invia(orarioDellaCard(card), 'reinvio');
  }, [card, invia]);
  const onRiprova = useCallback(() => {
    if (ultima.current) void invia(ultima.current.orario, ultima.current.origine);
  }, [invia]);

  return {
    pronta,
    card,
    pannello: stato.pannello,
    orari,
    scheda,
    scelta,
    invio,
    messaggio,
    esitoReinvio,
    avviso,
    onRiprenota,
    onAltroOrario,
    onChiudiPannello,
    onScheda: setScheda,
    onOrario,
    onContinua,
    onRiprovaOrari: rileggiOrari,
    onReinvia,
    onRiprova,
    nascondiAvviso,
  };
}

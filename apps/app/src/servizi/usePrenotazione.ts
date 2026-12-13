// Hook degli stati C e D (step 12) e, dalla Fase 4a, della riprenotazione gratuita in M: pannello di scelta dell'orario, lettura degli orari, conferma e traduzione
// degli esiti in navigazione e schermate (decisioni 3–7 dello step 12). Nessuna scrittura diretta: scrive solo la
// funzione del database chiamata da servizi/prenotazione.ts. Le transizioni del pannello sono pure in
// core/prenotazione/pannello.ts: la scelta dell'orario è sempre in due passaggi ("Conferma orario" aggiorna solo la
// card; prenota soltanto "Conferma la consulenza").
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { TESTI_CONFERMA, type EsitoConferma, type MotivoPannello } from '@/core/prenotazione/conferma';
import type { OrarioDisponibile, StatoOrari } from '@/core/prenotazione/orari';
import { apriPannello, chiudiPannello, confermaOrario, dopoEsitoConferma, esitoRiapreIlPannello, eventoDopoConferma, orarioDaConfermare, orariLetti, scegliOrario, slotMostrato, STATO_PANNELLO_INIZIALE, varianteSchermata, type SlotMostrato } from '@/core/prenotazione/pannello';
import type { Appuntamento, StatoCliente } from '@/core/stato/stato';
import { misura, registraChiamata } from '@/servizi/analisi';
import { confermaConsulenza, inviaEmailConferma, leggiOrari, riprenotaConsulenza, type EsitoOrari } from '@/servizi/prenotazione';
import { impostaStatoConfermato } from '@/servizi/statoCliente';

/** C e D: prima conferma (orario del lead). M: riprenotazione gratuita dopo un annullamento con preavviso (Fase 4a). */
export type StatoPrenotazione = Extract<StatoCliente, { codice: 'C' | 'D' | 'M' }>;

export type Pannello = { aperto: boolean; motivo: MotivoPannello };

export type Prenotazione = {
  /** "daConfermare": card con l'orario (del lead o scelto nel pannello), "Conferma la consulenza" + "Modifica"; "orarioPassato": card barrata. */
  variante: 'daConfermare' | 'orarioPassato';
  /** Orario mostrato nella card: quello scelto nel pannello (solo in memoria) o quello del lead. */
  slot: SlotMostrato;
  pannello: Pannello;
  orari: StatoOrari;
  scheda: number;
  scelta: OrarioDisponibile | null;
  confermando: boolean;
  avviso: { chiave: number; testo: string } | null;
  onConferma: () => void;
  onModifica: () => void;
  onScegliNuovo: () => void;
  /** Journey · 8 "Scegli un nuovo orario": pannello "Scegli un orario" senza avviso (Journey · 9). */
  onScegliOrario: () => void;
  onChiudiPannello: () => void;
  onScheda: (scheda: number) => void;
  onOrario: (orario: OrarioDisponibile) => void;
  onConfermaOrario: () => void;
  onRiprovaOrari: () => void;
  nascondiAvviso: () => void;
};

/**
 * Ciò che l'hook chiama fuori da sé. Le rotte vere usano `SERVIZI_PRENOTAZIONE`; la rotta di sviluppo del percorso
 * finto della prenotazione in app ne passa di finti (nessuna lettura, nessuna conferma reale), come il flusso finto
 * dell'eliminazione dell'account.
 */
type Router = ReturnType<typeof useRouter>;

export type ServiziPrenotazione = {
  leggiOrari: (nutritionistId: string) => Promise<EsitoOrari>;
  confermaConsulenza: (clientId: string, scelta: OrarioDisponibile | null) => Promise<EsitoConferma>;
  /**
   * Consulenza confermata: schermata G (in memoria), email in sottofondo, navigazione. `giaInProgramma`: la funzione ha
   * trovato una consulenza già in programma (riprenotazione), quindi nessuna nuova email.
   */
  dopoConferma: (appuntamento: Appuntamento, router: Router, giaInProgramma?: boolean) => void;
  /** Lo stato sul server è cambiato (già confermata, stato non valido): si rilegge dall'avvio. */
  statoCambiato: (router: Router) => void;
};

export const SERVIZI_PRENOTAZIONE: ServiziPrenotazione = {
  leggiOrari,
  confermaConsulenza,
  dopoConferma: (appuntamento, router) => {
    // Schermata G, poi le due email della web app in sottofondo (una sola volta per appuntamento).
    impostaStatoConfermato(appuntamento);
    inviaEmailConferma(appuntamento.id);
    router.replace('/stato/consulenza-confermata');
  },
  statoCambiato: (router) => router.replace('/'),
};

/**
 * Riprenotazione gratuita (situazione M): stessi orari e stesse schermate, cambia solo la funzione che prenota. Dopo
 * `confirmed` partono le stesse due email della prima prenotazione; se falliscono (per esempio cliente senza lead v2)
 * la consulenza resta confermata e il cliente non vede errori. Con una consulenza già in programma: Stati 5 senza email.
 */
export const SERVIZI_RIPRENOTAZIONE: ServiziPrenotazione = {
  leggiOrari,
  confermaConsulenza: riprenotaConsulenza,
  dopoConferma: (appuntamento, router, giaInProgramma = false) => {
    impostaStatoConfermato(appuntamento);
    if (!giaInProgramma) inviaEmailConferma(appuntamento.id);
    router.replace('/stato/consulenza-confermata');
  },
  statoCambiato: (router) => router.replace('/'),
};

/** La funzione che prenota dipende dalla situazione: prima conferma per C e D, riprenotazione gratuita per M. */
export function serviziPer(codice: StatoPrenotazione['codice']): ServiziPrenotazione {
  return codice === 'M' ? SERVIZI_RIPRENOTAZIONE : SERVIZI_PRENOTAZIONE;
}

export function usePrenotazione(statoCliente: StatoPrenotazione, servizi: ServiziPrenotazione = serviziPer(statoCliente.codice)): Prenotazione {
  const router = useRouter();
  const clientId = statoCliente.profilo.clientId;
  const nutritionistId = statoCliente.profilo.nutrizionista?.id ?? null;
  // Analisi (piano di traccia del 12/12/2026): la riprenotazione gratuita è la situazione M, il resto è la prima conferma.
  const riprenotazione = statoCliente.codice === 'M';
  const [stato, setStato] = useState(STATO_PANNELLO_INIZIALE);
  const [orari, setOrari] = useState<StatoOrari>({ tipo: 'caricamento' });
  const [scheda, setScheda] = useState(0);
  const [confermando, setConfermando] = useState(false);
  const [avviso, setAvviso] = useState<{ chiave: number; testo: string } | null>(null);
  const [letturaOrari, setLetturaOrari] = useState(0);
  const montato = useRef(true);
  // Dopo `nessunOrario` il pannello si apre con l'elenco vuoto senza rileggere gli orari (non c'è una nutrizionista attiva).
  const saltaLettura = useRef(false);
  useEffect(() => {
    montato.current = true;
    return () => {
      montato.current = false;
    };
  }, []);

  // Una lettura a ogni apertura del pannello (e su "Riprova" / dopo un esito che lo riapre, che incrementano il contatore); mai al cambio di scheda.
  const aperto = stato.pannello.aperto;
  useEffect(() => {
    if (!aperto) return;
    if (saltaLettura.current) {
      saltaLettura.current = false;
      return;
    }
    let attivo = true;
    // Lo stato "caricamento" lo imposta chi fa partire la lettura (apertura, Riprova, esito della conferma).
    // Senza nutrizionista assegnata non ci sono orari da leggere: variante "Nessun orario" con il supporto.
    const inizio = Date.now();
    const lettura = nutritionistId ? servizi.leggiOrari(nutritionistId) : Promise.resolve({ tipo: 'ok' as const, orari: [] });
    lettura.then((esito) => {
      if (nutritionistId) registraChiamata('orari', inizio, esito.tipo === 'ok' ? { tipo: 'ok' } : { tipo: 'errore' });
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
      rileggiOrari();
      setStato((s) => apriPannello(s, motivo));
    },
    [rileggiOrari],
  );
  const onModifica = useCallback(() => apri('modifica'), [apri]);
  const onScegliNuovo = useCallback(() => apri('orarioPassato'), [apri]);
  const onScegliOrario = useCallback(() => {
    misura('riprenota_avviata', { tipo: 'riprenotazione' });
    apri('nuova');
  }, [apri]);
  const onChiudiPannello = useCallback(() => setStato(chiudiPannello), []);
  const onOrario = useCallback((orario: OrarioDisponibile) => setStato((s) => scegliOrario(s, orario)), []);
  /** "Conferma orario": l'orario passa nella card e il pannello si chiude; nessuna chiamata, in ogni motivo. */
  const onConfermaOrario = useCallback(() => setStato(confermaOrario), []);
  const onRiprovaOrari = rileggiOrari;
  const nascondiAvviso = useCallback(() => setAvviso(null), []);

  /** "Conferma la consulenza": l'orario in memoria (scelto nel pannello) oppure quello del lead. */
  const onConferma = useCallback(async () => {
    if (confermando) return;
    setConfermando(true);
    const inizio = Date.now();
    const esito = await servizi.confermaConsulenza(clientId, orarioDaConfermare(stato));
    registraChiamata(riprenotazione ? 'riprenotazione' : 'conferma', inizio, esito.tipo === 'errore' ? { tipo: 'errore', errore: { codice: esito.codice } } : { tipo: 'ok' });
    // Solo `confirmed` conta come consulenza confermata (regola in eventoDopoConferma).
    const daMisurare = eventoDopoConferma(esito, stato, riprenotazione);
    if (daMisurare?.evento === 'consulenza_confermata') misura('consulenza_confermata', daMisurare.proprieta);
    else if (daMisurare) misura('orario_non_disponibile', daMisurare.proprieta);
    if (!montato.current) return;
    setConfermando(false);
    switch (esito.tipo) {
      case 'confermata':
        servizi.dopoConferma(esito.appuntamento, router, esito.giaInProgramma);
        return;
      case 'nessunOrario':
        // Nessuna nutrizionista attiva: pannello "Nessun orario disponibile" con il supporto, senza leggere gli orari.
        saltaLettura.current = true;
        setOrari({ tipo: 'pronto', orari: [] });
        setStato((s) => dopoEsitoConferma(s, esito));
        return;
      case 'giaConfermata':
      case 'statoNonValido':
        // Lo stato sul server è cambiato: si rilegge all'avvio e si va alla home dello stato nuovo.
        servizi.statoCambiato(router);
        return;
      case 'errore':
        // console.log e non warn: il riquadro di LogBox coprirebbe la Notifica breve in fondo.
        if (__DEV__) console.log('[prenotazione] conferma non riuscita', esito.codice);
        setAvviso({ chiave: Date.now(), testo: TESTI_CONFERMA.errore });
        return;
      default:
        // Orario non più disponibile, passato o assente: il pannello si riapre con l'avviso e gli orari si rileggono.
        setStato((s) => dopoEsitoConferma(s, esito));
        if (esitoRiapreIlPannello(esito)) {
          setScheda(0);
          rileggiOrari();
        }
        return;
    }
  }, [clientId, confermando, router, rileggiOrari, stato, servizi, riprenotazione]);

  // In M non c'è un orario del lead: la card compare solo con l'orario scelto nel pannello (variante "daConfermare");
  // senza, la rotta mostra Journey · 8.
  const slotLead = 'slot' in statoCliente && statoCliente.slot ? { data: statoCliente.slot.data, ora: statoCliente.slot.ora } : null;
  return {
    variante: varianteSchermata(statoCliente.codice === 'C' ? 'C' : 'D', stato),
    slot: slotMostrato(slotLead, stato),
    pannello: stato.pannello,
    orari,
    scheda,
    scelta: stato.scelta,
    confermando,
    avviso,
    onConferma: () => void onConferma(),
    onModifica,
    onScegliNuovo,
    onScegliOrario,
    onChiudiPannello,
    onScheda: setScheda,
    onOrario,
    onConfermaOrario,
    onRiprovaOrari,
    nascondiAvviso,
  };
}

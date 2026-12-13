import { useEffect, useRef, useState } from 'react';

import { aggiungiGiorni, dataOggiRoma } from '@/core/diario/data';
import { orariFinti } from '@/core/prenota/clientFinto';
import { cardInAttesaDa, interpretaRispostaRichiestaLink, nuovaCardInAttesa, VALIDITA_CARD_MS, type CodiceRichiestaLink, type CodiceRiprenota } from '@/core/prenotazione/pagamento';
import type { Profilo } from '@/core/stato/stato';
import { useRiprenotazioneLink, type ServiziRiprenotaLink, type StatoRiprenotaLink } from '@/servizi/useRiprenotazioneLink';
import { FlussoRiprenotazioneLink } from '@/ui/prenotazione/FlussoRiprenotazioneLink';

// Solo in sviluppo (nuova journey, Fase 4b): la riprenotazione dagli stati I e K con le schermate e l'hook veri e servizi
// finti. Nessuna lettura degli orari, nessuna chiamata a checkout-v2 e niente nel portachiavi: le risposte finte hanno
// stato HTTP e corpo come quelle vere e passano dallo stesso interprete dei codici; la card sta in memoria.

export type ScenarioRiprenotazioneLink = {
  codice: CodiceRiprenota;
  /** Risposta alla prima richiesta (dalla seconda in poi: inviata). `http` = HTTP 500 con il dettaglio `imprevisto`. */
  primo?: CodiceRichiestaLink | 'http';
  /** Si parte con una card già salvata (Journey · 11); `scaduta` = richiesta di più di sette giorni fa; `orarioPassato` = orario scelto di ieri; `appenaInviata` = inviata 20 secondi fa (reinvio in attesa per altri 40). */
  card?: 'valida' | 'scaduta' | 'orarioPassato' | 'appenaInviata';
  /** Il pannello degli orari si apre da solo (per gli screenshot). */
  apri?: boolean;
};

export const SCENARI_RIPRENOTAZIONE_LINK = {
  I: { codice: 'I' },
  K: { codice: 'K' },
  'journey-10-pannello': { codice: 'K', apri: true },
  'journey-10-orario-non-disponibile': { codice: 'K', apri: true, primo: 'orario_non_disponibile' },
  'journey-10-non-idoneo': { codice: 'I', apri: true, primo: 'non_idoneo' },
  'journey-10-senza-nutrizionista': { codice: 'I', apri: true, primo: 'nutrizionista_non_disponibile' },
  'journey-10-troppe-richieste': { codice: 'K', apri: true, primo: 'troppe_richieste' },
  'journey-10-errore': { codice: 'K', apri: true, primo: 'http' },
  'journey-11-attesa': { codice: 'K', card: 'valida' },
  'journey-11-reinvio-troppe': { codice: 'K', card: 'valida', primo: 'troppe_richieste' },
  'journey-11-reinvio-errore': { codice: 'K', card: 'valida', primo: 'http' },
  'journey-11-reinvio-non-disponibile': { codice: 'K', card: 'valida', primo: 'orario_non_disponibile' },
  'journey-11-non-idoneo': { codice: 'I', card: 'valida', primo: 'non_idoneo' },
  'journey-11-attesa-reinvio': { codice: 'K', card: 'appenaInviata' },
  'journey-11-scaduta': { codice: 'K', card: 'scaduta' },
  'journey-11-orario-passato': { codice: 'I', card: 'orarioPassato' },
} as const satisfies Record<string, ScenarioRiprenotazioneLink>;
export type ChiaveRiprenotazioneLink = keyof typeof SCENARI_RIPRENOTAZIONE_LINK;

const NUTRIZIONISTA = { id: 'finta', nome: 'Dott.ssa Margherita Chiadò', foto: null, specializzazione: 'Biologa Nutrizionista', numeroAlbo: 'AA_000000' };
const PROFILO: Profilo = {
  clientId: 'finto',
  nome: 'Giulia',
  nomeCompleto: 'Giulia Rossi',
  genere: 'female',
  telefono: '333 1234567',
  nutrizionista: NUTRIZIONISTA,
  account: { email: 'giulia.rossi@email.it', giornateCondivise: 0, promemoria: { diario: true, weekend: true }, conStripe: false },
};

const nulla = () => {};
const attesa = (ms: number) => new Promise<void>((risolvi) => setTimeout(risolvi, ms));

/** Servizi finti di uno scenario: contatore delle richieste e card "salvata" in memoria, riletta con la regola vera dei sette giorni. */
function creaServiziFinti(scenario: ScenarioRiprenotazioneLink): ServiziRiprenotaLink {
  const oggi = dataOggiRoma(new Date());
  const primoOrario = scenario.card === 'orarioPassato' ? { date: aggiungiGiorni(oggi, -1), time: '09:00' } : (orariFinti(oggi)[0] ?? { date: oggi, time: '09:00' });
  // Le card "valide" hanno più di un minuto: il reinvio è subito disponibile, come dopo una riapertura dell'app.
  const richiestaIl = new Date(Date.now() - (scenario.card === 'scaduta' ? VALIDITA_CARD_MS + 60_000 : scenario.card === 'appenaInviata' ? 20_000 : 61_000));
  let salvata = scenario.card ? JSON.stringify(nuovaCardInAttesa(primoOrario, NUTRIZIONISTA, richiestaIl)) : null;
  let richieste = 0;
  return {
    leggiOrari: async () => {
      await attesa(400);
      return { tipo: 'ok', orari: orariFinti(oggi) };
    },
    richiediLink: async () => {
      await attesa(900);
      richieste += 1;
      const primo = richieste === 1 ? (scenario.primo ?? 'inviata') : 'inviata';
      if (primo === 'http') return interpretaRispostaRichiestaLink(500, { success: false, dettaglio: 'imprevisto' });
      return interpretaRispostaRichiestaLink(200, { success: primo === 'inviata', code: primo });
    },
    leggiCard: async () => cardInAttesaDa(salvata, new Date()),
    salvaCard: (_clientId, card) => {
      salvata = JSON.stringify(card);
    },
    rimuoviCard: () => {
      salvata = null;
    },
    // Con i servizi veri lo stato si rilegge e, se è cambiato, si va alla sua schermata; qui resta il messaggio.
    rileggiStato: nulla,
  };
}

export function RiprenotazioneLinkSviluppo({ scenario }: { scenario: ScenarioRiprenotazioneLink }) {
  const [servizi] = useState(() => creaServiziFinti(scenario));
  const stato: StatoRiprenotaLink = { codice: scenario.codice, profilo: PROFILO };
  const riprenota = useRiprenotazioneLink(stato, servizi);
  const { pronta, onRiprenota } = riprenota;
  const aperto = useRef(false);
  useEffect(() => {
    if (!scenario.apri || !pronta || aperto.current) return;
    aperto.current = true;
    const timer = setTimeout(onRiprenota, 0);
    return () => clearTimeout(timer);
  }, [scenario.apri, pronta, onRiprenota]);
  if (!pronta) return null;
  return <FlussoRiprenotazioneLink codice={scenario.codice} profilo={PROFILO} riprenota={riprenota} onEsci={nulla} onAccount={nulla} onNutrizionista={nulla} onWhatsApp={nulla} />;
}

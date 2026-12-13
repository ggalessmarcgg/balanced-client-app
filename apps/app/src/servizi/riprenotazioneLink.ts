// Riprenotazione dagli stati I e K (nuova journey, Fase 4b): richiesta del link alla funzione `checkout-v2` del progetto
// onboarding-v2 e card "In attesa di conferma" nel portachiavi, una per account. L'app non scrive nulla sul database:
// finché la prenotazione non è completata la card esiste solo sul telefono. Regole e testi in
// src/core/prenotazione/pagamento.ts.
// - Richiesta: POST <Supabase>/functions/v1/checkout-v2 con la chiave publishable in `apikey`, la sessione del cliente
//   in `Authorization` e il corpo { action: "richiedi_link", data, ora }. Un solo tentativo per tocco (un 401 rinnova
//   il token e ripete una volta): "Riprova" lo decide il cliente.
// - Card: scritta dopo `inviata`, letta all'apertura della schermata dello stato, cancellata quando lo stato non è più
//   I o K e ignorata dopo sette giorni (validità del link).
import { cardDaScartare, cardInAttesaDa, chiaveCardInAttesa, corpoRichiestaLink, FUNZIONE_RICHIESTA_LINK, interpretaRispostaRichiestaLink, intestazioniRichiestaLink, type CardInAttesa, type EsitoRichiestaLink } from '@/core/prenotazione/pagamento';
import type { OrarioDisponibile } from '@/core/prenotazione/orari';
import type { StatoCliente } from '@/core/stato/stato';
import { tokenAccesso } from '@/servizi/agenti';
import { leggi, rimuovi, scrivi } from '@/servizi/archivio';

const ATTESA_MASSIMA_MS = 30_000;

async function chiama(url: string, chiave: string, token: string, orario: Pick<OrarioDisponibile, 'date' | 'time'>): Promise<{ stato: number; corpo: unknown }> {
  const controllo = new AbortController();
  const timer = setTimeout(() => controllo.abort(), ATTESA_MASSIMA_MS);
  try {
    const risposta = await fetch(url, { method: 'POST', headers: intestazioniRichiestaLink(chiave, token), body: JSON.stringify(corpoRichiestaLink(orario)), signal: controllo.signal });
    const corpo: unknown = await risposta.json().catch(() => null);
    return { stato: risposta.status, corpo };
  } finally {
    clearTimeout(timer);
  }
}

/** Chiede l'invio del link per l'orario scelto. Rete, tempo scaduto e sessione assente diventano un esito `errore`. */
export async function richiediLinkRiprenotazione(orario: Pick<OrarioDisponibile, 'date' | 'time'>): Promise<EsitoRichiestaLink> {
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const chiave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !chiave) return { tipo: 'errore', codice: 'altro' };
  const url = `${base}/functions/v1/${FUNZIONE_RICHIESTA_LINK}`;
  try {
    let token = await tokenAccesso();
    if (!token) return { tipo: 'errore', codice: 'sessione_assente' };
    let risposta = await chiama(url, chiave, token, orario);
    if (risposta.stato === 401) {
      token = await tokenAccesso(true);
      if (!token) return { tipo: 'errore', codice: 'sessione_assente' };
      risposta = await chiama(url, chiave, token, orario);
    }
    return interpretaRispostaRichiestaLink(risposta.stato, risposta.corpo);
  } catch (e) {
    return { tipo: 'errore', codice: e instanceof Error && e.name === 'AbortError' ? 'tempo_scaduto' : 'rete' };
  }
}

/** Card salvata per questo account, se ancora valida (sette giorni dalla richiesta). Una card scaduta si cancella. */
export async function leggiCardInAttesa(clientId: string, adesso: Date = new Date()): Promise<CardInAttesa | null> {
  try {
    const testo = await leggi(chiaveCardInAttesa(clientId));
    if (!testo) return null;
    const card = cardInAttesaDa(testo, adesso);
    if (!card) rimuovi(chiaveCardInAttesa(clientId)).catch(() => {});
    return card;
  } catch {
    return null;
  }
}

export function salvaCardInAttesa(clientId: string, card: CardInAttesa): void {
  scrivi(chiaveCardInAttesa(clientId), JSON.stringify(card)).catch(() => {});
}

/**
 * Lo stato letto non è più uno di quelli da cui si riprenota (per esempio abbonato dopo il completamento): la card di
 * questo account si cancella. Da chiamare dopo la lettura di avvio e quando il codice dello stato cambia.
 */
export function scartaCardInAttesaSeCambiato(stato: StatoCliente): void {
  if (!('profilo' in stato) || !cardDaScartare(stato.codice)) return;
  rimuovi(chiaveCardInAttesa(stato.profilo.clientId)).catch(() => {});
}

export function rimuoviCardInAttesa(clientId: string): void {
  rimuovi(chiaveCardInAttesa(clientId)).catch(() => {});
}

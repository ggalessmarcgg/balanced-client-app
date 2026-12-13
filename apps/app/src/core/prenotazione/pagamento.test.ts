import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { TESTI_PANNELLO } from './conferma.ts';
import {
  cardAncoraValida,
  cardDaScartare,
  cardInAttesaDa,
  chiaveCardInAttesa,
  CODICI_RICHIESTA_LINK,
  corpoRichiestaLink,
  interpretaRispostaRichiestaLink,
  intestazioniRichiestaLink,
  messaggioPerEsito,
  nuovaCardInAttesa,
  orarioDellaCard,
  TESTI_RIPRENOTA,
  VALIDITA_CARD_MS,
} from './pagamento.ts';

const APP = join(import.meta.dirname, '..', '..', '..');
const leggi = (percorso: string) => readFileSync(join(APP, percorso), 'utf8');

const ORARIO = { date: '2026-12-17', time: '18:30' };
const NUTRIZIONISTA = { nome: 'Dott.ssa Ludovica Damiani', foto: 'https://esempio.it/foto.jpg' };
const ADESSO = new Date('2026-12-13T10:00:00.000Z');

describe('riprenotazione dagli stati I e K: richiesta del link', () => {
  it('corpo: azione richiedi_link, giorno e ora italiani in HH:MM (anche se l\'ora arriva con i secondi)', () => {
    assert.deepEqual(corpoRichiestaLink(ORARIO), { action: 'richiedi_link', data: '2026-12-17', ora: '18:30' });
    assert.deepEqual(corpoRichiestaLink({ date: '2026-12-17', time: '09:00:00' }), { action: 'richiedi_link', data: '2026-12-17', ora: '09:00' });
  });

  it('intestazioni: chiave publishable in apikey, sessione del cliente in Authorization', () => {
    assert.deepEqual(intestazioniRichiestaLink('sb_publishable_x', 'token'), { apikey: 'sb_publishable_x', Authorization: 'Bearer token', 'Content-Type': 'application/json' });
  });

  it('HTTP 200: ogni codice del contratto ha il suo esito', () => {
    const esiti = CODICI_RICHIESTA_LINK.map((code) => interpretaRispostaRichiestaLink(200, { success: code === 'inviata', code }).tipo);
    assert.deepEqual(esiti, ['inviata', 'orarioNonDisponibile', 'nonIdoneo', 'nutrizionistaNonDisponibile', 'troppeRichieste']);
  });

  it('l\'app legge solo code: success non conta', () => {
    assert.equal(interpretaRispostaRichiestaLink(200, { success: false, code: 'inviata' }).tipo, 'inviata');
    assert.equal(interpretaRispostaRichiestaLink(200, { success: true, code: 'non_idoneo' }).tipo, 'nonIdoneo');
  });

  it('HTTP 4xx e 5xx: sempre errore con "Riprova", con il dettaglio come codice per i registri', () => {
    for (const dettaglio of ['sessione_non_valida', 'dati_non_validi', 'email_non_inviata', 'non_attivo', 'imprevisto']) {
      assert.deepEqual(interpretaRispostaRichiestaLink(dettaglio === 'imprevisto' ? 500 : 400, { success: false, code: dettaglio }), { tipo: 'errore', codice: dettaglio });
    }
    assert.deepEqual(interpretaRispostaRichiestaLink(401, null), { tipo: 'errore', codice: 'http_4xx' });
    assert.deepEqual(interpretaRispostaRichiestaLink(503, 'non json'), { tipo: 'errore', codice: 'http_5xx' });
    // Un codice "riuscito" con uno stato d'errore resta un errore.
    assert.equal(interpretaRispostaRichiestaLink(500, { code: 'inviata' }).tipo, 'errore');
  });

  it('HTTP 200 con un codice sconosciuto o senza codice: errore, mai Journey 11', () => {
    assert.deepEqual(interpretaRispostaRichiestaLink(200, { success: true, code: 'nuovo_codice' }), { tipo: 'errore', codice: 'risposta_non_valida' });
    assert.deepEqual(interpretaRispostaRichiestaLink(200, null), { tipo: 'errore', codice: 'risposta_non_valida' });
    assert.deepEqual(interpretaRispostaRichiestaLink(200, { code: 7 }), { tipo: 'errore', codice: 'risposta_non_valida' });
  });

  it('testi del contratto, parola per parola', () => {
    assert.equal(TESTI_RIPRENOTA.inviata, 'Ti abbiamo inviato il link per completare la prenotazione.');
    assert.equal(TESTI_RIPRENOTA.inAttesa, 'In attesa di conferma');
    assert.equal(TESTI_RIPRENOTA.orarioNonDisponibile, 'Questo orario non è più disponibile. Scegline un altro.');
    assert.equal(TESTI_PANNELLO.linkNonDisponibile.avviso, TESTI_RIPRENOTA.orarioNonDisponibile);
    assert.equal(TESTI_RIPRENOTA.nonIdoneo, 'Al momento non puoi riprenotare da qui. Scrivici su WhatsApp.');
    assert.equal(TESTI_RIPRENOTA.nutrizionistaNonDisponibile, 'Scrivici su WhatsApp: ti aiutiamo a fissare la consulenza.');
    assert.equal(TESTI_RIPRENOTA.troppeRichieste, 'Ti abbiamo appena inviato il link: controlla la tua email.');
    assert.equal(TESTI_RIPRENOTA.errore, 'Si è verificato un errore. Riprova tra qualche istante.');
  });

  it('messaggi nella zona dei pulsanti: solo per gli esiti che non cambiano schermata', () => {
    assert.deepEqual(messaggioPerEsito({ tipo: 'nonIdoneo' }), { tipo: 'errore', testo: TESTI_RIPRENOTA.nonIdoneo });
    assert.deepEqual(messaggioPerEsito({ tipo: 'nutrizionistaNonDisponibile' }), { tipo: 'errore', testo: TESTI_RIPRENOTA.nutrizionistaNonDisponibile });
    assert.deepEqual(messaggioPerEsito({ tipo: 'troppeRichieste' }), { tipo: 'info', testo: TESTI_RIPRENOTA.troppeRichieste });
    assert.equal(messaggioPerEsito({ tipo: 'inviata' }), null);
    assert.equal(messaggioPerEsito({ tipo: 'orarioNonDisponibile' }), null);
    assert.equal(messaggioPerEsito({ tipo: 'errore', codice: 'rete' }), null);
  });

  it('regola degli store: nessuna parola su prezzi o pagamenti nei testi mostrati', () => {
    const mostrati = [...Object.values(TESTI_RIPRENOTA).flatMap((t) => (typeof t === 'string' ? [t] : Object.values(t))), TESTI_PANNELLO.linkNonDisponibile.titolo, TESTI_PANNELLO.linkNonDisponibile.avviso ?? ''];
    for (const testo of mostrati) assert.doesNotMatch(testo, /pag(a|h)|prezz|cost|checkout|€|euro|acquist|abbonament|carta/i, testo);
  });
});

describe('card "In attesa di conferma"', () => {
  const card = nuovaCardInAttesa(ORARIO, NUTRIZIONISTA, ADESSO);
  const dopo = (ms: number) => new Date(ADESSO.getTime() + ms);

  it('porta giorno, ora, nutrizionista e momento della richiesta; una chiave per account', () => {
    assert.deepEqual(card, { data: '2026-12-17', ora: '18:30', nutrizionista: NUTRIZIONISTA, richiestaIl: '2026-12-13T10:00:00.000Z' });
    assert.equal(chiaveCardInAttesa('c1'), 'balanced.riprenota.attesa.c1');
    assert.notEqual(chiaveCardInAttesa('c1'), chiaveCardInAttesa('c2'));
    assert.deepEqual(orarioDellaCard(card), { date: '2026-12-17', time: '18:30' });
    assert.equal(nuovaCardInAttesa(ORARIO, null, ADESSO).nutrizionista, null);
  });

  it('vale sette giorni dalla richiesta, non un istante di più', () => {
    assert.equal(VALIDITA_CARD_MS, 7 * 24 * 60 * 60 * 1000);
    assert.equal(cardAncoraValida(card, ADESSO), true);
    assert.equal(cardAncoraValida(card, dopo(VALIDITA_CARD_MS - 1)), true);
    assert.equal(cardAncoraValida(card, dopo(VALIDITA_CARD_MS)), false);
    assert.equal(cardAncoraValida(card, dopo(VALIDITA_CARD_MS + 24 * 60 * 60 * 1000)), false);
  });

  it('una richiesta "nel futuro" (orologio spostato) o illeggibile non vale', () => {
    assert.equal(cardAncoraValida(card, dopo(-60_000)), false);
    assert.equal(cardAncoraValida({ ...card, richiestaIl: 'x' }, ADESSO), false);
  });

  it('lettura dal telefono: la card salvata torna uguale finché è valida, poi null', () => {
    const testo = JSON.stringify(card);
    assert.deepEqual(cardInAttesaDa(testo, dopo(60_000)), card);
    assert.equal(cardInAttesaDa(testo, dopo(VALIDITA_CARD_MS)), null);
  });

  it('lettura dal telefono: assente, non JSON o fuori formato → null', () => {
    assert.equal(cardInAttesaDa(null, ADESSO), null);
    assert.equal(cardInAttesaDa('', ADESSO), null);
    assert.equal(cardInAttesaDa('{', ADESSO), null);
    assert.equal(cardInAttesaDa('[]', ADESSO), null);
    assert.equal(cardInAttesaDa(JSON.stringify({ ...card, data: '17/12/2026' }), ADESSO), null);
    assert.equal(cardInAttesaDa(JSON.stringify({ ...card, ora: '18:30:00' }), ADESSO), null);
    assert.equal(cardInAttesaDa(JSON.stringify({ data: card.data, ora: card.ora }), ADESSO), null);
    // Senza nutrizionista leggibile la card resta, senza la riga della nutrizionista.
    assert.equal(cardInAttesaDa(JSON.stringify({ ...card, nutrizionista: { foto: 'x' } }), ADESSO)?.nutrizionista, null);
  });

  it('sparisce quando lo stato non è più I o K', () => {
    assert.equal(cardDaScartare('I'), false);
    assert.equal(cardDaScartare('K'), false);
    for (const codice of ['J', 'F', 'C', 'D', 'G', 'H', 'M', 'N', 'O']) assert.equal(cardDaScartare(codice), true, codice);
  });
});

describe('cablaggio della riprenotazione dagli stati I e K', () => {
  const hook = leggi('src/servizi/useRiprenotazioneLink.ts');
  const servizio = leggi('src/servizi/riprenotazioneLink.ts');
  const flusso = leggi('src/ui/prenotazione/FlussoRiprenotazioneLink.tsx');

  it('le rotte I e K usano il flusso con i servizi veri; la riprenotazione gratuita (M) resta sul suo hook', () => {
    for (const [rotta, codice] of [['app/stato/consulenza-non-svolta.tsx', 'I'], ['app/stato/percorso-concluso.tsx', 'K']] as const) {
      const sorgente = leggi(rotta);
      assert.match(sorgente, new RegExp(`stato\\.codice !== '${codice}'`));
      assert.match(sorgente, /useRiprenotazioneLink\(stato\)/);
      assert.match(sorgente, /<FlussoRiprenotazioneLink /);
    }
    const gratuita = leggi('app/stato/consulenza-annullata.tsx');
    assert.match(gratuita, /usePrenotazione\(stato\)/);
    assert.doesNotMatch(gratuita, /RiprenotazioneLink/);
    assert.doesNotMatch(leggi('src/servizi/usePrenotazione.ts'), /pagamento|RiprenotazioneLink|checkout/);
  });

  it('il pannello è quello degli orari, con "Continua" che fa partire la richiesta', () => {
    assert.match(flusso, /<PannelloSceltaOrario/);
    assert.match(flusso, /onConferma=\{r\.onContinua\}/);
    assert.match(flusso, /etichettaConferma=\{TESTI_RIPRENOTA\.continua\}/);
    assert.match(flusso, /confermando=\{r\.invio === 'pannello'\}/);
  });

  it('la funzione non si chiama mai con rebook_free_appointment né scrive sul database', () => {
    assert.doesNotMatch(servizio, /supabase\.(from|rpc)\(/);
    assert.doesNotMatch(hook, /supabase/);
    assert.match(servizio, /functions\/v1\/\$\{FUNZIONE_RICHIESTA_LINK\}/);
  });

  it('analisi: solo gli eventi già nel piano di traccia', () => {
    const eventi = [...hook.matchAll(/misura\('([a-z_]+)'/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(eventi)].sort(), ['orario_non_disponibile', 'riprenota_avviata']);
    assert.doesNotMatch(hook, /registraChiamata/);
  });

  it('la card si salva solo dopo "inviata" e si cancella al cambio di stato', () => {
    assert.match(hook, /case 'inviata': \{[\s\S]*?servizi\.salvaCard\(clientId, nuova\)/);
    assert.equal([...hook.matchAll(/servizi\.salvaCard\(/g)].length, 1);
    assert.match(leggi('app/index.tsx'), /scartaCardInAttesaSeCambiato\(esito\.stato\)/);
    assert.match(leggi('src/servizi/useStatoInPrimoPiano.ts'), /scartaCardInAttesaSeCambiato\(nuovo\)/);
  });
});

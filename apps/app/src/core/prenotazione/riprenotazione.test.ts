import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { FUNZIONE_CONFERMA, FUNZIONE_RIPRENOTAZIONE, interpretaRispostaConferma, interpretaRispostaRiprenotazione, parametriRiprenotazione, TESTI_PANNELLO } from './conferma.ts';
import { apriPannello, confermaOrario, dopoEsitoConferma, esitoRiapreIlPannello, orarioDaConfermare, scegliOrario, slotMostrato, STATO_PANNELLO_INIZIALE, varianteSchermata } from './pannello.ts';

const APPUNTAMENTO = { id: 'a2', date: '2026-12-21', start_time: '15:00:00', end_time: '16:00:00' };
const ORARIO = { date: '2026-12-21', time: '15:00' };
const tipo = (code: string, altro: Record<string, unknown> = {}) => interpretaRispostaRiprenotazione({ success: false, code, ...altro }).tipo;

describe('riprenotazione gratuita (situazione M, rebook_free_appointment)', () => {
  it('è una funzione diversa dalla prima conferma e riceve sempre data e ora', () => {
    assert.equal(FUNZIONE_RIPRENOTAZIONE, 'rebook_free_appointment');
    assert.notEqual(FUNZIONE_RIPRENOTAZIONE, FUNZIONE_CONFERMA);
    assert.deepEqual(parametriRiprenotazione('c1', ORARIO), { p_client_id: 'c1', p_date: '2026-12-21', p_start_time: '15:00:00' });
    assert.deepEqual(parametriRiprenotazione('c1', null), { p_client_id: 'c1', p_date: null, p_start_time: null });
  });

  it('confirmed → Stati 5 con le email; already_confirmed → Stati 5 senza nuove email', () => {
    const nuova = interpretaRispostaRiprenotazione({ success: true, code: 'confirmed', appointment: APPUNTAMENTO });
    assert.equal(nuova.tipo, 'confermata');
    assert.ok(nuova.tipo === 'confermata' && nuova.appuntamento.id === 'a2' && nuova.appuntamento.ora === '15:00' && !nuova.giaInProgramma);
    const gia = interpretaRispostaRiprenotazione({ success: true, code: 'already_confirmed', appointment: APPUNTAMENTO });
    assert.ok(gia.tipo === 'confermata' && gia.giaInProgramma === true && gia.appuntamento.data === '2026-12-21');
    // Senza un appuntamento leggibile la conferma è comunque avvenuta: si rilegge lo stato.
    assert.equal(interpretaRispostaRiprenotazione({ success: true, code: 'confirmed' }).tipo, 'giaConfermata');
    assert.equal(interpretaRispostaRiprenotazione({ success: true, code: 'already_confirmed', appointment: null }).tipo, 'giaConfermata');
  });

  it('ogni codice di rifiuto porta alla schermata decisa', () => {
    assert.equal(tipo('slot_taken'), 'nonDisponibile');
    assert.equal(tipo('slot_unavailable'), 'nonDisponibile');
    assert.equal(tipo('day_full'), 'nonDisponibile');
    assert.equal(tipo('slot_in_past'), 'orarioPassato');
    assert.equal(tipo('no_nutritionist'), 'nessunOrario');
    assert.equal(tipo('not_eligible', { situazione: 'consulenza_in_programma' }), 'statoNonValido');
    assert.equal(tipo('missing_parameters'), 'senzaOrario');
    for (const codice of ['client_not_found', 'not_authorized', 'codice_nuovo', '']) assert.equal(tipo(codice), 'errore');
    assert.deepEqual(interpretaRispostaRiprenotazione(null), { tipo: 'errore', codice: 'risposta_inattesa' });
  });

  it('tutti i codici della funzione salvata nel repo hanno una destinazione', () => {
    const file = new URL('../../../../../supabase/migrations/20261212185456_journey_fase4a_rebook_free_appointment.sql', import.meta.url);
    if (!existsSync(file)) return;
    const codici = [...new Set([...readFileSync(file, 'utf8').matchAll(/'code', '([a-z_]+)'/g)].map((m) => m[1] ?? ''))];
    assert.deepEqual(codici.sort(), ['already_confirmed', 'client_not_found', 'confirmed', 'day_full', 'missing_parameters', 'no_nutritionist', 'not_authorized', 'not_eligible', 'slot_in_past', 'slot_taken', 'slot_unavailable']);
    const conNotifica = codici.filter((c) => interpretaRispostaRiprenotazione({ code: c, appointment: APPUNTAMENTO }).tipo === 'errore');
    assert.deepEqual(conNotifica, ['client_not_found', 'not_authorized']);
  });

  it('la prima prenotazione non cambia: i codici nuovi non hanno effetto su confirm_initial_appointment', () => {
    assert.equal(interpretaRispostaConferma({ code: 'slot_unavailable' }).tipo, 'errore');
    assert.equal(interpretaRispostaConferma({ code: 'no_nutritionist' }).tipo, 'errore');
    assert.equal(interpretaRispostaConferma({ code: 'not_eligible' }).tipo, 'errore');
    assert.deepEqual(interpretaRispostaConferma({ success: true, code: 'already_confirmed', appointment: APPUNTAMENTO }), { tipo: 'giaConfermata' });
    const confermata = interpretaRispostaConferma({ success: true, code: 'confirmed', appointment: APPUNTAMENTO });
    assert.ok(confermata.tipo === 'confermata' && confermata.giaInProgramma === undefined);
  });

  it('pannello: "Scegli un orario" senza avviso, poi il riepilogo con l\'orario scelto', () => {
    assert.deepEqual(TESTI_PANNELLO.nuova, { titolo: 'Scegli un orario', avviso: null });
    let s = apriPannello(STATO_PANNELLO_INIZIALE, 'nuova');
    assert.deepEqual(s.pannello, { aperto: true, motivo: 'nuova' });
    // In M non c'è un orario del lead: finché non se ne sceglie uno la card non c'è (la rotta mostra Journey 8).
    assert.equal(slotMostrato(null, s), null);
    s = confermaOrario(scegliOrario(s, ORARIO));
    assert.equal(s.pannello.aperto, false);
    assert.deepEqual(slotMostrato(null, s), { data: '2026-12-21', ora: '15:00' });
    assert.equal(varianteSchermata('D', s), 'daConfermare');
    assert.deepEqual(orarioDaConfermare(s), ORARIO);
  });

  it('dopo un rifiuto l\'orario in memoria si azzera e il pannello si riapre con la variante giusta', () => {
    const scelto = confermaOrario(scegliOrario(apriPannello(STATO_PANNELLO_INIZIALE, 'nuova'), ORARIO));
    const preso = dopoEsitoConferma(scelto, { tipo: 'nonDisponibile' });
    assert.deepEqual(preso.pannello, { aperto: true, motivo: 'nonDisponibile' });
    assert.equal(slotMostrato(null, preso), null);
    assert.equal(esitoRiapreIlPannello({ tipo: 'nonDisponibile' }), true);
    const passato = dopoEsitoConferma(scelto, { tipo: 'orarioPassato' });
    assert.deepEqual(passato.pannello, { aperto: true, motivo: 'orarioPassato' });
    assert.equal(slotMostrato(null, passato), null);
    // Nessuna nutrizionista attiva: pannello aperto (variante "Nessun orario disponibile"), senza rileggere gli orari.
    const nessuno = dopoEsitoConferma(scelto, { tipo: 'nessunOrario' });
    assert.equal(nessuno.pannello.aperto, true);
    assert.equal(slotMostrato(null, nessuno), null);
    assert.equal(esitoRiapreIlPannello({ tipo: 'nessunOrario' }), false);
  });
});

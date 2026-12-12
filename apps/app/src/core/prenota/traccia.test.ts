import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PASSI_PRENOTA, validaProprieta } from '../analisi/eventi.ts';
import type { FasePrenota } from './flusso.ts';
import { PRIMO_PASSO_DOPO_INTERMEZZO, sequenzaDomande } from './sequenza.ts';
import { creaTracciaPassi, passoDellaFase } from './traccia.ts';
import type { Risposte } from './tipi.ts';
import type { IdDomanda } from './domande.ts';

const domanda = (passo: IdDomanda, altro: Partial<Extract<FasePrenota, { tipo: 'domanda' }>> = {}): FasePrenota => ({ tipo: 'domanda', passo, selezione: [], salvataggio: false, errore: false, ...altro });

/** I quattro rami del gruppo q6: nessuno, GLP-1, DCA, entrambi. */
const RAMI: Record<string, Risposte> = {
  nessuno: { gender: 'female', medical_path: 'no', dca_status: 'no', diet_experience_step: 'never' },
  glp1: { gender: 'female', medical_path: 'glp1-current', dca_status: 'no', diet_experience_step: 'nutritionist' },
  dca: { gender: 'male', medical_path: 'no', dca_status: 'yes', diet_experience_step: 'solo' },
  entrambi: { gender: 'female', medical_path: 'glp1-current', dca_status: 'yes', diet_experience_step: 'never' },
};

/** Le fasi che il flusso attraversa in un percorso completo, con l'intermezzo prima della q7 e i cambi di fase senza cambio di schermata. */
function fasiDelPercorso(risposte: Risposte): FasePrenota[] {
  const fasi: FasePrenota[] = [{ tipo: 'introduzione', avvio: false, errore: false }, { tipo: 'introduzione', avvio: true, errore: false }];
  let ultima: IdDomanda = 'q1';
  for (const id of sequenzaDomande(risposte)) {
    if (id === PRIMO_PASSO_DOPO_INTERMEZZO) fasi.push({ tipo: 'intermezzo', passo: ultima });
    fasi.push(domanda(id), domanda(id, { selezione: ['x'] }), domanda(id, { selezione: ['x'], salvataggio: true }));
    ultima = id;
  }
  fasi.push({ tipo: 'attesaAnteprima' }, { tipo: 'anteprima', supporto: [], piano: [], riserva: false }, { tipo: 'attesaAssegnazione' });
  return fasi;
}

const passiDi = (fasi: FasePrenota[]) => {
  const traccia = creaTracciaPassi();
  return fasi.map(traccia).filter((p) => p !== null);
};

describe('prenota_passo: quali passi si misurano', () => {
  it('i quattro rami attraversano domande diverse', () => {
    assert.equal(sequenzaDomande(RAMI.nessuno ?? {}).length, 12);
    assert.equal(sequenzaDomande(RAMI.glp1 ?? {}).length, 14);
    assert.equal(sequenzaDomande(RAMI.dca ?? {}).length, 14);
    assert.equal(sequenzaDomande(RAMI.entrambi ?? {}).length, 16);
  });

  it('su tutti i rami gli eventi sono gli stessi, nello stesso numero: q6 una volta sola, mai q6_1–q6_5, mai q7a o q7b', () => {
    const atteso = ['intro', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'intermezzo', 'q7', 'q8', 'q9', 'q10', 'attesa_anteprima', 'anteprima', 'ricerca_nutrizionista'];
    for (const [nome, risposte] of Object.entries(RAMI)) {
      const passi = passiDi(fasiDelPercorso(risposte));
      assert.deepEqual(passi, atteso, `ramo ${nome}`);
      assert.equal(passi.filter((p) => p === 'q6').length, 1, `q6 una volta sola nel ramo ${nome}`);
    }
  });

  it('tornando indietro dentro e fuori dal gruppo q6 il passo q6 non si segna di nuovo, in nessun ramo', () => {
    // Avanti fino all'intermezzo, poi indietro fino alla q5 e di nuovo avanti: chi ha i rami passa da più schermate.
    for (const [nome, risposte] of Object.entries(RAMI)) {
      const gruppo = sequenzaDomande(risposte).filter((id) => id.startsWith('q6'));
      const avanti: FasePrenota[] = [domanda('q5'), ...gruppo.map((id) => domanda(id)), { tipo: 'intermezzo', passo: gruppo[gruppo.length - 1] ?? 'q6' }];
      const indietro: FasePrenota[] = [...gruppo].reverse().map((id) => domanda(id));
      const passi = passiDi([...avanti, ...indietro, domanda('q5'), ...gruppo.map((id) => domanda(id)), { tipo: 'intermezzo', passo: 'q6_3' }]);
      assert.deepEqual(passi, ['q5', 'q6', 'intermezzo', 'q5', 'intermezzo'], `ramo ${nome}`);
    }
  });

  it('gli altri passi si segnano a ogni arrivo, mai due volte di fila', () => {
    assert.deepEqual(passiDi([domanda('q1'), domanda('q1', { selezione: ['a'] }), domanda('q2'), domanda('q1'), domanda('q2')]), ['q1', 'q2', 'q1', 'q2']);
    // L'account cambia fase a ogni tasto: un solo passo.
    const account = { tipo: 'account', nutrizionista: null, campi: { nome: '', email: '', telefono: '', password: '' }, consenso: false, errori: {}, avviso: null, invio: false, emailEsistente: false, richiamo: null } as FasePrenota;
    assert.deepEqual(passiDi([account, { ...account, consenso: true } as FasePrenota, { ...account, invio: true } as FasePrenota]), ['account']);
  });

  it('ogni schermata ha il suo passo e ogni passo è nel catalogo', () => {
    const fasi: FasePrenota[] = [
      { tipo: 'introduzione', avvio: false, errore: false },
      { tipo: 'intermezzo', passo: 'q6_3' },
      { tipo: 'attesaAnteprima' },
      { tipo: 'anteprima', supporto: [], piano: [], riserva: true },
      { tipo: 'attesaAssegnazione' },
      { tipo: 'controllaEmail', email: 'x@y.it', reinvioDalle: 0, reinvio: false, esitoReinvio: null, verifica: false },
      { tipo: 'nessunaDisponibilita' },
      { tipo: 'scaduto' },
    ];
    assert.deepEqual(fasi.map(passoDellaFase), ['intro', 'intermezzo', 'attesa_anteprima', 'anteprima', 'ricerca_nutrizionista', 'controlla_email', 'nessuna_disponibilita', 'percorso_scaduto']);
    assert.equal(passoDellaFase({ tipo: 'entrato' }), null);
    for (const id of ['q6_1', 'q6_2', 'q6_3', 'q6_4', 'q6_5', 'q7a', 'q7b'] as const) assert.equal(passoDellaFase(domanda(id)), null);
    for (const passo of PASSI_PRENOTA) assert.deepEqual(validaProprieta('prenota_passo', { passo }), { passo });
  });
});

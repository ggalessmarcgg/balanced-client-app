import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { valutazioneDi, valutazioneGiornata } from './valutazione.ts';

describe('valutazione della giornata', () => {
  it('positive → approvata, needs_review → da rivedere, null o sconosciuto → in attesa', () => {
    assert.equal(valutazioneDi('positive'), 'approvata');
    assert.equal(valutazioneDi('needs_review'), 'daRivedere');
    assert.equal(valutazioneDi(null), 'inAttesa');
    assert.equal(valutazioneDi(undefined), 'inAttesa');
    assert.equal(valutazioneDi('altro'), 'inAttesa');
  });
  it('giornata condivisa nel percorso: la valutazione della nutrizionista', () => {
    assert.equal(valutazioneGiornata({ status: 'submitted', review_status: 'positive' }), 'approvata');
    assert.equal(valutazioneGiornata({ status: 'submitted', review_status: 'needs_review' }), 'daRivedere');
    assert.equal(valutazioneGiornata({ status: 'submitted', review_status: null }), 'inAttesa');
  });
  it('giornata condivisa fuori dal percorso: sempre in attesa (cerchio bianco), qualunque sia review_status', () => {
    assert.equal(valutazioneGiornata({ status: 'outside_path', review_status: null }), 'inAttesa');
    assert.equal(valutazioneGiornata({ status: 'outside_path', review_status: 'positive' }), 'inAttesa');
    assert.equal(valutazioneGiornata({ status: 'outside_path', review_status: 'needs_review' }), 'inAttesa');
  });
});

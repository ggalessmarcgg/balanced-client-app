import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fuoriPercorso, giornataCondivisa, STATI_CONDIVISA, statoRiga } from './letture.ts';

describe('giornata condivisa: un solo punto', () => {
  it('condivisa nel percorso (submitted) oppure fuori dal percorso (outside_path)', () => {
    assert.equal(giornataCondivisa('submitted'), true);
    assert.equal(giornataCondivisa('outside_path'), true);
    assert.deepEqual([...STATI_CONDIVISA], ['submitted', 'outside_path']);
  });
  it('una bozza, un valore sconosciuto o assente non sono una giornata condivisa', () => {
    assert.equal(giornataCondivisa('draft'), false);
    assert.equal(giornataCondivisa('altro'), false);
    assert.equal(giornataCondivisa(''), false);
    assert.equal(giornataCondivisa(null), false);
    assert.equal(giornataCondivisa(undefined), false);
  });
  it('statoRiga tiene i tre valori del database e porta a bozza tutto il resto', () => {
    assert.equal(statoRiga('submitted'), 'submitted');
    assert.equal(statoRiga('outside_path'), 'outside_path');
    assert.equal(statoRiga('draft'), 'draft');
    assert.equal(statoRiga('altro'), 'draft');
  });
  it('fuori dal percorso solo outside_path', () => {
    assert.equal(fuoriPercorso('outside_path'), true);
    assert.equal(fuoriPercorso('submitted'), false);
    assert.equal(fuoriPercorso('draft'), false);
    assert.equal(fuoriPercorso(null), false);
  });
});

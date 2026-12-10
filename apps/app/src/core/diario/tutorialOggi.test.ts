import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { GiornoSettimana } from './settimana.ts';
import { NESSUN_TUTORIAL_DI_OGGI_VISTO, chiaveTutorialOggi, settimanaConGiornateValutate, tutorialOggiCheSpetta, tutorialOggiVistiDa } from './tutorialOggi.ts';

const giorno = (stato: GiornoSettimana['stato'], valutazione?: GiornoSettimana['valutazione']): GiornoSettimana => ({ data: '2026-12-08', iniziale: 'M', stato, condiviso: stato !== 'nonCondiviso' && stato !== 'futuro' && stato !== 'oggi', valutazione }) as GiornoSettimana;

describe('tutorial di Oggi', () => {
  it('giornate valutate: almeno un giorno condiviso diverso da oggi, approvato o da rivedere', () => {
    assert.equal(settimanaConGiornateValutate([giorno('nonCondiviso'), giorno('oggi'), giorno('futuro')]), false);
    assert.equal(settimanaConGiornateValutate([giorno('condiviso', 'inAttesa')]), false);
    assert.equal(settimanaConGiornateValutate([giorno('condiviso', 'approvata')]), true);
    assert.equal(settimanaConGiornateValutate([giorno('condivisoDaLeggere', 'daRivedere')]), true);
    assert.equal(settimanaConGiornateValutate([giorno('condivisoLetto', 'approvata')]), true);
    // Oggi condiviso e già valutato non basta: il cerchio di oggi resta quello di "oggi".
    assert.equal(settimanaConGiornateValutate([giorno('oggiLetto', 'approvata'), giorno('oggiDaLeggere', 'daRivedere')]), false);
  });

  it('prima del percorso: il tutorial del diario, una sola volta', () => {
    assert.equal(tutorialOggiCheSpetta(NESSUN_TUTORIAL_DI_OGGI_VISTO, { primaDelPercorso: true, giornateValutate: false }), 'diario');
    assert.equal(tutorialOggiCheSpetta({ diario: true, legenda: false }, { primaDelPercorso: true, giornateValutate: false }), null);
    // Per l'abbonato il tutorial del diario non spetta mai.
    assert.equal(tutorialOggiCheSpetta(NESSUN_TUTORIAL_DI_OGGI_VISTO, { primaDelPercorso: false, giornateValutate: false }), null);
  });

  it('legenda: per chiunque, alla prima settimana con giornate valutate, una sola volta', () => {
    assert.equal(tutorialOggiCheSpetta(NESSUN_TUTORIAL_DI_OGGI_VISTO, { primaDelPercorso: false, giornateValutate: true }), 'legenda');
    assert.equal(tutorialOggiCheSpetta({ diario: true, legenda: false }, { primaDelPercorso: true, giornateValutate: true }), 'legenda');
    assert.equal(tutorialOggiCheSpetta({ diario: false, legenda: true }, { primaDelPercorso: false, giornateValutate: true }), null);
  });

  it('se spetterebbero entrambi viene prima il diario: la legenda resta per l\'apertura successiva', () => {
    assert.equal(tutorialOggiCheSpetta(NESSUN_TUTORIAL_DI_OGGI_VISTO, { primaDelPercorso: true, giornateValutate: true }), 'diario');
  });

  it('visti: valore salvato per cliente; assente, illeggibile o di altra forma = nessuno visto', () => {
    assert.equal(chiaveTutorialOggi('c1'), 'balanced.oggi.tutorial.c1');
    assert.deepEqual(tutorialOggiVistiDa(null), { diario: false, legenda: false });
    assert.deepEqual(tutorialOggiVistiDa('{"diario":true}'), { diario: true, legenda: false });
    assert.deepEqual(tutorialOggiVistiDa('{"diario":true,"legenda":true}'), { diario: true, legenda: true });
    assert.deepEqual(tutorialOggiVistiDa('non json'), { diario: false, legenda: false });
    assert.deepEqual(tutorialOggiVistiDa('{"legenda":"sì"}'), { diario: false, legenda: false });
    assert.deepEqual(tutorialOggiVistiDa('null'), { diario: false, legenda: false });
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { giorniSettimana, type GiornoSettimana } from './settimana.ts';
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

describe('tutorial di Oggi e giornate fuori dal percorso (outside_path)', () => {
  const riga = (submission_date: string, status: string, review_status: string | null = null) => ({ submission_date, status, nutritionist_comment: null, comment_acknowledged: null, review_status });

  it('una settimana di sole giornate fuori dal percorso non fa comparire la legenda, nemmeno con una valutazione scritta', () => {
    const giorni = giorniSettimana('2026-12-11', [riga('2026-12-07', 'outside_path'), riga('2026-12-08', 'outside_path', 'positive'), riga('2026-12-09', 'outside_path', 'needs_review')]);
    assert.equal(settimanaConGiornateValutate(giorni), false);
    assert.equal(tutorialOggiCheSpetta({ diario: true, legenda: false }, { primaDelPercorso: true, giornateValutate: settimanaConGiornateValutate(giorni) }), null);
  });
  it('una giornata del percorso valutata accanto a quelle fuori dal percorso la fa comparire', () => {
    const giorni = giorniSettimana('2026-12-11', [riga('2026-12-07', 'outside_path'), riga('2026-12-08', 'submitted', 'positive')]);
    assert.equal(settimanaConGiornateValutate(giorni), true);
  });
  it('oggi condiviso fuori dal percorso è una giornata già condivisa: la Card settimana lo dà apribile', () => {
    const oggi = giorniSettimana('2026-12-11', [riga('2026-12-11', 'outside_path')]).find((g) => g.data === '2026-12-11');
    assert.equal(oggi?.condiviso, true);
    assert.equal(oggi?.stato, 'oggi');
  });
});

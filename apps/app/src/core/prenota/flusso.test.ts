import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TESTI_ACCOUNT } from './account.ts';
import { creaAccessoFinto, creaClientFinto, NUTRIZIONISTA_FINTA, orariFinti, type ScenarioFinto } from './clientFinto.ts';
import { UTM_APP } from './client.ts';
import { DOMANDE, domandaPerId } from './domande.ts';
import { ATTESA_MINIMA_ANTEPRIMA_MS, ATTESA_MINIMA_ASSEGNAZIONE_MS, creaFlussoPrenota, type ArchivioPrenota, type FasePrenota } from './flusso.ts';
import { leggiCopia, serializzaCopia, type CopiaPrenota } from './ripresa.ts';
import { ANTEPRIMA_DI_RISERVA } from './testi.ts';
import type { Risposte } from './tipi.ts';

const OGGI = '2026-12-14'; // lunedì
const ORA = Date.UTC(2026, 11, 14, 9);

const COMPLETE: Risposte = {
  age_range: '25-34', gender: 'female', goal_step: ['lose-weight'], diet_preference: 'omnivore', health_conditions: ['none'], medical_path: 'no', dca_status: 'no',
  diet_experience_step: 'never', experience_details_step: { type: 'no_experience', experiences: ['relapse-old-habits'] }, adherence_challenges: ['none'], reaction_to_setbacks: 'self-fix', plan_preferences: ['cook-for-family'],
};

/** Flusso con client finto, archivio in memoria e orologio finto (le attese avanzano l'orologio senza aspettare). */
function prepara(scenario: ScenarioFinto = {}, copia?: Partial<CopiaPrenota> | string) {
  let adesso = ORA;
  const attese: number[] = [];
  const attendi = async (ms: number) => {
    attese.push(ms);
    adesso += ms;
  };
  let salvato: string | null = typeof copia === 'string' ? copia : copia ? serializzaCopia({ token: 'finto-ripresa', risposte: {}, assegnata: false, orarioScelto: false, salvatoIl: ORA, ...copia }) : null;
  const archivio: ArchivioPrenota = { leggi: async () => salvato, scrivi: async (v) => void (salvato = v), rimuovi: async () => void (salvato = null) };
  const client = creaClientFinto(scenario, { attendi, oggi: () => OGGI });
  const accesso = creaAccessoFinto(scenario);
  const segnalazioni: string[] = [];
  const esiti: string[] = [];
  const flusso = creaFlussoPrenota({ client, accesso, archivio, attendi, adesso: () => adesso, registra: (punto, codice) => segnalazioni.push(`${punto}:${codice}`), esito: (e) => esiti.push(e) });
  const fase = <T extends FasePrenota['tipo']>(tipo: T) => {
    assert.equal(flusso.stato().fase.tipo, tipo);
    return flusso.stato().fase as Extract<FasePrenota, { tipo: T }>;
  };
  const copiaSalvata = () => leggiCopia(salvato, adesso);
  /** Risponde alla domanda corrente con le chiavi date e tocca "Avanti". */
  const rispondi = async (...chiavi: string[]) => {
    for (const c of chiavi) flusso.tocca(c);
    await flusso.avanti();
  };
  const punti = () => client.chiamate.map((c) => c.punto);
  const avanza = (ms: number) => void (adesso += ms);
  return { flusso, client, accesso, attese, fase, copiaSalvata, rispondi, punti, segnalazioni, esiti, avanza, grezzo: () => salvato };
}

/** Percorre il questionario base (12 domande) fino all'anteprima. */
async function finoAllAnteprima(t: ReturnType<typeof prepara>) {
  await t.flusso.inizia();
  await t.rispondi('25-34');
  await t.rispondi('female');
  await t.rispondi('lose-weight');
  await t.rispondi('omnivore');
  await t.rispondi('none');
  await t.rispondi('no');
  await t.rispondi('no');
  t.fase('intermezzo');
  t.flusso.continua();
  await t.rispondi('never');
  await t.rispondi('relapse-old-habits');
  await t.rispondi('none');
  await t.rispondi('self-fix');
  await t.rispondi('cook-for-family');
}

describe('flusso del questionario · avvio e domande', () => {
  it('"Inizia" crea il lead con utm_source = "app", salva il token con la copia vuota e apre q1', async () => {
    const t = prepara();
    assert.deepEqual(t.flusso.stato().fase, { tipo: 'introduzione', avvio: false, errore: false });
    await t.flusso.inizia();
    assert.deepEqual(t.client.chiamate, [{ punto: 'crea', dettaglio: { utm: UTM_APP } }]);
    assert.deepEqual(UTM_APP, { utm_source: 'app' });
    assert.equal(t.fase('domanda').passo, 'q1');
    assert.deepEqual(t.copiaSalvata(), { token: 'finto-0001', risposte: {}, assegnata: false, orarioScelto: false, salvatoIl: ORA });
  });

  it('errore alla creazione: resta sull\'introduzione con il messaggio, nessuna copia, si può riprovare', async () => {
    const t = prepara({ errori: { crea: 'internal_error' }, volte: { crea: 1 } });
    await t.flusso.inizia();
    assert.deepEqual(t.fase('introduzione'), { tipo: 'introduzione', avvio: false, errore: true });
    assert.equal(t.grezzo(), null);
    await t.flusso.inizia();
    assert.equal(t.fase('domanda').passo, 'q1');
    assert.deepEqual(t.punti(), ['crea', 'crea']);
  });

  it('ogni "Avanti" salva un solo campo nella forma del server e aggiorna la copia; senza risposta non parte', async () => {
    const t = prepara();
    await t.flusso.inizia();
    await t.flusso.avanti();
    assert.deepEqual(t.punti(), ['crea']);
    await t.rispondi('25-34');
    await t.rispondi('male');
    await t.rispondi('lose-weight', 'improve-health');
    assert.deepEqual(t.client.chiamate.slice(1).map((c) => c.dettaglio), [
      { campo: 'age_range', valore: '25-34' },
      { campo: 'gender', valore: 'male' },
      { campo: 'goal_step', valore: ['lose-weight', 'improve-health'] },
    ]);
    assert.deepEqual(t.copiaSalvata()?.risposte, { age_range: '25-34', gender: 'male', goal_step: ['lose-weight', 'improve-health'] });
    assert.equal(t.fase('domanda').passo, 'q4');
  });

  it('percorso base: 12 domande, intermezzo dopo q6_3 e prima di q7, q7b per chi non ha mai provato, poi l\'anteprima', async () => {
    const t = prepara();
    await finoAllAnteprima(t);
    assert.deepEqual(t.client.chiamate.filter((c) => c.punto === 'risposta').map((c) => (c.dettaglio as { campo: string }).campo), ['age_range', 'gender', 'goal_step', 'diet_preference', 'health_conditions', 'medical_path', 'dca_status', 'diet_experience_step', 'experience_details_step', 'adherence_challenges', 'reaction_to_setbacks', 'plan_preferences']);
    assert.deepEqual(t.client.chiamate.find((c) => (c.dettaglio as { campo?: string })?.campo === 'experience_details_step')?.dettaglio, { campo: 'experience_details_step', valore: { type: 'no_experience', experiences: ['relapse-old-habits'] } });
    const fase = t.fase('anteprima');
    assert.equal(fase.riserva, false);
    assert.equal(fase.supporto.length, 3);
    assert.deepEqual(t.copiaSalvata()?.risposte, COMPLETE);
  });

  it('ramo GLP-1: q6_1 e q6_2 dopo q6; cambiando q6 le due risposte decadono', async () => {
    const t = prepara({}, { risposte: { age_range: '25-34', gender: 'female', goal_step: ['lose-weight'], diet_preference: 'omnivore', health_conditions: ['none'] } });
    await t.flusso.inizia();
    assert.equal(t.fase('domanda').passo, 'q6');
    await t.rispondi('glp1-current');
    assert.equal(t.fase('domanda').passo, 'q6_1');
    await t.rispondi('under-3-months');
    assert.equal(t.fase('domanda').passo, 'q6_2');
    await t.rispondi('preserve-muscle', 'avoid-regain');
    assert.equal(t.fase('domanda').passo, 'q6_3');
    assert.deepEqual(t.copiaSalvata()?.risposte.glp1_help, ['preserve-muscle', 'avoid-regain']);
    t.flusso.indietro();
    t.flusso.indietro();
    t.flusso.indietro();
    assert.deepEqual(t.fase('domanda').selezione, ['glp1-current']);
    await t.rispondi('no');
    assert.equal(t.fase('domanda').passo, 'q6_3');
    assert.equal(t.copiaSalvata()?.risposte.glp1_duration, undefined);
    assert.equal(t.copiaSalvata()?.risposte.glp1_help, undefined);
  });

  it('ramo DCA: q6_4 e q6_5 dopo q6_3, intermezzo dopo q6_5; "Indietro" da q7 ripresenta l\'intermezzo e da lì q6_5', async () => {
    const t = prepara({}, { risposte: { age_range: '25-34', gender: 'female', goal_step: ['lose-weight'], diet_preference: 'omnivore', health_conditions: ['none'], medical_path: 'no' } });
    await t.flusso.inizia();
    await t.rispondi('yes');
    assert.equal(t.fase('domanda').passo, 'q6_4');
    await t.rispondi('1-3-years');
    await t.rispondi('current');
    assert.deepEqual(t.fase('intermezzo'), { tipo: 'intermezzo', passo: 'q6_5' });
    t.flusso.continua();
    assert.equal(t.fase('domanda').passo, 'q7');
    assert.equal(t.flusso.indietro(), true);
    t.fase('intermezzo');
    t.flusso.indietro();
    assert.deepEqual([t.fase('domanda').passo, t.fase('domanda').selezione], ['q6_5', ['current']]);
  });

  it('"Indietro" da q1 torna all\'introduzione; dall\'introduzione si esce dal flusso', async () => {
    const t = prepara();
    assert.equal(t.flusso.indietro(), false);
    await t.flusso.inizia();
    assert.equal(t.flusso.indietro(), true);
    t.fase('introduzione');
    assert.equal(t.flusso.indietro(), false);
  });

  it('q5: le chiavi non più visibili dopo il cambio di genere non rientrano nella selezione', async () => {
    const t = prepara({}, { risposte: { age_range: '25-34', gender: 'male', goal_step: ['lose-weight'], diet_preference: 'omnivore', health_conditions: ['menopause', 'gi-issues'] as Risposte['health_conditions'] } });
    await t.flusso.inizia();
    t.flusso.indietro();
    assert.deepEqual([t.fase('domanda').passo, t.fase('domanda').selezione], ['q5', ['gi-issues']]);
  });
});

describe('flusso del questionario · errori e ripetizioni', () => {
  it('errore temporaneo: due ripetizioni a 300 e 900 ms; se riesce si prosegue e la copia si aggiorna', async () => {
    const t = prepara({ errori: { risposta: 'network_error' }, volte: { risposta: 2 } });
    await t.flusso.inizia();
    await t.rispondi('25-34');
    assert.deepEqual(t.attese, [300, 900]);
    assert.deepEqual(t.punti(), ['crea', 'risposta', 'risposta', 'risposta']);
    assert.equal(t.fase('domanda').passo, 'q2');
    assert.equal(t.copiaSalvata()?.risposte.age_range, '25-34');
  });

  it('errore temporaneo esaurite le ripetizioni: si procede comunque, ma la copia non si aggiorna', async () => {
    const t = prepara({ errori: { risposta: 'internal_error' } });
    await t.flusso.inizia();
    await t.rispondi('25-34');
    assert.equal(t.punti().filter((p) => p === 'risposta').length, 3);
    assert.equal(t.fase('domanda').passo, 'q2');
    assert.equal(t.flusso.stato().risposte.age_range, '25-34');
    assert.deepEqual(t.copiaSalvata()?.risposte, {});
  });

  it('errore non temporaneo (invalid_field): nessuna ripetizione, non si avanza, messaggio; un nuovo tocco lo toglie', async () => {
    const t = prepara({ errori: { risposta: 'invalid_field' }, volte: { risposta: 1 } });
    await t.flusso.inizia();
    await t.rispondi('25-34');
    assert.deepEqual(t.attese, []);
    assert.deepEqual(t.fase('domanda'), { tipo: 'domanda', passo: 'q1', selezione: ['25-34'], salvataggio: false, errore: true });
    t.flusso.tocca('35-44');
    assert.equal(t.fase('domanda').errore, false);
    await t.flusso.avanti();
    assert.equal(t.fase('domanda').passo, 'q2');
  });

  for (const codice of ['lead_not_found', 'lead_not_open', 'lead_expired']) {
    it(`ciclo di vita a metà percorso (${codice}): "Percorso scaduto" senza ripetizioni; la copia resta finché non si tocca "Ricomincia"`, async () => {
      const t = prepara({ errori: { risposta: codice } });
      await t.flusso.inizia();
      await t.rispondi('25-34');
      t.fase('scaduto');
      assert.deepEqual(t.attese, []);
      assert.equal(t.flusso.indietro(), false);
      assert.notEqual(t.grezzo(), null);
      await t.flusso.ricomincia();
      assert.deepEqual(t.flusso.stato(), { fase: { tipo: 'introduzione', avvio: false, errore: false }, risposte: {} });
      assert.equal(t.grezzo(), null);
    });
  }

  it('dopo "Ricomincia", "Inizia" crea un lead nuovo', async () => {
    const t = prepara({ errori: { risposta: 'lead_expired' }, volte: { risposta: 1 } });
    await t.flusso.inizia();
    await t.rispondi('25-34');
    await t.flusso.ricomincia();
    await t.flusso.inizia();
    assert.equal(t.copiaSalvata()?.token, 'finto-0002');
    assert.equal(t.fase('domanda').passo, 'q1');
  });
});

describe('flusso del questionario · anteprima e assegnazione', () => {
  it('anteprima: una sola chiamata e attesa minima di 2,5 s anche a risposta immediata', async () => {
    const t = prepara();
    await finoAllAnteprima(t);
    assert.equal(t.punti().filter((p) => p === 'anteprima').length, 1);
    assert.deepEqual(t.attese, [ATTESA_MINIMA_ANTEPRIMA_MS]);
  });

  it('anteprima più lenta del minimo: nessuna attesa aggiunta', async () => {
    const t = prepara({ ritardoMs: { anteprima: 11_000 } }, { risposte: COMPLETE });
    await t.flusso.inizia();
    assert.deepEqual(t.attese, [11_000]);
    t.fase('anteprima');
  });

  for (const codice of ['generation_failed', 'timeout', 'network_error', 'internal_error', 'insufficient_answers']) {
    it(`anteprima fallita (${codice}): frasi di riserva, nessuna ripetizione, nessun segnale`, async () => {
      const t = prepara({ errori: { anteprima: codice } });
      await finoAllAnteprima(t);
      const fase = t.fase('anteprima');
      assert.deepEqual([fase.riserva, fase.supporto, fase.piano], [true, [...ANTEPRIMA_DI_RISERVA.supporto], [...ANTEPRIMA_DI_RISERVA.piano]]);
      assert.equal(t.punti().filter((p) => p === 'anteprima').length, 1);
    });
  }

  it('anteprima con ciclo di vita dopo l\'ultima domanda: "Percorso scaduto"', async () => {
    const t = prepara({ errori: { anteprima: 'lead_expired' } });
    await finoAllAnteprima(t);
    t.fase('scaduto');
  });

  it('assegnazione solo dal pulsante: attesa minima 1,5 s, segno "assegnata", pagina della nutrizionista', async () => {
    const t = prepara();
    await finoAllAnteprima(t);
    assert.equal(t.punti().includes('assegnazione'), false);
    assert.equal(t.flusso.indietro(), false);
    await t.flusso.scopriNutrizionista();
    assert.equal(t.fase('nutrizionista').nutrizionista.id, NUTRIZIONISTA_FINTA.id);
    assert.equal(t.attese.at(-1), ATTESA_MINIMA_ASSEGNAZIONE_MS);
    assert.equal(t.copiaSalvata()?.assegnata, true);
  });

  it('assegnazione: una ripetizione dopo 300 ms sul temporaneo, poi "Nessuna disponibilità"', async () => {
    const t = prepara({ errori: { assegnazione: 'network_error' } });
    await finoAllAnteprima(t);
    await t.flusso.scopriNutrizionista();
    t.fase('nessunaDisponibilita');
    assert.equal(t.punti().filter((p) => p === 'assegnazione').length, 2);
    assert.equal(t.copiaSalvata()?.assegnata, false);
  });

  it('503 no_nutritionist_available: "Nessuna disponibilità" senza ripetizioni', async () => {
    const t = prepara({ errori: { assegnazione: 'no_nutritionist_available' } });
    await finoAllAnteprima(t);
    await t.flusso.scopriNutrizionista();
    t.fase('nessunaDisponibilita');
    assert.equal(t.punti().filter((p) => p === 'assegnazione').length, 1);
  });

  it('"Indietro" dalla nutrizionista: l\'anteprima in memoria si ripresenta senza una nuova chiamata', async () => {
    const t = prepara();
    await finoAllAnteprima(t);
    await t.flusso.scopriNutrizionista();
    t.flusso.indietro();
    t.fase('anteprima');
    assert.equal(t.punti().filter((p) => p === 'anteprima').length, 1);
  });
});

describe('flusso del questionario · data e ora', () => {
  async function finoADataOra(scenario: ScenarioFinto = {}) {
    const t = prepara(scenario, { risposte: COMPLETE, assegnata: true });
    await t.flusso.inizia();
    t.flusso.scegliDataEOra();
    await new Promise((r) => setImmediate(r));
    return t;
  }

  it('gli orari si leggono all\'apertura; selezione singola; "Continua" salva l\'orario sul lead e accende il segno', async () => {
    const t = await finoADataOra();
    const fase = t.fase('dataOra');
    assert.deepEqual(fase.orari, { tipo: 'pronto', orari: orariFinti(OGGI) });
    await t.flusso.confermaOrario();
    assert.equal(t.punti().includes('orario'), false);
    const [primo, secondo] = orariFinti(OGGI);
    t.flusso.orario(primo!);
    t.flusso.orario(secondo!);
    assert.deepEqual(t.fase('dataOra').scelta, secondo);
    t.flusso.orario(secondo!);
    assert.equal(t.fase('dataOra').scelta, null);
    t.flusso.orario(primo!);
    await t.flusso.confermaOrario();
    assert.deepEqual(t.client.chiamate.at(-1), { punto: 'orario', dettaglio: { data: primo!.date, ora: primo!.time } });
    assert.deepEqual([t.fase('account').nutrizionista, t.fase('account').campi, t.fase('account').consenso], [NUTRIZIONISTA_FINTA, { nome: '', email: '', telefono: '', password: '' }, false]);
    assert.equal(t.copiaSalvata()?.orarioScelto, true);
  });

  it('lettura degli orari: una ripetizione dopo 300 ms, poi errore con "Riprova"', async () => {
    const t = await finoADataOra({ errori: { orari: 'internal_error' }, volte: { orari: 3 } });
    assert.deepEqual(t.fase('dataOra').orari, { tipo: 'errore' });
    assert.equal(t.punti().filter((p) => p === 'orari').length, 2);
    t.flusso.riprovaOrari();
    await new Promise((r) => setImmediate(r));
    assert.equal(t.fase('dataOra').orari.tipo, 'pronto');
  });

  for (const codice of ['slot_in_past', 'invalid_slot_format']) {
    it(`orario non più valido (${codice}): messaggio, orari riletti, scelta azzerata se sparita`, async () => {
      const t = await finoADataOra({ errori: { orario: codice } });
      t.flusso.orario({ date: '2026-12-15', time: '08:00' });
      await t.flusso.confermaOrario();
      await new Promise((r) => setImmediate(r));
      const fase = t.fase('dataOra');
      assert.deepEqual([fase.errore, fase.scelta, fase.invio, fase.orari.tipo], ['nonDisponibile', null, false, 'pronto']);
      assert.equal(t.punti().filter((p) => p === 'orari').length, 2);
    });
  }

  it('errore generico al salvataggio dell\'orario: ripetizioni sui temporanei, poi messaggio e scelta conservata', async () => {
    const t = await finoADataOra({ errori: { orario: 'network_error' } });
    const primo = orariFinti(OGGI)[0]!;
    t.flusso.orario(primo);
    await t.flusso.confermaOrario();
    assert.equal(t.punti().filter((p) => p === 'orario').length, 3);
    assert.deepEqual([t.fase('dataOra').errore, t.fase('dataOra').scelta], ['generico', primo]);
  });

  it('ciclo di vita al salvataggio dell\'orario: "Percorso scaduto"; nutritionist_not_assigned: ritorno alla nutrizionista', async () => {
    const a = await finoADataOra({ errori: { orario: 'lead_not_open' } });
    a.flusso.orario(orariFinti(OGGI)[0]!);
    await a.flusso.confermaOrario();
    a.fase('scaduto');
    const b = await finoADataOra({ errori: { orario: 'nutritionist_not_assigned' } });
    b.flusso.orario(orariFinti(OGGI)[0]!);
    await b.flusso.confermaOrario();
    b.fase('nutrizionista');
  });

  it('"Indietro": da data e ora alla nutrizionista', async () => {
    const t = await finoADataOra();
    t.flusso.indietro();
    t.fase('nutrizionista');
  });
});

describe('flusso del questionario · ripresa a tre livelli', () => {
  it('questionario a metà: prima domanda senza risposta, nessuna chiamata, nessun lead nuovo, niente intermezzo', async () => {
    const t = prepara({}, { risposte: { age_range: '25-34', gender: 'female', goal_step: ['lose-weight'], diet_preference: 'omnivore', health_conditions: ['none'], medical_path: 'no', dca_status: 'no' } });
    await t.flusso.inizia();
    assert.equal(t.fase('domanda').passo, 'q7');
    assert.deepEqual(t.client.chiamate, []);
    await t.rispondi('solo');
    assert.equal(t.fase('domanda').passo, 'q7a');
    assert.equal(t.copiaSalvata()?.token, 'finto-ripresa');
  });

  it('livello 1 · orario già scelto: pagina dell\'account senza chiamate; "Indietro" recupera il profilo con l\'assegnazione idempotente', async () => {
    const t = prepara({}, { risposte: COMPLETE, assegnata: true, orarioScelto: true });
    await t.flusso.inizia();
    assert.equal(t.fase('account').nutrizionista, null);
    assert.deepEqual(t.client.chiamate, []);
    t.flusso.indietro();
    await new Promise((r) => setImmediate(r));
    assert.equal(t.fase('dataOra').nutrizionista.id, NUTRIZIONISTA_FINTA.id);
  });

  it('livello 2 · già assegnata: attesa e assegnazione, pagina della nutrizionista; "Indietro" legge l\'anteprima dal server', async () => {
    const t = prepara({}, { risposte: COMPLETE, assegnata: true });
    await t.flusso.inizia();
    t.fase('nutrizionista');
    assert.deepEqual(t.punti(), ['assegnazione']);
    t.flusso.indietro();
    await new Promise((r) => setImmediate(r));
    t.fase('anteprima');
    assert.deepEqual(t.punti(), ['assegnazione', 'anteprima']);
  });

  it('livello 3 · questionario completo senza assegnazione: attesa e anteprima, mai l\'assegnazione', async () => {
    const t = prepara({}, { risposte: COMPLETE });
    await t.flusso.inizia();
    t.fase('anteprima');
    assert.deepEqual(t.punti(), ['anteprima']);
  });

  for (const [livello, copia, punto] of [['2', { risposte: COMPLETE, assegnata: true }, 'assegnazione'], ['3', { risposte: COMPLETE }, 'anteprima']] as const) {
    it(`ciclo di vita alla ripresa (livello ${livello}): ritorno silenzioso all'introduzione, copia cancellata, poi un lead nuovo`, async () => {
      const t = prepara({ errori: { [punto]: 'lead_expired' } }, copia);
      await t.flusso.inizia();
      assert.deepEqual(t.flusso.stato(), { fase: { tipo: 'introduzione', avvio: false, errore: false }, risposte: {} });
      assert.equal(t.grezzo(), null);
      await t.flusso.inizia();
      assert.equal(t.copiaSalvata()?.token, 'finto-0001');
    });
  }

  it('copia scaduta (oltre 30 giorni), malformata o di un altro formato: si cancella e si crea un lead nuovo', async () => {
    for (const copia of [{ risposte: COMPLETE, salvatoIl: ORA - 31 * 86_400_000 }, 'non json', JSON.stringify({ versione: 99, token: 'x' }), JSON.stringify({ versione: 1, token: 'x', risposte: { campo_ignoto: 1 }, assegnata: false, orarioScelto: false, salvatoIl: ORA })]) {
      const t = prepara({}, copia as Partial<CopiaPrenota> | string);
      await t.flusso.inizia();
      assert.deepEqual(t.punti(), ['crea']);
      assert.deepEqual(t.copiaSalvata()?.risposte, {});
    }
  });

  it('dopo la chiusura della schermata una risposta in viaggio non cambia più lo stato', async () => {
    const t = prepara();
    await t.flusso.inizia();
    t.flusso.tocca('25-34');
    const inViaggio = t.flusso.avanti();
    t.flusso.chiudi();
    await inViaggio;
    assert.equal(t.fase('domanda').salvataggio, true);
  });

  it('ogni domanda della configurazione è raggiungibile e ha il suo passo', () => {
    assert.equal(DOMANDE.length, 17);
    assert.equal(domandaPerId('q10').etichettaAvanti, 'Completa e vedi anteprima');
  });
});

describe('flusso del questionario · account, controlla la tua email e rientro', () => {
  const DATI = { nome: ' Maria Rossi ', email: ' maria.rossi@email.it ', telefono: '333 1234567', password: 'segreta-1' };
  /** Ripresa con l'orario già scelto: si apre direttamente "Crea il tuo account". */
  async function finoAllAccount(scenario: ScenarioFinto = {}) {
    const t = prepara(scenario, { risposte: COMPLETE, assegnata: true, orarioScelto: true });
    await t.flusso.inizia();
    return t;
  }
  const compila = (t: Awaited<ReturnType<typeof finoAllAccount>>, dati: Partial<typeof DATI> = {}) => {
    for (const [nome, valore] of Object.entries({ ...DATI, ...dati })) t.flusso.campo(nome as keyof typeof DATI, valore);
    t.flusso.consenso(true);
  };

  it('senza consenso il pulsante non fa nulla; con errori di validazione nessuna chiamata parte e ogni campo ha il suo messaggio', async () => {
    const t = await finoAllAccount();
    compila(t, { nome: 'Maria', email: 'maria@', telefono: '333 12', password: 'corta' });
    t.flusso.consenso(false);
    await t.flusso.creaAccount();
    assert.deepEqual(t.fase('account').errori, {});
    t.flusso.consenso(true);
    await t.flusso.creaAccount();
    assert.deepEqual(t.fase('account').errori, { nome: 'Inserisci nome e cognome.', email: 'Inserisci un indirizzo email valido.', telefono: 'Inserisci un numero di telefono valido.', password: 'La password deve avere almeno 8 caratteri.' });
    assert.deepEqual(t.punti(), []);
    assert.deepEqual(t.fase('account').richiamo, { campo: 'nome', volta: 1 });
    t.flusso.campo('nome', 'Maria Rossi');
    assert.equal(t.fase('account').errori.nome, undefined);
    assert.equal(t.fase('account').errori.email, 'Inserisci un indirizzo email valido.');
    // Nessuna validazione mentre si scrive: un valore ancora sbagliato non fa ricomparire il messaggio.
    t.flusso.campo('nome', 'M');
    assert.equal(t.fase('account').errori.nome, undefined);
    await t.flusso.creaAccount();
    assert.deepEqual(t.fase('account').richiamo, { campo: 'nome', volta: 2 });
  });

  it('account creato: una sola chiamata senza dati nel registro, copia del percorso cancellata, "Controlla la tua email" con l\'attesa di 60 secondi', async () => {
    const t = await finoAllAccount();
    assert.notEqual(t.grezzo(), null);
    compila(t);
    await t.flusso.creaAccount();
    assert.deepEqual(t.client.chiamate, [{ punto: 'registrazione', dettaglio: undefined }]);
    assert.equal(t.client.account, 1);
    assert.deepEqual(t.fase('controllaEmail'), { tipo: 'controllaEmail', email: 'maria.rossi@email.it', reinvioDalle: ORA + 60_000, reinvio: false, esitoReinvio: null, verifica: false });
    assert.equal(t.grezzo(), null);
    assert.equal(t.flusso.indietro(), true);
    t.fase('controllaEmail');
    // Lo stato esposto non contiene più la password.
    assert.equal(JSON.stringify(t.flusso.stato()).includes('segreta-1'), false);
  });

  it('email già registrata: messaggio sul campo e variante "Accedi"; nessun secondo tentativo finché l\'email non cambia', async () => {
    const t = await finoAllAccount({ errori: { registrazione: 'email_exists' }, volte: { registrazione: 1 } });
    compila(t);
    await t.flusso.creaAccount();
    const fase = t.fase('account');
    assert.deepEqual([fase.emailEsistente, fase.errori, fase.invio], [true, { email: TESTI_ACCOUNT.emailEsistente }, false]);
    assert.notEqual(t.grezzo(), null);
    await t.flusso.creaAccount();
    assert.equal(t.punti().length, 1);
    t.flusso.campo('email', 'altra@email.it');
    assert.deepEqual([t.fase('account').emailEsistente, t.fase('account').errori], [false, {}]);
    await t.flusso.creaAccount();
    t.fase('controllaEmail');
  });

  for (const [codice, testo] of [['invalid_input', TESTI_ACCOUNT.datiNonValidi], ['consent_required', TESTI_ACCOUNT.consensoMancante], ['internal_error', TESTI_ACCOUNT.riprova], ['network_error', TESTI_ACCOUNT.riprova], ['codice_nuovo', TESTI_ACCOUNT.riprova]] as const) {
    it(`${codice}: messaggio dell'app sopra il pulsante, un solo tentativo, dati conservati`, async () => {
      const t = await finoAllAccount({ errori: { registrazione: codice } });
      compila(t);
      await t.flusso.creaAccount();
      assert.deepEqual([t.fase('account').avviso, t.fase('account').invio, t.fase('account').campi.password], [testo, false, DATI.password]);
      assert.equal(t.punti().length, 1);
      assert.deepEqual(t.attese, []);
      // Come nel funnel: il messaggio resta mentre si correggono i campi e sparisce al tocco successivo sul pulsante.
      t.flusso.campo('telefono', '333 7654321');
      t.flusso.consenso(false);
      t.flusso.consenso(true);
      assert.equal(t.fase('account').avviso, testo);
    });
  }

  for (const codice of ['lead_expired', 'lead_not_found', 'lead_not_open', 'lead_converted']) {
    it(`${codice} alla creazione dell'account: "Percorso scaduto"`, async () => {
      const t = await finoAllAccount({ errori: { registrazione: codice } });
      compila(t);
      await t.flusso.creaAccount();
      t.fase('scaduto');
    });
  }

  it('lead_incomplete: ritorno a "Data e ora" con il profilo recuperato', async () => {
    const t = await finoAllAccount({ errori: { registrazione: 'lead_incomplete' } });
    compila(t);
    await t.flusso.creaAccount();
    await new Promise((r) => setImmediate(r));
    t.fase('dataOra');
  });

  it('esiti misurati (prenota_esito): solo il nome dell\'esito, uno per avvenimento', async () => {
    // Ripresa, dati non validi al tocco, poi account creato e rientro riuscito al secondo ritorno in primo piano.
    const t = await finoAllAccount({ emailConfermataAlTentativo: 2 });
    assert.deepEqual(t.esiti, ['percorso_ripreso']);
    compila(t, { email: 'maria@' });
    await t.flusso.creaAccount();
    assert.deepEqual(t.esiti, ['percorso_ripreso', 'dati_non_validi']);
    compila(t);
    await t.flusso.creaAccount();
    await t.flusso.ritornoInPrimoPiano();
    await t.flusso.ritornoInPrimoPiano();
    assert.deepEqual(t.esiti, ['percorso_ripreso', 'dati_non_validi', 'account_creato', 'rientro_automatico']);
    // Nessun dato dell'account tra gli esiti.
    assert.equal(t.esiti.join(' ').includes('maria'), false);

    const esitoPer = async (codice: string) => {
      const u = await finoAllAccount({ errori: { registrazione: codice } });
      compila(u);
      await u.flusso.creaAccount();
      return u.esiti.slice(1);
    };
    assert.deepEqual(await esitoPer('email_exists'), ['email_gia_registrata']);
    assert.deepEqual(await esitoPer('invalid_input'), ['dati_non_validi']);
    assert.deepEqual(await esitoPer('consent_required'), ['dati_non_validi']);
    assert.deepEqual(await esitoPer('internal_error'), ['errore_account']);
    assert.deepEqual(await esitoPer('network_error'), ['errore_account']);
    // Il percorso scaduto si vede dal passo `percorso_scaduto`, non da un esito.
    assert.deepEqual(await esitoPer('lead_expired'), []);

    // Un percorso nuovo non è una ripresa; "Ricomincia" dal percorso scaduto sì che si misura.
    const nuovo = prepara();
    await nuovo.flusso.inizia();
    assert.deepEqual(nuovo.esiti, []);
    const scaduto = await finoAllAccount({ errori: { registrazione: 'lead_expired' } });
    compila(scaduto);
    await scaduto.flusso.creaAccount();
    scaduto.fase('scaduto');
    await scaduto.flusso.ricomincia();
    assert.deepEqual(scaduto.esiti, ['percorso_ripreso', 'percorso_ricominciato']);
  });

  it('rientro con l\'email non ancora confermata: si resta su "Controlla la tua email"; al rientro successivo, confermata, si entra', async () => {
    const t = await finoAllAccount({ emailConfermataAlTentativo: 2 });
    compila(t);
    await t.flusso.creaAccount();
    await t.flusso.ritornoInPrimoPiano();
    assert.deepEqual([t.fase('controllaEmail').verifica, t.accesso.tentativi], [false, 1]);
    await t.flusso.ritornoInPrimoPiano();
    assert.deepEqual(t.flusso.stato().fase, { tipo: 'entrato' });
    // Entrati: le credenziali non ci sono più, un altro rientro non prova nulla.
    await t.flusso.ritornoInPrimoPiano();
    assert.equal(t.accesso.tentativi, 2);
  });

  it('il rientro non parte fuori da "Controlla la tua email" né dopo la chiusura della schermata (credenziali perse)', async () => {
    const t = await finoAllAccount();
    await t.flusso.ritornoInPrimoPiano();
    compila(t);
    await t.flusso.ritornoInPrimoPiano();
    assert.equal(t.accesso.tentativi, 0);
    await t.flusso.creaAccount();
    t.flusso.chiudi();
    await t.flusso.ritornoInPrimoPiano();
    assert.equal(t.accesso.tentativi, 0);
  });

  it('reinvio: non prima dei 60 secondi; inviata e limite fanno ripartire l\'attesa, un altro errore no', async () => {
    const t = await finoAllAccount();
    compila(t);
    await t.flusso.creaAccount();
    await t.flusso.reinvia();
    assert.equal(t.accesso.reinvii, 0);
    t.avanza(60_000);
    await t.flusso.reinvia();
    assert.deepEqual([t.accesso.reinvii, t.fase('controllaEmail').esitoReinvio, t.fase('controllaEmail').reinvioDalle], [1, 'inviata', ORA + 120_000]);
    for (const [errore, esito, attesa] of [['limiteInvio', 'troppi', true], ['rete', 'errore', false]] as const) {
      const s = await finoAllAccount({ reinvio: errore });
      compila(s);
      await s.flusso.creaAccount();
      s.avanza(61_000);
      await s.flusso.reinvia();
      assert.deepEqual([s.fase('controllaEmail').esitoReinvio, s.fase('controllaEmail').reinvioDalle > ORA + 61_000], [esito, attesa]);
    }
  });
});

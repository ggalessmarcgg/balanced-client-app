import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { creaClientPrenota, intestazioni, TEMPO_MASSIMO_ANTEPRIMA_MS } from './client.ts';
import { badgeCompetenze, competenzeRichieste, profiloMostrato } from './competenze.ts';
import { NUTRIZIONISTA_FINTA, orariFinti } from './clientFinto.ts';
import { domandaPerId } from './domande.ts';
import { copiaScaduta, leggiCopia, puntoDiRipresa, risposteValide, serializzaCopia, type CopiaPrenota } from './ripresa.ts';
import { alternaRisposta, rispostaOltreIlMassimo, selezioneSalvata, selezioneValida, valorePerServer } from './selezione.ts';
import { avanzamento, opzioniVisibili, sequenzaDomande } from './sequenza.ts';
import type { Risposte } from './tipi.ts';

describe('regole delle risposte', () => {
  const q1 = domandaPerId('q1');
  const q3 = domandaPerId('q3');
  const q5 = domandaPerId('q5');
  const q6_2 = domandaPerId('q6_2');
  const q10 = domandaPerId('q10');

  it('singola: un tocco sostituisce la scelta, ritoccare la stessa la lascia; valida con esattamente una', () => {
    assert.deepEqual(alternaRisposta(q1, [], '18-24'), ['18-24']);
    assert.deepEqual(alternaRisposta(q1, ['18-24'], '25-34'), ['25-34']);
    assert.deepEqual(alternaRisposta(q1, ['18-24'], '18-24'), ['18-24']);
    assert.deepEqual([selezioneValida(q1, []), selezioneValida(q1, ['18-24'])], [false, true]);
  });

  it('multipla con massimo: al massimo le altre non si aggiungono, togliere una scelta riapre il posto', () => {
    const tre = ['lose-weight', 'improve-health', 'learn-healthy-eating'];
    assert.deepEqual(alternaRisposta(q3, tre, 'diet-fit-lifestyle'), tre);
    assert.equal(rispostaOltreIlMassimo(q3, tre, 'diet-fit-lifestyle'), true);
    assert.equal(rispostaOltreIlMassimo(q3, tre, 'lose-weight'), false);
    assert.deepEqual(alternaRisposta(q3, tre, 'improve-health'), ['lose-weight', 'learn-healthy-eating']);
    assert.deepEqual([selezioneValida(q3, []), selezioneValida(q3, ['lose-weight'])], [false, true]);
    assert.equal(rispostaOltreIlMassimo(q10, ['avoid-food-boredom', 'cook-for-family', 'quick-preparations', 'need-choice-options'], 'fit-work-shifts'), false);
  });

  it('risposta esclusiva: sceglierla azzera le altre, sceglierne un\'altra la toglie', () => {
    assert.deepEqual(alternaRisposta(q5, ['gi-issues', 'menopause'], 'none'), ['none']);
    assert.deepEqual(alternaRisposta(q5, ['none'], 'gi-issues'), ['gi-issues']);
    assert.deepEqual(alternaRisposta(q5, ['none'], 'none'), []);
  });

  it('esclusiva e massimo insieme (q6_2): l\'esclusiva non conta nel massimo ed entra anche al massimo', () => {
    assert.deepEqual(alternaRisposta(q6_2, ['none'], 'preserve-muscle'), ['preserve-muscle']);
    assert.deepEqual(alternaRisposta(q6_2, ['preserve-muscle', 'avoid-regain'], 'lasting-habits'), ['preserve-muscle', 'avoid-regain']);
    assert.deepEqual(alternaRisposta(q6_2, ['preserve-muscle', 'avoid-regain'], 'none'), ['none']);
  });

  it('opzioni nascoste per genere: tre condizioni di q5 spariscono solo per Uomo', () => {
    const nascoste = ['cycle-pcos-endometriosis', 'menopause', 'pregnancy-breastfeeding-postpartum'];
    assert.equal(opzioniVisibili(q5, { gender: 'male' }).length, 7);
    assert.ok(opzioniVisibili(q5, { gender: 'male' }).every((o) => !nascoste.includes(o.chiave)));
    for (const gender of ['female', 'prefer-not-to-say'] as const) assert.equal(opzioniVisibili(q5, { gender }).length, 10);
    assert.equal(opzioniVisibili(q5, {}).length, 10);
  });

  it('forma del valore: stringa, elenco, oggetto con il ramo per q7a/q7b; la risposta di un altro ramo non si ripresenta', () => {
    assert.equal(valorePerServer(q1, ['18-24']), '18-24');
    assert.deepEqual(valorePerServer(q3, ['lose-weight']), ['lose-weight']);
    assert.deepEqual(valorePerServer(domandaPerId('q7b'), ['relapse-old-habits']), { type: 'no_experience', experiences: ['relapse-old-habits'] });
    const risposte: Risposte = { experience_details_step: { type: 'no_experience', experiences: ['relapse-old-habits'] } };
    assert.deepEqual(selezioneSalvata(domandaPerId('q7b'), risposte), ['relapse-old-habits']);
    assert.deepEqual(selezioneSalvata(domandaPerId('q7a'), risposte), []);
  });

  it('sequenza: 12 domande per tutti, 14 con GLP-1 o DCA, 16 con entrambi; l\'avanzamento segue', () => {
    assert.equal(sequenzaDomande({}).length, 12);
    assert.equal(sequenzaDomande({ medical_path: 'glp1-current' }).length, 14);
    assert.equal(sequenzaDomande({ dca_status: 'yes' }).length, 14);
    assert.equal(sequenzaDomande({ medical_path: 'glp1-current', dca_status: 'yes' }).length, 16);
    assert.deepEqual(avanzamento('q7', { medical_path: 'glp1-current', dca_status: 'yes' }), { valore: 12, totale: 16 });
    assert.deepEqual(avanzamento('q7', {}), { valore: 8, totale: 12 });
    assert.equal(sequenzaDomande({ diet_experience_step: 'never' }).includes('q7b'), true);
    assert.equal(sequenzaDomande({ diet_experience_step: 'solo' }).includes('q7a'), true);
  });
});

describe('badge "Perché è adatta a te"', () => {
  it('ordine: DCA, GLP-1, intestino, dieta, sport, poi condizioni, percorso medico e obiettivi; senza doppioni', () => {
    assert.deepEqual(
      competenzeRichieste({ dca_status: 'yes', medical_path: 'glp1-current', health_conditions: ['menopause', 'gi-issues', 'thyroid-issues', 'blood-sugar-insulin-diabetes'], diet_preference: 'vegan', goal_step: ['lose-weight', 'gain-muscle-improve-training', 'improve-health', 'learn-healthy-eating'] }),
      ['eating-disorders', 'glp1-medical-path', 'gut-health', 'vegetarian-vegan', 'sports-nutrition', 'womens-health', 'insulin-resistance-metabolic', 'weight-loss', 'nutrition-education-counseling'],
    );
    assert.deepEqual(competenzeRichieste({ medical_path: 'bariatric-surgery', health_conditions: ['none', 'other-condition'], diet_preference: 'pescatarian' }), ['overweight-obesity']);
    assert.deepEqual(competenzeRichieste({}), []);
  });

  it('solo le competenze che la nutrizionista ha; nessuna in comune o competenze assenti → nessun badge', () => {
    const risposte: Risposte = { dca_status: 'yes', goal_step: ['lose-weight', 'improve-health'] };
    assert.deepEqual(badgeCompetenze(risposte, ['nutrition-education-counseling', 'eating-disorders', 'gut-health']), ['Rapporto con il cibo e DCA', 'Educazione alimentare e counseling nutrizionale']);
    assert.deepEqual(badgeCompetenze(risposte, ['gut-health']), []);
    assert.deepEqual(badgeCompetenze(risposte, null), []);
  });

  it('profilo mostrato: onorifico davanti al nome, qualifica e testi di riserva per i campi vuoti', () => {
    const vuoto = profiloMostrato({ ...NUTRIZIONISTA_FINTA, title: null, registration_number: null, who_are_you: ' ', certifications: [], competences: null }, {});
    assert.deepEqual(vuoto, { nome: 'Dott.ssa Ludovica Damiani', qualifica: 'Biologa Nutrizionista', numeroAlbo: null, foto: null, chiSono: 'Nutrizionista specializzata con approccio personalizzato per ogni paziente.', certificazioni: ['Laurea magistrale in nutrizione umana', 'Master in alimentazione e dietetica applicata'], badge: [] });
    const pieno = profiloMostrato({ ...NUTRIZIONISTA_FINTA, title: 'Biologa nutrizionista' }, { goal_step: ['lose-weight'] });
    assert.deepEqual([pieno.nome, pieno.qualifica, pieno.numeroAlbo, pieno.badge], ['Biologa nutrizionista Ludovica Damiani', 'Biologa nutrizionista', 'AA_088614', ['Dimagrimento']]);
  });
});

describe('copia per la ripresa', () => {
  const ORA = Date.UTC(2026, 11, 12);
  const copia: CopiaPrenota = { token: 't', risposte: { age_range: '25-34', goal_step: ['lose-weight'] }, assegnata: false, orarioScelto: false, salvatoIl: ORA };

  it('andata e ritorno; scade dopo 30 giorni esatti', () => {
    assert.deepEqual(leggiCopia(serializzaCopia(copia), ORA), copia);
    assert.equal(copiaScaduta(ORA, ORA + 30 * 86_400_000), false);
    assert.equal(copiaScaduta(ORA, ORA + 30 * 86_400_000 + 1), true);
    assert.equal(leggiCopia(serializzaCopia(copia), ORA + 31 * 86_400_000), null);
  });

  it('si scarta in blocco se manca il token, un campo è sconosciuto, una chiave è fuori vocabolario o un segno non è booleano', () => {
    const con = (modifica: object) => leggiCopia(JSON.stringify({ versione: 1, ...copia, ...modifica }), ORA);
    assert.equal(leggiCopia(null, ORA), null);
    assert.equal(con({ token: '' }), null);
    assert.equal(con({ risposte: { age_range: '12-17' } }), null);
    assert.equal(con({ risposte: { goal_step: 'lose-weight' } }), null);
    assert.equal(con({ risposte: { peso: 70 } }), null);
    assert.equal(con({ risposte: { experience_details_step: { type: 'altro', experiences: [] } } }), null);
    assert.equal(con({ assegnata: 'si' }), null);
    assert.equal(con({ salvatoIl: 'ieri' }), null);
    assert.equal(risposteValide({ experience_details_step: { type: 'no_experience', experiences: ['relapse-old-habits'] } }), true);
  });

  it('punto di ripresa: la prima corrispondenza vince; i segni valgono solo a questionario completo', () => {
    assert.deepEqual(puntoDiRipresa({ risposte: {}, assegnata: true, orarioScelto: true }), { tipo: 'domanda', passo: 'q1' });
    const complete: Risposte = { age_range: '25-34', gender: 'female', goal_step: ['lose-weight'], diet_preference: 'omnivore', health_conditions: ['none'], medical_path: 'no', dca_status: 'no', diet_experience_step: 'never', experience_details_step: { type: 'no_experience', experiences: ['relapse-old-habits'] }, adherence_challenges: ['none'], reaction_to_setbacks: 'self-fix', plan_preferences: ['cook-for-family'] };
    assert.deepEqual(puntoDiRipresa({ risposte: complete, assegnata: true, orarioScelto: true }), { tipo: 'account' });
    assert.deepEqual(puntoDiRipresa({ risposte: complete, assegnata: true, orarioScelto: false }), { tipo: 'assegnazione' });
    assert.deepEqual(puntoDiRipresa({ risposte: complete, assegnata: false, orarioScelto: false }), { tipo: 'anteprima' });
    // Cambiata q7 senza rispondere al nuovo ramo: la vecchia risposta non vale.
    assert.deepEqual(puntoDiRipresa({ risposte: { ...complete, diet_experience_step: 'solo' }, assegnata: false, orarioScelto: false }), { tipo: 'domanda', passo: 'q7a' });
    assert.deepEqual(puntoDiRipresa({ risposte: { ...complete, medical_path: 'glp1-current' }, assegnata: false, orarioScelto: false }), { tipo: 'domanda', passo: 'q6_1' });
  });
});

describe('client delle funzioni (con un fetch finto: nessuna chiamata reale)', () => {
  type Chiamata = { url: string; corpo: unknown; intestazioni: Record<string, string> };
  function conFetch(risposta: { ok?: boolean; status?: number; json?: unknown; lancia?: boolean; maiRisponde?: boolean }) {
    const chiamate: Chiamata[] = [];
    const client = creaClientPrenota({
      baseUrl: 'https://progetto.finto',
      chiave: 'chiave-pubblica',
      fetch: async (url, init) => {
        chiamate.push({ url, corpo: JSON.parse(init.body), intestazioni: init.headers });
        if (risposta.lancia) throw new Error('rete assente');
        if (risposta.maiRisponde) return new Promise((_, rifiuta) => init.signal?.addEventListener('abort', () => rifiuta(new Error('interrotta'))));
        return { ok: risposta.ok ?? true, status: risposta.status ?? 200, statusText: 'testo di stato', json: async () => risposta.json ?? { success: true } };
      },
    });
    return { client, chiamate };
  }

  it('stessi percorsi e stessi corpi del funnel, con la sola chiave pubblica', async () => {
    const { client, chiamate } = conFetch({ json: [] });
    await client.crea({ utm: { utm_source: 'app' } });
    await client.salvaRisposta('tok', 'goal_step', ['lose-weight']);
    await client.generaAnteprima('tok');
    await client.assegnaNutrizionista('tok');
    await client.orari('id-nutrizionista');
    await client.impostaOrario('tok', '2026-12-15', '09:00');
    assert.deepEqual(chiamate.map((c) => [c.url.replace('https://progetto.finto', ''), c.corpo]), [
      ['/functions/v1/upsert-lead-v3', { action: 'create', utm: { utm_source: 'app' } }],
      ['/functions/v1/upsert-lead-v3', { action: 'update', session_token: 'tok', fields: { goal_step: ['lose-weight'] } }],
      ['/functions/v1/generate-plan-preview-v3', { session_token: 'tok' }],
      ['/functions/v1/upsert-lead-v3', { action: 'assign_nutritionist', session_token: 'tok' }],
      ['/rest/v1/rpc/get_nutritionist_available_slots_v2', { p_nutritionist_id: 'id-nutrizionista' }],
      ['/functions/v1/upsert-lead-v3', { action: 'set_desired_slot', session_token: 'tok', date: '2026-12-15', start_time: '09:00' }],
    ]);
    assert.deepEqual(chiamate[0]?.intestazioni, intestazioni('chiave-pubblica'));
    assert.deepEqual(intestazioni('k'), { Authorization: 'Bearer k', apikey: 'k', 'Content-Type': 'application/json' });
  });

  it('errori: codice del server, http_<stato> senza codice, network_error se la rete manca', async () => {
    assert.deepEqual(await conFetch({ ok: false, status: 410, json: { code: 'lead_expired', message: 'scaduto' } }).client.assegnaNutrizionista('t'), { ok: false, code: 'lead_expired', message: 'scaduto' });
    assert.deepEqual(await conFetch({ ok: false, status: 422, json: { code: 'invalid_field', detail: 'age_range' } }).client.salvaRisposta('t', 'age_range', '18-24'), { ok: false, code: 'invalid_field', message: 'age_range' });
    assert.deepEqual(await conFetch({ ok: false, status: 502, json: null }).client.crea(), { ok: false, code: 'http_502', message: 'testo di stato' });
    assert.equal((await conFetch({ lancia: true }).client.crea()).ok, false);
    assert.deepEqual(await conFetch({ lancia: true }).client.crea(), { ok: false, code: 'network_error', message: 'rete assente' });
  });

  it('gli orari tornano normalizzati (solo righe valide, in ordine)', async () => {
    const esito = await conFetch({ json: [{ date: '2026-12-16', time: '10:00' }, { date: 'x', time: '10:00' }, { date: '2026-12-15', time: '09:00' }] }).client.orari('id');
    assert.deepEqual(esito, { ok: true, data: [{ date: '2026-12-15', time: '09:00' }, { date: '2026-12-16', time: '10:00' }] });
  });

  it('anteprima: il tempo massimo è di 30 s e dà il codice "timeout"', async (t) => {
    assert.equal(TEMPO_MASSIMO_ANTEPRIMA_MS, 30_000);
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const attesa = conFetch({ maiRisponde: true }).client.generaAnteprima('tok');
    t.mock.timers.tick(TEMPO_MASSIMO_ANTEPRIMA_MS);
    assert.equal((await attesa as { code: string }).code, 'timeout');
  });

  it('orari finti: solo feriali da domani, nella forma della funzione', () => {
    const orari = orariFinti('2026-12-11'); // venerdì
    assert.equal(orari[0]?.date, '2026-12-14');
    assert.ok(orari.every((o) => ![0, 6].includes(new Date(`${o.date}T00:00:00Z`).getUTCDay()) && /^\d{2}:00$/.test(o.time)));
  });
});

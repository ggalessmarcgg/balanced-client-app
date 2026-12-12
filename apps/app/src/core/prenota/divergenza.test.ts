// Test di divergenza dal funnel (~/Desktop/onboarding-v2, sola lettura): quando il repo è sul disco, vocabolari, domande,
// sequenza, regola dei badge, testi e tempi dell'app si confrontano con i sorgenti del funnel. `src/core` del funnel è
// TypeScript puro con import `.ts`, quindi si importa direttamente; ciò che vive nelle pagine web (.tsx) si legge come testo.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import { URL_CONFERMA_EMAIL } from '../accesso/costanti.ts';
import { ATTESA_REINVIO_ACCOUNT_SECONDI, corpoRegistrazione, esitoRegistrazione, FUNZIONE_ACCOUNT, PASSWORD_MINIMA_ACCOUNT, TESTI_ACCOUNT, TESTI_CONTROLLA_EMAIL, validaAccount } from './account.ts';
import { creaClientPrenota, intestazioniAccount, TEMPO_MASSIMO_ANTEPRIMA_MS } from './client.ts';
import { badgeCompetenze, COMPETENZA_PER_CONDIZIONE, COMPETENZA_PER_OBIETTIVO, COMPETENZA_PER_PERCORSO_MEDICO, RISERVE_PROFILO } from './competenze.ts';
import { DOMANDE } from './domande.ts';
import { ATTESA_MINIMA_ANTEPRIMA_MS, ATTESA_MINIMA_ASSEGNAZIONE_MS, CODICI_CICLO_DI_VITA, CODICI_TEMPORANEI, RITARDI_RIPETIZIONE_MS } from './flusso.ts';
import { avanzamento, condizioneVera, opzioniVisibili, passoPrecedente, passoSuccessivo, potaRisposteDipendenti, primoPassoIncompleto, type Passo } from './sequenza.ts';
import { ANTEPRIMA_DI_RISERVA, ATTESA_ANTEPRIMA, ATTESA_ASSEGNAZIONE, TESTI_ANTEPRIMA, TESTI_DATA_ORA, TESTI_DOMANDA, TESTI_INTERMEZZO, TESTI_INTRO, TESTI_NESSUNA_DISPONIBILITA, TESTI_SCADUTO, TRANSIZIONI_PRENOTA, URL_WHATSAPP } from './testi.ts';
import { OPACITA_RISPOSTA_DISATTIVATA } from './selezione.ts';
import type { Risposte } from './tipi.ts';
import * as vocabolari from './vocabolari.ts';

const FUNNEL = join(homedir(), 'Desktop', 'onboarding-v2', 'src');
const presente = existsSync(join(FUNNEL, 'core', 'questions.ts'));
const importa = (file: string) => import(pathToFileURL(join(FUNNEL, 'core', file)).href);
const sorgente = (...percorso: string[]) => readFileSync(join(FUNNEL, ...percorso), 'utf8');
/** Testo di una pagina senza a capo e rientri, per cercare le frasi anche quando il JSX le spezza. */
const piatto = (testo: string) => testo.replace(/\s+/g, ' ');

/** Combinazioni di risposte che coprono tutti i rami (genere, GLP-1, DCA, esperienza) a ogni grado di completezza. */
function combinazioni(): Risposte[] {
  const esito: Risposte[] = [{}];
  for (const gender of ['male', 'female', 'prefer-not-to-say'] as const)
    for (const medical_path of ['no', 'glp1-current'] as const)
      for (const dca_status of ['no', 'yes'] as const)
        for (const diet_experience_step of ['never', 'solo'] as const) {
          const completa: Risposte = {
            age_range: '25-34', gender, goal_step: ['lose-weight'], diet_preference: 'vegan', health_conditions: ['none'], medical_path,
            glp1_duration: 'under-3-months', glp1_help: ['none'], dca_status, dca_duration: '1-3-years', dca_psychotherapy: 'no', diet_experience_step,
            experience_details_step: { type: diet_experience_step === 'never' ? 'no_experience' : 'past_experience', experiences: ['relapse-old-habits'] },
            adherence_challenges: ['none'], reaction_to_setbacks: 'self-fix', plan_preferences: ['cook-for-family'],
          };
          const chiavi = Object.keys(completa) as (keyof Risposte)[];
          for (let n = 0; n <= chiavi.length; n += 3) esito.push(Object.fromEntries(chiavi.slice(0, n).map((k) => [k, completa[k]])) as Risposte);
          esito.push(completa, { ...completa, experience_details_step: { type: 'past_experience', experiences: [] } });
        }
  return esito;
}

describe('divergenza dal funnel (onboarding-v2)', { skip: presente ? false : `funnel non presente: ${FUNNEL}` }, () => {
  it('i vocabolari coincidono con vocab.ts (whitelist del server)', async () => {
    const funnel = await importa('vocab.ts');
    assert.deepEqual({ ...vocabolari }, { ...funnel });
  });

  it('le domande coincidono con questions.ts: testi, chiavi, ordine, regole, condizioni', async () => {
    const { QUESTIONS } = await importa('questions.ts');
    assert.equal(DOMANDE.length, QUESTIONS.length);
    const prove = combinazioni();
    for (const [i, attesa] of QUESTIONS.entries()) {
      const d = DOMANDE[i]!;
      assert.deepEqual(
        { id: d.id, field: d.campo, title: d.titolo, subtitle: d.sottotitolo, type: d.tipo === 'singola' ? 'single' : 'multi', min: d.regole?.minimo, max: d.regole?.massimo, exclusiveKey: d.regole?.esclusiva, detailsType: d.ramoEsperienza, ctaLabel: d.etichettaAvanti },
        { id: attesa.id, field: attesa.field, title: attesa.title, subtitle: attesa.subtitle, type: attesa.type, min: attesa.rules?.min, max: attesa.rules?.max, exclusiveKey: attesa.rules?.exclusiveKey, detailsType: attesa.detailsType, ctaLabel: attesa.ctaLabel },
        `domanda ${attesa.id}`,
      );
      assert.deepEqual(d.opzioni.map((o) => [o.chiave, o.etichetta]), attesa.options.map((o: { key: string; label: string }) => [o.key, o.label]), `opzioni di ${attesa.id}`);
      for (const risposte of prove) {
        assert.equal(condizioneVera(d.presenteSe, risposte), attesa.showIf?.(risposte) ?? true, `presenza di ${attesa.id}`);
        for (const [j, o] of attesa.options.entries()) assert.equal(condizioneVera(d.opzioni[j]!.visibileSe, risposte), o.showIf?.(risposte) ?? true, `visibilità di ${attesa.id}/${o.key}`);
      }
    }
  });

  it('la sequenza coincide con funnel.ts in ogni ramo: successivo, precedente, primo incompleto, avanzamento, risposte decadute, opzioni visibili', async () => {
    const funnel = await importa('funnel.ts');
    const { questionById } = await importa('questions.ts');
    const passi: Passo[] = ['intro', ...DOMANDE.map((d) => d.id), 'fine'];
    for (const risposte of combinazioni()) {
      assert.equal(primoPassoIncompleto(risposte), funnel.firstIncompleteStep(risposte).replace('end', 'fine'));
      assert.deepEqual(potaRisposteDipendenti(risposte), funnel.pruneDependentAnswers(risposte));
      for (const passo of passi) {
        const step = passo === 'fine' ? 'end' : passo;
        // Il funnel non chiama mai le funzioni su un passo fuori dalla sequenza corrente (es. q6_1 senza GLP-1).
        const fuoriSequenza = passo !== 'intro' && passo !== 'fine' && funnel.progressOf({ step, answers: risposte }) === null;
        if (fuoriSequenza) {
          assert.equal(avanzamento(passo, risposte), null);
          continue;
        }
        assert.equal(passoSuccessivo(passo, risposte), funnel.nextStep({ step, answers: risposte }).replace('end', 'fine'), `successivo di ${passo}`);
        assert.equal(passoPrecedente(passo, risposte), funnel.prevStep({ step, answers: risposte }), `precedente di ${passo}`);
        const a = avanzamento(passo, risposte);
        const p = funnel.progressOf({ step, answers: risposte });
        assert.deepEqual(a && { value: a.valore, total: a.totale }, p);
      }
      for (const d of DOMANDE) assert.deepEqual(opzioniVisibili(d, risposte).map((o) => o.chiave), funnel.visibleOptions(questionById(d.id), risposte).map((o: { key: string }) => o.key));
    }
    assert.equal(funnel.FIRST_STEP_AFTER_INTERMEZZO, 'q7');
  });

  it('la regola dei badge coincide con NutritionistPage.tsx (mappe, ordine delle richieste, riserve del profilo)', () => {
    const pagina = sorgente('ui', 'pages', 'NutritionistPage.tsx');
    const mappa = (nome: string) => {
      const blocco = new RegExp(`const ${nome}[^{]*\\{([\\s\\S]*?)\\n\\}`).exec(pagina)?.[1] ?? '';
      return Object.fromEntries([...blocco.matchAll(/'?([\w-]+)'?:\s*'([^']+)'/g)].map((m) => [m[1], m[2]]));
    };
    assert.deepEqual(COMPETENZA_PER_CONDIZIONE, mappa('HEALTH_COMPETENCE'));
    assert.deepEqual(COMPETENZA_PER_PERCORSO_MEDICO, mappa('MEDICAL_COMPETENCE'));
    assert.deepEqual(COMPETENZA_PER_OBIETTIVO, mappa('GOAL_COMPETENCE'));
    // L'ordine delle richieste è il corpo di requestedCompetences: le sue righe `push(...)` nell'ordine atteso.
    const corpo = /function requestedCompetences[\s\S]*?\n\}/.exec(pagina)?.[0] ?? '';
    assert.deepEqual(
      [...corpo.matchAll(/push\(([^)]+)\)/g)].map((m) => m[1]).slice(1),
      ["'eating-disorders'", "'glp1-medical-path'", "'gut-health'", "'vegetarian-vegan'", "'sports-nutrition'", 'HEALTH_COMPETENCE[condition]', 'MEDICAL_COMPETENCE[answers.medical_path]', 'GOAL_COMPETENCE[goal]'],
      'requestedCompetences del funnel è cambiata: riallineare competenzeRichieste',
    );
    assert.ok(pagina.includes(`'${RISERVE_PROFILO.chiSono}'`));
    for (const c of RISERVE_PROFILO.certificazioni) assert.ok(pagina.includes(`'${c}'`), c);
    assert.ok(pagina.includes("|| 'Dott.ssa'"));
    // La qualifica di riserva ha la maiuscola di Figma: stesso testo, a parte quella.
    assert.ok(pagina.includes(`'${RISERVE_PROFILO.qualifica.replace('Nutrizionista', 'nutrizionista')}'`));
    assert.deepEqual(badgeCompetenze({ dca_status: 'yes', goal_step: ['lose-weight'] }, ['weight-loss', 'eating-disorders']), ['Rapporto con il cibo e DCA', 'Dimagrimento']);
  });

  it('risposta non selezionabile al massimo raggiunto: stessa opacità del funnel, stessa regola di disattivazione', () => {
    assert.ok(new RegExp(`disabled: ${OPACITA_RISPOSTA_DISATTIVATA},\\s+// CTA e opzioni disabilitate`).test(sorgente('tokens', 'balanced.ts')), 'token opacity.disabled del funnel');
    const libreria = join(FUNNEL, '..', 'node_modules', '@astryxdesign', 'core', 'src', 'SelectableCard', 'SelectableCard.tsx');
    if (existsSync(libreria)) assert.ok(new RegExp(`disabled: \\{\\s+cursor: 'not-allowed',\\s+opacity: ${OPACITA_RISPOSTA_DISATTIVATA},`).test(readFileSync(libreria, 'utf8')), 'SelectableCard disattivata');
    const domanda = sorgente('ui', 'components', 'QuestionTemplate.tsx');
    assert.ok(domanda.includes('isDisabled={isOptionDisabled(option.key)}') && domanda.includes('return selected.length >= max && !selected.includes(key)'));
  });

  it('tempi, ripetizioni e codici coincidono con Questionnaire.tsx, api.ts e le pagine di attesa', () => {
    const controllo = sorgente('ui', 'pages', 'Questionnaire.tsx');
    const numero = (testo: string, nome: string) => Number((new RegExp(`const ${nome} = ([\\d_]+)`).exec(testo)?.[1] ?? '').replace(/_/g, ''));
    const elenco = (nome: string) => JSON.parse((new RegExp(`const ${nome} = (\\[[^\\]]*\\])`).exec(controllo)?.[1] ?? '[]').replace(/'/g, '"'));
    assert.deepEqual(CODICI_TEMPORANEI, elenco('TRANSIENT_CODES'));
    assert.deepEqual(CODICI_CICLO_DI_VITA, elenco('LEAD_LIFECYCLE_CODES'));
    assert.deepEqual(RITARDI_RIPETIZIONE_MS, elenco('RETRY_DELAYS_MS'));
    assert.equal(ATTESA_MINIMA_ANTEPRIMA_MS, numero(controllo, 'MIN_LOADING_MS'));
    assert.equal(ATTESA_MINIMA_ASSEGNAZIONE_MS, numero(controllo, 'MIN_ASSIGN_LOADING_MS'));
    assert.equal(TEMPO_MASSIMO_ANTEPRIMA_MS, numero(sorgente('core', 'api.ts'), 'PREVIEW_TIMEOUT_MS'));
    const attesa = sorgente('ui', 'pages', 'PreviewLoading.tsx');
    assert.equal(ATTESA_ANTEPRIMA.rotazioneMs, numero(attesa, 'PHRASE_INTERVAL_MS'));
    assert.equal(ATTESA_ANTEPRIMA.dissolvenzaMs, numero(attesa, 'FADE_MS'));
    assert.equal(ATTESA_ANTEPRIMA.quasiDopoMs, numero(attesa, 'ALMOST_THERE_MS'));
    for (const f of ATTESA_ANTEPRIMA.frasi) assert.ok(attesa.includes(`'${f.prima}${f.accento}${f.dopo ?? ''}'`), f.accento);
    const testoAttesa = piatto(attesa);
    assert.ok(testoAttesa.includes(ATTESA_ANTEPRIMA.rigaFissa.prima.trim()) && testoAttesa.includes(`>${ATTESA_ANTEPRIMA.rigaFissa.evidenza}<`));
    assert.ok(testoAttesa.includes(`${ATTESA_ANTEPRIMA.rigaQuasi.prima}<span style={{ fontWeight: 600 }}>${ATTESA_ANTEPRIMA.rigaQuasi.evidenza}</span>${ATTESA_ANTEPRIMA.rigaQuasi.dopo}`));
    assert.ok(/animation: ob2-dissolve-in 0\.2s ease-out/.test(sorgente('ui', 'components', 'dissolve.css')) && TRANSIZIONI_PRENOTA.dissolvenzaMs === 200, 'dissolvenza del funnel');
    const scorrimento = sorgente('ui', 'components', 'StepPush.tsx');
    assert.equal(TRANSIZIONI_PRENOTA.scorrimentoMs, numero(scorrimento, 'PUSH_MS'));
    assert.ok(scorrimento.includes(`PUSH_MS + ${TRANSIZIONI_PRENOTA.margineScorrimentoMs}`));
    assert.ok(sorgente('ui', 'components', 'step-push.css').includes(`${TRANSIZIONI_PRENOTA.scorrimentoMs}ms ease-out`));
    const salita = sorgente('ui', 'components', 'preview-page.css');
    assert.ok(salita.includes(`translateY(${TRANSIZIONI_PRENOTA.salitaPx}px)`) && salita.includes(`ob2-rise-up ${TRANSIZIONI_PRENOTA.salitaMs}ms ease-out`) && salita.includes(`animation-delay: ${TRANSIZIONI_PRENOTA.ritardoSalitaMs}ms`), 'salita delle card dell’anteprima');
    // Nel funnel la salita è sulle due sezioni e sulla card degli obiettivi (le ultime due con il ritardo); tra le domande nessuna animazione.
    assert.equal((sorgente('ui', 'pages', 'PreviewPage.tsx').match(/ob2-rise ob2-rise-2/g) ?? []).length, 2);
    assert.ok(!/ob2-|className=/.test(sorgente('ui', 'components', 'QuestionTemplate.tsx')) && !/ob2-dissolve|ob2-rise/.test(sorgente('ui', 'pages', 'Intermezzo.tsx')), 'il funnel ora anima domande o intermezzo: riallineare');
    const f = ATTESA_ASSEGNAZIONE.frase;
    assert.ok(sorgente('ui', 'pages', 'AssignLoading.tsx').includes(`'${f.prima}${f.accento}${f.dopo}'`));
  });

  it('i testi delle schermate coincidono con le pagine del funnel (dove non vale Figma)', () => {
    assert.ok(sorgente('config.ts').includes(`'${URL_WHATSAPP}'`), 'link di WhatsApp');
    const intro = piatto(sorgente('ui', 'pages', 'Intro.tsx'));
    for (const c of TESTI_INTRO.card) assert.ok(intro.includes(c.titolo) && intro.includes(c.testo), c.titolo);
    assert.ok(intro.includes(TESTI_INTRO.sottotitolo) && intro.includes(TESTI_INTRO.errore) && intro.includes(TESTI_INTRO.titolo.accento));
    const domanda = sorgente('ui', 'components', 'QuestionTemplate.tsx');
    assert.ok(domanda.includes(TESTI_DOMANDA.errore) && domanda.includes(TESTI_DOMANDA.indietro) && domanda.includes(TESTI_DOMANDA.avanti));
    const intermezzo = piatto(sorgente('ui', 'pages', 'Intermezzo.tsx'));
    assert.ok(intermezzo.includes(TESTI_INTERMEZZO.testo.evidenza) && intermezzo.includes(TESTI_INTERMEZZO.testo.dopo.trim()) && intermezzo.includes(TESTI_INTERMEZZO.titolo.accento));
    const anteprima = sorgente('ui', 'pages', 'PreviewPage.tsx');
    for (const frase of [...ANTEPRIMA_DI_RISERVA.supporto, ...ANTEPRIMA_DI_RISERVA.piano, TESTI_ANTEPRIMA.titoloSupporto, TESTI_ANTEPRIMA.titoloPiano, TESTI_ANTEPRIMA.azione]) assert.ok(anteprima.includes(frase), frase);
    assert.ok(piatto(anteprima).includes(TESTI_ANTEPRIMA.obiettivi));
    const orario = piatto(sorgente('ui', 'pages', 'SlotPage.tsx'));
    for (const frase of [TESTI_DATA_ORA.dettagli, ...TESTI_DATA_ORA.righe.map((r) => r.testo), TESTI_DATA_ORA.nonDisponibile, TESTI_DATA_ORA.errore, TESTI_DATA_ORA.sottotitolo.corsivo, TESTI_DATA_ORA.sottotitolo.prima.trim()]) assert.ok(orario.includes(frase), frase);
    assert.ok(sorgente('ui', 'components', 'SlotSelector.tsx').includes(TESTI_DATA_ORA.erroreOrari));
    const nessuna = piatto(sorgente('ui', 'pages', 'NoAvailability.tsx'));
    assert.ok(nessuna.includes(TESTI_NESSUNA_DISPONIBILITA.testo.prima.trim()) && nessuna.includes(TESTI_NESSUNA_DISPONIBILITA.testo.dopo.trim()) && nessuna.includes(`"${TESTI_NESSUNA_DISPONIBILITA.azione}"`));
    const scaduto = piatto(sorgente('ui', 'pages', 'ExpiredPage.tsx'));
    assert.ok(scaduto.includes(TESTI_SCADUTO.testo.prima.trim()) && scaduto.includes(TESTI_SCADUTO.testo.evidenza) && scaduto.includes(TESTI_SCADUTO.testo.dopo.trim()) && scaduto.includes(TESTI_SCADUTO.azione));
  });

  it('account: validazioni e testi del modulo coincidono con AccountPage.tsx; "Controlla la tua email" con CheckEmailPage e ResendEmailCard', () => {
    const pagina = sorgente('ui', 'pages', 'AccountPage.tsx');
    for (const campo of Object.values(TESTI_ACCOUNT.campi)) assert.ok(pagina.includes(`'${campo.errore}'`) && pagina.includes(campo.etichetta), campo.etichetta);
    for (const testo of [TESTI_ACCOUNT.campi.nome.segnaposto, TESTI_ACCOUNT.campi.email.segnaposto, TESTI_ACCOUNT.campi.telefono.segnaposto, TESTI_ACCOUNT.campi.telefono.nota, TESTI_ACCOUNT.campi.password.nota, TESTI_ACCOUNT.azione, TESTI_ACCOUNT.emailEsistente, TESTI_ACCOUNT.accedi, TESTI_ACCOUNT.consenso.termini, TESTI_ACCOUNT.consenso.privacy]) assert.ok(piatto(pagina).includes(testo), testo);
    // Stesse regole: due parole, email, otto cifre, otto caratteri.
    assert.ok(pagina.includes('/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/') && pagina.includes('.length < 2') && pagina.includes('?? 0) < 8') && pagina.includes('values.password.length < 8'));
    assert.deepEqual(Object.keys(validaAccount({ nome: 'Maria', email: 'a@b', telefono: '1234567', password: '1234567' })), ['nome', 'email', 'telefono', 'password']);
    assert.deepEqual(validaAccount({ nome: ' Maria  Rossi ', email: ' maria.rossi@email.it ', telefono: '+39 333 1234567', password: '12345678' }), {});
    // Quando e dove compaiono gli errori (replicato in flusso.ts e nella pagina dell'account): le validazioni solo al tocco
    // sul pulsante (nessuna all'uscita dal campo), il messaggio del campo si toglie alla modifica di quel campo, il
    // primo campo in errore viene portato in vista; il messaggio generico sta in cima alla zona del pulsante, sopra il
    // consenso, e si azzera solo al tocco successivo.
    assert.ok(!/onBlur/.test(pagina), 'il funnel ora valida all\'uscita dal campo: riallineare');
    assert.ok(/async function submit\(\) \{\s+if \(submitting \|\| !consent\) return\s+setGenericError\(null\)\s+const nextErrors = validate\(values\)/.test(pagina), 'ordine di submit');
    assert.ok(/function setValue\(key: FieldKey, value: string\) \{\s+setValues\(\(v\) => \(\{ \.\.\.v, \[key\]: value \}\)\)\s+setErrors\(\(e\) => \(e\[key\] \? \{ \.\.\.e, \[key\]: undefined \} : e\)\)\s+if \(key === 'email'\) setEmailExists\(false\)\s+\}/.test(pagina), 'setValue');
    assert.equal((pagina.match(/setGenericError\(null\)/g) ?? []).length, 1);
    assert.ok(pagina.includes("requestScrollTo(FIELD_ORDER.find((key) => nextErrors[key]) ?? 'name')") && pagina.includes("requestScrollTo('email')"));
    assert.ok(pagina.indexOf('{genericError && (') > pagina.indexOf('Zona CTA fissa') && pagina.indexOf('{genericError && (') < pagina.indexOf('role="checkbox"'), 'posizione del messaggio generico');
    const controlla = piatto(sorgente('ui', 'pages', 'CheckEmailPage.tsx'));
    const reinvio = piatto(sorgente('ui', 'pages', 'ResendEmailCard.tsx'));
    const t = TESTI_CONTROLLA_EMAIL;
    for (const testo of [t.testo.prima.trim(), t.promemoria[0]!.evidenza, t.promemoria[0]!.testo.trim(), t.promemoria[1]!.evidenza, t.promemoria[1]!.testo.trim(), t.problemi.prima.trim(), t.problemi.evidenza]) assert.ok(controlla.includes(testo), testo);
    for (const testo of [t.domandaReinvio, t.reinvia, t.troppi, t.errore, 'Invia di nuovo tra', t.inviata.prima.trim()]) assert.ok(reinvio.includes(testo), testo);
    assert.equal(ATTESA_REINVIO_ACCOUNT_SECONDI, Number(/COUNTDOWN_SECONDS = (\d+)/.exec(reinvio)?.[1]));
  });

  it('client-signup-v3: nome, campi, password minima e pagina di conferma coincidono con la funzione; la chiave va solo in apikey', async () => {
    const cartella = join(FUNNEL, '..', 'supabase', 'functions', FUNZIONE_ACCOUNT);
    assert.ok(existsSync(join(cartella, 'index.ts')), 'funzione client-signup-v3 non trovata nel repo del funnel');
    const logica = readFileSync(join(cartella, 'logic.ts'), 'utf8');
    assert.equal(URL_CONFERMA_EMAIL, /EMAIL_REDIRECT_TO = "([^"]+)"/.exec(logica)?.[1]);
    assert.equal(PASSWORD_MINIMA_ACCOUNT, Number(/MIN_PASSWORD_LENGTH = (\d+)/.exec(logica)?.[1]));
    const corpo = corpoRegistrazione('tok', { full_name: 'Maria Rossi', email: 'm@e.it', phone_number: '3331234567', password: '12345678' });
    for (const campo of Object.keys(corpo)) assert.ok(logica.includes(campo), `campo ${campo} non letto dalla funzione`);
    // Ogni codice che la funzione può dare ha un esito dell'app.
    const codici = [...new Set([...readFileSync(join(cartella, 'index.ts'), 'utf8').matchAll(/"(email_exists|lead_[a-z_]+|invalid_input|consent_required|internal_error)"/g), ...logica.matchAll(/"(email_exists|lead_[a-z_]+|invalid_input|consent_required|internal_error)"/g)].map((m) => m[1]!))];
    assert.ok(codici.length >= 8, `codici letti: ${codici.join(', ')}`);
    const attesi: Record<string, string> = { email_exists: 'emailEsistente', invalid_input: 'datiNonValidi', consent_required: 'consensoMancante', lead_expired: 'scaduto', lead_not_found: 'scaduto', lead_not_open: 'scaduto', lead_converted: 'scaduto', lead_incomplete: 'incompleto', internal_error: 'riprova' };
    for (const codice of codici) assert.equal(esitoRegistrazione({ ok: false, code: codice, message: '' }), attesi[codice], codice);
    // Chiamata con un fetch finto: indirizzo della v3, chiave solo in apikey, consensi veri.
    let vista: { url: string; headers: Record<string, string>; body: string } | null = null;
    const client = creaClientPrenota({ baseUrl: 'https://progetto.finto', chiave: 'sb_publishable_finta', fetch: async (url, init) => ((vista = { url, headers: init.headers, body: init.body }), { ok: true, status: 200, statusText: '', json: async () => ({ success: true, client_id: 'c' }) }) });
    assert.deepEqual(await client.registra('tok', { full_name: 'Maria Rossi', email: 'm@e.it', phone_number: '3331234567', password: '12345678' }), { ok: true, data: { success: true, client_id: 'c' } });
    assert.equal(vista!.url, 'https://progetto.finto/functions/v1/client-signup-v3');
    assert.deepEqual(vista!.headers, intestazioniAccount('sb_publishable_finta'));
    assert.equal('Authorization' in vista!.headers, false);
    assert.deepEqual(JSON.parse(vista!.body), { session_token: 'tok', full_name: 'Maria Rossi', email: 'm@e.it', phone_number: '3331234567', password: '12345678', terms_accepted: true, privacy_accepted: true });
  });
});

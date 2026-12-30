import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DIARIO_VUOTO } from '../diario/modello.ts';
import {
  ambienteAnalisi,
  AMBIENTI,
  profiloPerAmbiente,
  analisiAttiva,
  blocchiCompilati,
  CATALOGO,
  codiceErrore,
  conProprietaComuni,
  esitoVocale,
  fasciaAttesaLunga,
  fasciaAudio,
  fasciaTempo,
  filtraEventoInUscita,
  NOMI_EVENTI,
  PASSI_PRENOTA,
  PROPRIETA_COMUNI,
  RE_NOME,
  RE_VALORE,
  situazioneMostrata,
  tipoNotifica,
  validaProprieta,
} from './eventi.ts';

const UUID = '35fb4c5b-1234-4abc-8def-0123456789ab';
/** Nomi di proprietà che non devono mai comparire nel catalogo: identificativi, dati della persona, testi, date. */
const NOMI_VIETATI = /(^|_)(id|uuid|email|nome|cognome|telefono|testo|messaggio|racconto|data|giorno|ora|peso|client|cliente|nutrizionista|token|url|ip)(_|$)/;

test('catalogo: nomi stabili in snake_case, nessun testo libero, nessun identificativo', () => {
  assert.ok(NOMI_EVENTI.length > 0);
  for (const evento of NOMI_EVENTI) {
    assert.match(evento, RE_NOME, `nome evento: ${evento}`);
    const forma = CATALOGO[evento] as Record<string, unknown>;
    for (const [proprieta, f] of Object.entries(forma)) {
      assert.match(proprieta, RE_NOME, `nome proprietà: ${evento}.${proprieta}`);
      assert.doesNotMatch(proprieta, NOMI_VIETATI, `proprietà vietata: ${evento}.${proprieta}`);
      if (f === 'booleano') continue;
      if (Array.isArray(f)) {
        assert.ok(f.length > 0 && f.length <= 64, `elenco vuoto o troppo lungo: ${evento}.${proprieta}`);
        for (const v of f) assert.match(String(v), RE_VALORE, `valore non stabile: ${evento}.${proprieta} = ${String(v)}`);
        continue;
      }
      const intero = (f as { intero?: unknown }).intero;
      assert.ok(Array.isArray(intero) && intero.length === 2 && intero.every((n) => Number.isInteger(n)) && intero[0] <= intero[1], `forma sconosciuta: ${evento}.${proprieta}`);
      assert.ok(intero[1] - intero[0] <= 100, `intervallo troppo ampio (un numero grande diventa un identificativo): ${evento}.${proprieta}`);
    }
  }
});

test('validaProprieta: accetta solo le proprietà del catalogo con i valori ammessi', () => {
  assert.deepEqual(validaProprieta('app_aperta', { da_sfondo: true }), { da_sfondo: true });
  assert.deepEqual(validaProprieta('carosello_completato', {}), {});
  assert.deepEqual(validaProprieta('consenso_ai', { risposta: 'si', dove: 'carosello' }), { risposta: 'si', dove: 'carosello' });
  assert.deepEqual(validaProprieta('diario_condiviso', { modo: 'vocale', blocchi_compilati: 4 }), { modo: 'vocale', blocchi_compilati: 4 });
  assert.deepEqual(validaProprieta('errore_chiamata', { funzione: 'compila', codice: 'http_5xx' }), { funzione: 'compila', codice: 'http_5xx' });
});

test('validaProprieta: rifiuta eventi fuori catalogo, chiavi in più o in meno, testi liberi, identificativi, numeri fuori intervallo', () => {
  assert.equal(validaProprieta('$screen', { $screen_name: 'oggi' }), null);
  assert.equal(validaProprieta('diario_letto', {}), null);
  assert.equal(validaProprieta('app_aperta', {}), null);
  assert.equal(validaProprieta('app_aperta', { da_sfondo: true, schermata: 'oggi' }), null);
  assert.equal(validaProprieta('app_aperta', { da_sfondo: 'si' }), null);
  assert.equal(validaProprieta('carosello_completato', { note: 'ho saltato la pagina 3' }), null);
  assert.equal(validaProprieta('consenso_ai', { risposta: 'forse', dove: 'carosello' }), null);
  assert.equal(validaProprieta('consenso_ai', { risposta: 'si', dove: UUID }), null);
  assert.equal(validaProprieta('consenso_ai', { risposta: 'si', dove: 'aless.marchetto6+test4@gmail.com' }), null);
  assert.equal(validaProprieta('diario_bozza_salvata', { blocchi_compilati: 5 }), null);
  assert.equal(validaProprieta('diario_bozza_salvata', { blocchi_compilati: 1.5 }), null);
  assert.equal(validaProprieta('diario_bozza_salvata', { blocchi_compilati: '2' }), null);
  assert.equal(validaProprieta('errore_chiamata', { funzione: 'compila', codice: 'http_503' }), null); // va prima ricondotto con codiceErrore
  assert.equal(validaProprieta('app_aperta', null), null);
  assert.equal(validaProprieta('app_aperta', 'da_sfondo'), null);
});

test('filtraEventoInUscita: via gli eventi fuori catalogo, le proprietà libere, il nome del telefono e le proprietà di persona', () => {
  assert.equal(filtraEventoInUscita({ event: '$screen', properties: { $screen_name: 'oggi' } }), null);
  assert.equal(filtraEventoInUscita({ event: 'Application Opened', properties: {} }), null);
  assert.equal(filtraEventoInUscita({ event: '$feature_flag_called', properties: {} }), null);
  const filtrato = filtraEventoInUscita({
    event: 'diario_condiviso',
    properties: {
      modo: 'scritto',
      blocchi_compilati: 3,
      commento: 'oggi ho mangiato pane e marmellata',
      $app_version: '1.0.0',
      $os_name: 'Android',
      $device_name: 'Pixel 9a',
      $session_id: UUID,
      $set: { email: 'x@y.it' },
      ambiente: 'produzione',
    },
    $set: { email: 'x@y.it' },
    $set_once: { nome: 'A' },
  });
  assert.deepEqual(filtrato, { event: 'diario_condiviso', properties: { modo: 'scritto', blocchi_compilati: 3, $app_version: '1.0.0', $os_name: 'Android', $session_id: UUID, ambiente: 'produzione' } });
  assert.deepEqual(filtraEventoInUscita({ event: 'prova_analisi', properties: { ambiente: 'sviluppo' } }), { event: 'prova_analisi', properties: { ambiente: 'sviluppo' } });
});

test('fasce: tempo, attesa lunga dal secondo 10, durata audio', () => {
  assert.equal(fasciaTempo(0), 'fino_a_5s');
  assert.equal(fasciaTempo(4_999), 'fino_a_5s');
  assert.equal(fasciaTempo(5_000), '5_10s');
  assert.equal(fasciaTempo(12_000), '10_20s');
  assert.equal(fasciaTempo(25_000), '20_30s');
  assert.equal(fasciaTempo(45_000), '30_60s');
  assert.equal(fasciaTempo(95_000), 'oltre_60s');
  assert.equal(fasciaAttesaLunga(9_999), null);
  assert.equal(fasciaAttesaLunga(10_000), '10_20s');
  assert.equal(fasciaAttesaLunga(70_000), 'oltre_60s');
  assert.equal(fasciaAudio(0), 'fino_a_30s');
  assert.equal(fasciaAudio(29_999), 'fino_a_30s');
  assert.equal(fasciaAudio(30_000), '30s_1min');
  assert.equal(fasciaAudio(90_000), '1_2min');
  assert.equal(fasciaAudio(180_000), '2_3min');
  assert.equal(fasciaAudio(null), 'sconosciuta');
  assert.equal(fasciaAudio(Number.NaN), 'sconosciuta');
});

test('codiceErrore, tipoNotifica, esitoVocale: tutto ricondotto agli elenchi chiusi', () => {
  assert.equal(codiceErrore('rete'), 'rete');
  assert.equal(codiceErrore('sostituzione_timeout'), 'sostituzione_timeout');
  assert.equal(codiceErrore('http_404'), 'http_4xx');
  assert.equal(codiceErrore('http_503'), 'http_5xx');
  assert.equal(codiceErrore('http_302'), 'altro');
  assert.equal(codiceErrore('codice_nuovo_del_server'), 'altro');
  assert.equal(codiceErrore(`errore ${UUID}`), 'altro');
  assert.equal(codiceErrore(undefined), 'altro');
  assert.equal(tipoNotifica('review_sent'), 'review_sent');
  assert.equal(tipoNotifica('tipo_sconosciuto'), 'altro');
  assert.equal(tipoNotifica(null), 'altro');
  // Promemoria di consulenze e visite di controllo (Fase 5): nome breve del piano di traccia, mai "altro".
  assert.equal(tipoNotifica('consultation_reminder_day_before'), 'consulenza_domani');
  assert.equal(tipoNotifica('consultation_reminder_hour_before'), 'consulenza_tra_un_ora');
  assert.equal(tipoNotifica('control_visit_reminder_day_before'), 'controllo_domani');
  assert.equal(tipoNotifica('control_visit_reminder_hour_before'), 'controllo_tra_un_ora');
  for (const valore of ['consulenza_domani', 'consulenza_tra_un_ora', 'controllo_domani', 'controllo_tra_un_ora'] as const) {
    assert.deepEqual(validaProprieta('notifica_aperta', { tipo: valore, origine: 'sistema' }), { tipo: valore, origine: 'sistema' });
  }
  assert.equal(tipoNotifica('measurement_update'), 'measurement_update');
  assert.equal(tipoNotifica('constructor'), 'altro');
  assert.equal(esitoVocale('nonDisponibile'), 'non_disponibile');
  assert.equal(esitoVocale('consensoMancante'), 'consenso_mancante');
  assert.equal(esitoVocale('riprovabile'), 'riprovabile');
});

test('blocchiCompilati: quanti dei quattro blocchi hanno un valore', () => {
  assert.equal(blocchiCompilati(DIARIO_VUOTO), 0);
  assert.equal(blocchiCompilati({ ...DIARIO_VUOTO, lunch: 'pasta' }), 1);
  assert.equal(blocchiCompilati({ ...DIARIO_VUOTO, lunch: ' ', riposo: true }), 1);
  assert.equal(blocchiCompilati({ ...DIARIO_VUOTO, breakfast: 'caffè', satiety_level: 5, sport_type: 'corsa', day_comment: 'ok' }), 4);
});

test('analisiAttiva: spenta in sviluppo senza la variabile di prova e sempre senza chiave', () => {
  assert.equal(analisiAttiva({ sviluppo: true, chiave: 'phc_x', provaInSviluppo: false }), false);
  assert.equal(analisiAttiva({ sviluppo: true, chiave: 'phc_x', provaInSviluppo: true }), true);
  assert.equal(analisiAttiva({ sviluppo: false, chiave: 'phc_x', provaInSviluppo: false }), true);
  assert.equal(analisiAttiva({ sviluppo: false, chiave: undefined, provaInSviluppo: true }), false);
  assert.equal(analisiAttiva({ sviluppo: false, chiave: '', provaInSviluppo: false }), false);
});

// ---- Nuova journey (piano di traccia del 12/12/2026) ---------------------------------------------------------------

/** Un esempio valido delle proprietà di ogni evento del catalogo (il primo valore di ogni elenco). */
function esempio(evento: (typeof NOMI_EVENTI)[number]): Record<string, string | number | boolean> {
  const forma = CATALOGO[evento] as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(forma).map(([chiave, f]) => [chiave, f === 'booleano' ? true : Array.isArray(f) ? (f[0] as string) : ((f as { intero: [number, number] }).intero[0] as number)]),
  );
}

test('ambiente: presente su ogni evento, solo tra sviluppo, preview e produzione; senza, l\'evento non parte', () => {
  assert.deepEqual([...AMBIENTI], ['sviluppo', 'preview', 'produzione']);
  assert.deepEqual(Object.keys(PROPRIETA_COMUNI), ['ambiente']);
  for (const evento of NOMI_EVENTI) {
    const pulite = validaProprieta(evento, esempio(evento));
    assert.ok(pulite, `esempio non valido: ${evento}`);
    // Ciò che `misura` passa all'SDK porta sempre l'ambiente…
    const inviate = conProprietaComuni(pulite, 'preview');
    assert.equal(inviate.ambiente, 'preview');
    assert.deepEqual(filtraEventoInUscita({ event: evento, properties: { ...inviate, $app_version: '1.0.0' } })?.properties, { ...inviate, $app_version: '1.0.0' });
    // …e il filtro in uscita scarta l'evento se l'ambiente manca o è fuori elenco.
    assert.equal(filtraEventoInUscita({ event: evento, properties: { ...pulite } }), null, `senza ambiente: ${evento}`);
    assert.equal(filtraEventoInUscita({ event: evento, properties: { ...pulite, ambiente: 'staging' } }), null);
    assert.equal(filtraEventoInUscita({ event: evento, properties: { ...pulite, ambiente: 'production' } }), null);
    // Nessun evento del catalogo dichiara una proprietà con lo stesso nome di una comune.
    assert.equal(Object.hasOwn(CATALOGO[evento], 'ambiente'), false);
  }
});

test('ambienteAnalisi: dal profilo della build; ciò che non è certamente produzione è preview', () => {
  assert.equal(ambienteAnalisi({ sviluppo: true, profilo: 'production' }), 'sviluppo');
  assert.equal(ambienteAnalisi({ sviluppo: true, profilo: null }), 'sviluppo');
  assert.equal(ambienteAnalisi({ sviluppo: false, profilo: 'production' }), 'produzione');
  assert.equal(ambienteAnalisi({ sviluppo: false, profilo: 'preview' }), 'preview');
  for (const profilo of [null, undefined, '', 'Production', 'development', 42]) assert.equal(ambienteAnalisi({ sviluppo: false, profilo }), 'preview');
});

test('ambiente dopo un aggiornamento senza store: vale il canale della build, non il profilo di chi ha pubblicato', () => {
  const ambiente = (canale: unknown, profiloBuild: unknown) => ambienteAnalisi({ sviluppo: false, profilo: profiloPerAmbiente({ canale, profiloBuild }) });
  // Build di produzione appena installata: canale e profilo coincidono.
  assert.equal(ambiente('production', 'production'), 'produzione');
  // Dopo un aggiornamento il profilo della build non c'è più: resta il canale.
  assert.equal(ambiente('production', null), 'produzione');
  assert.equal(ambiente('production', undefined), 'produzione');
  // Un aggiornamento pubblicato sul canale di prova non finisce mai tra i numeri veri, qualunque profilo porti.
  assert.equal(ambiente('preview', 'production'), 'preview');
  assert.equal(ambiente('preview', null), 'preview');
  // Senza canale (build di rilascio locale, canale vuoto): come prima, dal profilo della build.
  assert.equal(ambiente(null, 'production'), 'produzione');
  assert.equal(ambiente('', null), 'preview');
  assert.equal(ambiente(undefined, undefined), 'preview');
});

test('catalogo chiuso sugli eventi della nuova journey: proprietà e valori fuori elenco non partono', () => {
  assert.deepEqual(validaProprieta('prenota_passo', { passo: 'q6' }), { passo: 'q6' });
  // I rami GLP-1 e DCA, q7a e q7b non sono passi ammessi: nemmeno per errore possono partire.
  for (const passo of ['q6_1', 'q6_2', 'q6_3', 'q6_4', 'q6_5', 'q7a', 'q7b', 'glp1', 'dca']) {
    assert.equal((PASSI_PRENOTA as readonly string[]).includes(passo), false);
    assert.equal(validaProprieta('prenota_passo', { passo }), null);
  }
  assert.equal(validaProprieta('prenota_passo', { passo: 'q5', risposta: 'thyroid-issues' }), null);
  assert.equal(validaProprieta('prenota_passo', { passo: 'q2', genere: 'female' }), null);
  assert.equal(validaProprieta('prenota_esito', { esito: 'account_creato', email: 'x@y.it' }), null);
  assert.equal(validaProprieta('prenota_esito', { esito: 'email_exists' }), null);
  assert.deepEqual(validaProprieta('consulenza_confermata', { tipo: 'riprenotazione', orario_cambiato: false }), { tipo: 'riprenotazione', orario_cambiato: false });
  assert.equal(validaProprieta('consulenza_confermata', { tipo: 'prima' }), null);
  assert.equal(validaProprieta('consulenza_confermata', { tipo: 'prima', orario_cambiato: true, orario: '16:00' }), null);
  assert.equal(validaProprieta('consulenza_confermata', { tipo: 'pagata', orario_cambiato: true }), null);
  assert.equal(validaProprieta('orario_non_disponibile', { tipo: 'prima', codice: 'slot_taken' }), null);
  assert.equal(validaProprieta('riprenota_avviata', { nutrizionista: UUID }), null);
  assert.equal(validaProprieta('stato_mostrato', { situazione: 'abbonato' }), null);
  assert.equal(validaProprieta('stato_mostrato', { situazione: 'consulenza_in_programma' }), null);
  // In uscita: le proprietà fuori elenco vengono tolte, quelle del catalogo restano.
  assert.deepEqual(
    filtraEventoInUscita({ event: 'prenota_passo', properties: { passo: 'q5', risposta: 'thyroid-issues', domanda: 'q6_4', ambiente: 'produzione' } })?.properties,
    { passo: 'q5', ambiente: 'produzione' },
  );
  assert.deepEqual(filtraEventoInUscita({ event: 'prenota_passo', properties: { passo: 'q6_4', ambiente: 'produzione' } })?.properties, { ambiente: 'produzione' });
  assert.equal(filtraEventoInUscita({ event: 'prenota_risposta', properties: { ambiente: 'produzione' } }), null);
});

test('stato_mostrato: la situazione di ogni schermata di stato, mai per chi ha l\'app completa', () => {
  assert.equal(situazioneMostrata('H', 'consulenza_svolta'), 'consulenza_svolta');
  assert.equal(situazioneMostrata('I', 'consulenza_non_svolta'), 'consulenza_non_svolta');
  assert.equal(situazioneMostrata('I', 'annullata_tardi'), 'annullata_tardi');
  assert.equal(situazioneMostrata('I', null), 'consulenza_non_svolta');
  assert.equal(situazioneMostrata('K', 'percorso_concluso'), 'percorso_concluso');
  assert.equal(situazioneMostrata('K', 'ex_abbonato'), 'ex_abbonato');
  assert.equal(situazioneMostrata('K', undefined), 'percorso_concluso');
  assert.equal(situazioneMostrata('M', 'annullata_con_preavviso'), 'annullata_con_preavviso');
  assert.equal(situazioneMostrata('O', 'qualcosa_di_nuovo'), 'sconosciuta');
  assert.equal(situazioneMostrata('L', null), 'senza_percorso');
  for (const codice of ['A', 'B', 'C', 'D', 'F', 'G', 'J', 'N']) assert.equal(situazioneMostrata(codice, 'abbonato'), null);
});

test('codici della prenotazione: ricondotti all\'elenco chiuso, rete e tempo scaduto con i nomi dell\'app', () => {
  assert.equal(codiceErrore('network_error'), 'rete');
  assert.equal(codiceErrore('timeout'), 'tempo_scaduto');
  for (const codice of ['lead_expired', 'email_exists', 'slot_taken', 'slot_unavailable', 'day_full', 'not_eligible', 'no_nutritionist', 'no_nutritionist_available']) assert.equal(codiceErrore(codice), codice);
  assert.equal(codiceErrore('http_503'), 'http_5xx');
  assert.equal(codiceErrore('Maria Rossi ha scritto maria@email.it'), 'altro');
});

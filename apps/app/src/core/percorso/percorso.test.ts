import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { DESTINAZIONE_PER_TIPO, canalePerTipo, destinazioneDaDati, leggiDatiPush } from '../notifiche/push.ts';
import { FILTRO_TIPI_ESCLUSI, TIPI_PERCORSO_DIARIO, elencoNotifiche, nuoveDaLeggere, type RigaNotifica } from '../notifiche/notifiche.ts';
import { tipoNotifica, validaProprieta } from '../analisi/eventi.ts';
import { datiDaRiga, SELEZIONE_STATO, type RigaStato } from '../stato/letture.ts';
import { calcolaStato } from '../stato/stato.ts';
import {
  ATTESA_RILETTURA_MS,
  CARD_PERCORSO,
  CHIAVI_CARD,
  TESTI_RIPRESA,
  chiaveRipresa,
  messaggioCard,
  pannelloRipresaAperto,
  percorsoDaRiga,
  ripresaDaMostrare,
  seguitoCondivisione,
  tutorialConRipresa,
  ultimaRipresaDa,
  type ChiaveCard,
} from './percorso.ts';

const DA_INIZIARE = { nome: 'Giulia', condiviso: false };
const testo = (m: ReturnType<typeof messaggioCard>) => (m ? `${m.titolo.prima}${m.titolo.accento}${m.titolo.dopo ?? ''} / ${m.sottotitolo}` : null);

describe('stato_percorso: lettura', () => {
  it('sta nella stessa lettura dello stato del cliente', () => {
    assert.ok(SELEZIONE_STATO.split(',').includes('stato_percorso'));
    assert.ok(SELEZIONE_STATO.split(',').includes('stato_accesso'));
  });

  it('null, assente o fuori formato → null: tutto resta come prima', () => {
    for (const riga of [null, undefined, 'riparti', 3, [], {}, { card: null, ripresa_il: null }, { percorso: 'non_fermarsi', giorno: 2, card: null, ripresa_il: null }]) {
      assert.equal(percorsoDaRiga(riga), null);
    }
  });

  it('porta solo la card conosciuta e il giorno della ripresa; giorni e percorso non servono all’app', () => {
    assert.deepEqual(percorsoDaRiga({ percorso: 'non_fermarsi', giorno: 7, card: 'non_perfetti', ripresa_il: null }), { card: 'non_perfetti', ripresaIl: null });
    assert.deepEqual(percorsoDaRiga({ percorso: 'non_fermarsi', giorno: 0, card: null, ripresa_il: '2026-12-30' }), { card: null, ripresaIl: '2026-12-30' });
    // Nel modello dell'app non entra nessun numero di giorni: l'app non può contare né applicare soglie.
    assert.deepEqual(Object.keys(percorsoDaRiga({ percorso: 'partire_bene', giorno: 12, card: 'inizia_piano', ripresa_il: null }) ?? {}).sort(), ['card', 'ripresaIl']);
  });

  it('valore sconosciuto di card → card di oggi; ripresa fuori formato → nessuna', () => {
    assert.equal(percorsoDaRiga({ card: 'card_del_futuro', ripresa_il: null }), null);
    assert.deepEqual(percorsoDaRiga({ card: 'card_del_futuro', ripresa_il: '2026-12-30' }), { card: null, ripresaIl: '2026-12-30' });
    assert.deepEqual(percorsoDaRiga({ card: 'riparti', ripresa_il: '30/12/2026' }), { card: 'riparti', ripresaIl: null });
    assert.deepEqual(percorsoDaRiga({ card: 7, ripresa_il: 20261230 }), null);
    assert.equal(percorsoDaRiga({ card: 'constructor' }), null);
  });

  it('arriva nel profilo dello stato osservato dalle schermate; le copie salvate dalla 1.1.0 non lo hanno', () => {
    const riga = {
      id: 'c1',
      status: 'subscribed',
      full_name: 'Giulia Rossi',
      gender: 'female',
      nutritionist_id: null,
      consultation_lead_v2_id: null,
      consultation_leads_v2: null,
      nutritionist_profiles: null,
      stato_accesso: { situazione: 'abbonato', app_completa: true, consulenza: null, calcolata_il: '2026-12-30T10:00:00+00:00' },
    } satisfies RigaStato;
    const con = calcolaStato(datiDaRiga({ ...riga, stato_percorso: { percorso: 'non_fermarsi', giorno: 4, card: 'riparti', ripresa_il: null } }));
    assert.equal(con.codice, 'J');
    assert.deepEqual('profilo' in con ? con.profilo.percorso : undefined, { card: 'riparti', ripresaIl: null });
    for (const senza of [riga, { ...riga, stato_percorso: null }]) {
      const stato = calcolaStato(datiDaRiga(senza));
      assert.equal(stato.codice, 'J');
      assert.equal('profilo' in stato ? stato.profilo.percorso : undefined, null);
    }
  });
});

describe('card di Oggi', () => {
  it('ogni chiave ha titolo e sottotitolo, con il nome', () => {
    const attesi: Record<ChiaveCard, string> = {
      inizia_piano: 'Inizia il tuo piano, Giulia! / Condividi la giornata con la tua nutrizionista.',
      riparti: 'Riparti da oggi, Giulia! / Condividi la giornata con la tua nutrizionista.',
      non_perfetti: 'Non serve essere perfetti! / Riprendi a condividere, un po’ alla volta.',
      progressi: 'Una pausa non cancella i tuoi progressi. / Riprendi da oggi, ritroviamo insieme il ritmo.',
    };
    assert.deepEqual(Object.keys(attesi).sort(), [...CHIAVI_CARD].sort());
    assert.deepEqual(Object.keys(CARD_PERCORSO).sort(), [...CHIAVI_CARD].sort());
    for (const card of CHIAVI_CARD) assert.equal(testo(messaggioCard({ card, ripresaIl: null }, DA_INIZIARE)), attesi[card]);
  });

  it('in corsivo il nome, oppure l’ultima parola quando il titolo non ha il nome', () => {
    assert.deepEqual(messaggioCard({ card: 'inizia_piano', ripresaIl: null }, DA_INIZIARE)?.titolo, { prima: 'Inizia il tuo piano, ', accento: 'Giulia!' });
    assert.deepEqual(messaggioCard({ card: 'riparti', ripresaIl: null }, DA_INIZIARE)?.titolo, { prima: 'Riparti da oggi, ', accento: 'Giulia!' });
    assert.deepEqual(messaggioCard({ card: 'non_perfetti', ripresaIl: null }, DA_INIZIARE)?.titolo, { prima: 'Non serve essere ', accento: 'perfetti!' });
    assert.deepEqual(messaggioCard({ card: 'progressi', ripresaIl: null }, DA_INIZIARE)?.titolo, { prima: 'Una pausa non cancella i tuoi ', accento: 'progressi.' });
  });

  it('senza nome: "Inizia il tuo piano!" e "Riparti da oggi!"', () => {
    for (const nome of ['', '   ']) {
      assert.equal(testo(messaggioCard({ card: 'inizia_piano', ripresaIl: null }, { ...DA_INIZIARE, nome })), 'Inizia il tuo piano! / Condividi la giornata con la tua nutrizionista.');
      assert.equal(testo(messaggioCard({ card: 'riparti', ripresaIl: null }, { ...DA_INIZIARE, nome })), 'Riparti da oggi! / Condividi la giornata con la tua nutrizionista.');
      assert.equal(testo(messaggioCard({ card: 'non_perfetti', ripresaIl: null }, { ...DA_INIZIARE, nome })), 'Non serve essere perfetti! / Riprendi a condividere, un po’ alla volta.');
    }
  });

  it('il messaggio resta fino alla condivisione: bozza e card aperta non entrano nella regola', () => {
    // Decisione del 30/12/2026: la regola guarda solo la card del database e "condiviso". Una bozza (sul server o solo
    // sul telefono) e la card aperta non sono nemmeno parametri: lo stesso messaggio vale chiusa, in bozza e mentre si scrive.
    assert.equal(messaggioCard.length, 2);
    for (const card of CHIAVI_CARD) {
      const conBozza: { nome: string; condiviso: boolean } = { ...DA_INIZIARE, ...{ inBozza: true, blocco: 'pasti' } };
      assert.deepEqual(messaggioCard({ card, ripresaIl: null }, conBozza), messaggioCard({ card, ripresaIl: null }, DA_INIZIARE));
      assert.notEqual(messaggioCard({ card, ripresaIl: null }, conBozza), null);
    }
  });

  it('giornata condivisa → card "Hai condiviso la giornata!"', () => {
    for (const card of CHIAVI_CARD) assert.equal(messaggioCard({ card, ripresaIl: null }, { ...DA_INIZIARE, condiviso: true }), null);
  });

  it('stato null, card null o valore sconosciuto → card di oggi invariata', () => {
    assert.equal(messaggioCard(null, DA_INIZIARE), null);
    assert.equal(messaggioCard(undefined, DA_INIZIARE), null);
    assert.equal(messaggioCard({ card: null, ripresaIl: '2026-12-30' }, DA_INIZIARE), null);
    assert.equal(messaggioCard(percorsoDaRiga({ card: 'card_del_futuro', ripresa_il: null }), DA_INIZIARE), null);
    assert.equal(messaggioCard(percorsoDaRiga(null), DA_INIZIARE), null);
  });
});

describe('pannello "Bello rivederti"', () => {
  it('testi: con il nome, senza nome, messaggio tra virgolette', () => {
    assert.deepEqual(TESTI_RIPRESA.titolo('Alessandro'), { prima: 'Bello ', accento: 'rivederti, ', dopo: 'Alessandro!' });
    assert.deepEqual(TESTI_RIPRESA.titolo(''), { prima: 'Bello ', accento: 'rivederti!' });
    assert.equal(TESTI_RIPRESA.messaggio, '“Hai ripreso a condividere la tua giornata, continua così, un passo alla volta.”');
    assert.equal(TESTI_RIPRESA.chiudi, 'Chiudi');
  });

  it('una chiave nel portachiavi per cliente; valore salvato illeggibile = nessuna ripresa mostrata', () => {
    assert.equal(chiaveRipresa('c1'), 'balanced.oggi.ripresa.c1');
    assert.notEqual(chiaveRipresa('c1'), chiaveRipresa('c2'));
    assert.equal(ultimaRipresaDa('2026-12-30'), '2026-12-30');
    for (const v of [null, undefined, '', 'true', '{"data":"2026-12-30"}']) assert.equal(ultimaRipresaDa(v), null);
  });

  it('una volta per ripresa: compare con una data diversa dall’ultima mostrata, torna a una ripresa nuova', () => {
    // Prima ripresa: mai mostrata.
    assert.equal(ripresaDaMostrare({ ripresaIl: '2026-12-30', ultimaMostrata: null, daServer: true }), '2026-12-30');
    // Mostrata: le letture successive con la stessa data non la ripropongono (rientri, riavvii, giorni dopo).
    assert.equal(ripresaDaMostrare({ ripresaIl: '2026-12-30', ultimaMostrata: '2026-12-30', daServer: true }), null);
    // Nessuna ripresa nello stato.
    assert.equal(ripresaDaMostrare({ ripresaIl: null, ultimaMostrata: '2026-12-30', daServer: true }), null);
    assert.equal(ripresaDaMostrare({ ripresaIl: undefined, ultimaMostrata: null, daServer: true }), null);
    // Nuova pausa e nuova ripresa, mesi dopo: di nuovo una volta.
    assert.equal(ripresaDaMostrare({ ripresaIl: '2027-02-14', ultimaMostrata: '2026-12-30', daServer: true }), '2027-02-14');
    assert.equal(ripresaDaMostrare({ ripresaIl: '2027-02-14', ultimaMostrata: '2027-02-14', daServer: true }), null);
  });

  it('solo con lo stato appena letto dal server, mai con la copia salvata', () => {
    assert.equal(ripresaDaMostrare({ ripresaIl: '2026-12-30', ultimaMostrata: null, daServer: false }), null);
    assert.equal(ripresaDaMostrare({ ripresaIl: 'ieri', ultimaMostrata: null, daServer: true }), null);
  });

  it('dopo la condivisione: pannello oppure Notifica breve, mai insieme', () => {
    assert.equal(ATTESA_RILETTURA_MS, 2000);
    const casi = [
      seguitoCondivisione({ tipo: 'riuscita', ripresaIl: '2026-12-30' }, null),
      seguitoCondivisione({ tipo: 'riuscita', ripresaIl: '2026-12-30' }, '2026-12-30'),
      seguitoCondivisione({ tipo: 'riuscita', ripresaIl: null }, null),
      seguitoCondivisione({ tipo: 'fallita' }, null),
      seguitoCondivisione({ tipo: 'scaduta' }, null),
    ];
    assert.deepEqual(casi, [{ tipo: 'pannello', ripresa: '2026-12-30' }, { tipo: 'notifica' }, { tipo: 'notifica' }, { tipo: 'notifica' }, { tipo: 'notifica' }]);
    // L'esito è sempre uno dei due: non esiste un seguito che li porti entrambi.
    for (const c of casi) assert.ok(c.tipo === 'pannello' || c.tipo === 'notifica');
  });

  it('rilettura fallita o oltre i 2 secondi → Notifica breve; il pannello resta per il rientro successivo', () => {
    assert.deepEqual(seguitoCondivisione({ tipo: 'scaduta' }, null), { tipo: 'notifica' });
    assert.deepEqual(seguitoCondivisione({ tipo: 'fallita' }, null), { tipo: 'notifica' });
    // Al rientro lo stato letto dal server porta ancora la ripresa, mai mostrata: il pannello compare allora.
    assert.equal(ripresaDaMostrare({ ripresaIl: '2026-12-30', ultimaMostrata: null, daServer: true }), '2026-12-30');
  });

  it('si apre solo con Oggi in vista, card chiusa, nessun altro pannello e nessuna Notifica breve a schermo', () => {
    const base = { ripresa: '2026-12-30', oggiInVista: true, cardAperta: false, pannelloGiornata: false, notifica: false };
    assert.equal(pannelloRipresaAperto(base), true);
    assert.equal(pannelloRipresaAperto({ ...base, ripresa: null }), false);
    // Da Racconta: finché il riepilogo è sopra, Oggi non è in vista.
    assert.equal(pannelloRipresaAperto({ ...base, oggiInVista: false }), false);
    assert.equal(pannelloRipresaAperto({ ...base, cardAperta: true }), false);
    assert.equal(pannelloRipresaAperto({ ...base, pannelloGiornata: true }), false);
    assert.equal(pannelloRipresaAperto({ ...base, notifica: true }), false);
  });

  it('prima il pannello, poi il tutorial della legenda', () => {
    assert.equal(tutorialConRipresa('legenda', '2026-12-30'), null);
    assert.equal(tutorialConRipresa('legenda', null), 'legenda');
    assert.equal(tutorialConRipresa(null, null), null);
  });
});

describe('notifiche degli esperimenti', () => {
  const ADESSO = new Date('2026-12-30T20:00:00.000Z');
  const riga = (tipo: string, i: number): RigaNotifica => ({ id: `n${i}`, notification_type: tipo, reference_id: 'c1', reference_table: 'clients', title: 'Titolo della riga', body: 'Testo della riga', viewed_at: null, clicked_at: null, created_at: '2026-12-30T19:40:00.000Z' });

  it('i cinque tipi sono quelli del calendario nel database (file della migrazione)', () => {
    assert.deepEqual([...TIPI_PERCORSO_DIARIO], ['diary_start_checkin', 'diary_start_value', 'diary_pause_restart', 'diary_pause_not_perfect', 'diary_pause_progress']);
    let sql: string;
    try {
      sql = readFileSync(new URL('../../../../../supabase/migrations/20261230194524_percorso_diario.sql', import.meta.url), 'utf8');
    } catch {
      return; // fuori dal repository completo il confronto si salta
    }
    const nelDatabase = [...new Set([...sql.matchAll(/'(diary_(?:start|pause)_[a-z_]+)'/g)].map((m) => m[1]))].sort();
    assert.deepEqual(nelDatabase, [...TIPI_PERCORSO_DIARIO].sort());
    // Anche le card del calendario sono tutte conosciute dall'app.
    const card = [...new Set([...sql.matchAll(/\('(?:partire_bene|non_fermarsi)',\s+\d+,\s+(?:\d+|null),\s+'([a-z_]+)'/g)].map((m) => m[1]))].sort();
    assert.deepEqual(card, [...CHIAVI_CARD].sort());
  });

  it('fuori dalla campanella e dal suo pallino, come il promemoria del diario', () => {
    const righe = TIPI_PERCORSO_DIARIO.map(riga);
    for (const tipo of TIPI_PERCORSO_DIARIO) assert.ok(FILTRO_TIPI_ESCLUSI.slice(1, -1).split(',').includes(tipo), tipo);
    assert.deepEqual(elencoNotifiche(righe, { nutrizionista: null, giornate: {}, revisioni: {} } as never, ADESSO), []);
    assert.equal(nuoveDaLeggere(righe, ADESSO), false);
  });

  it('categoria Promemoria e apertura su Oggi, con o senza destinazione dal server', () => {
    for (const tipo of TIPI_PERCORSO_DIARIO) {
      assert.equal(canalePerTipo(tipo), 'promemoria');
      assert.equal(DESTINAZIONE_PER_TIPO[tipo], 'oggi');
      assert.deepEqual(destinazioneDaDati(leggiDatiPush({ tipo, riferimento: 'c1', tabella: 'clients' })), { tipo: 'oggi' });
      assert.deepEqual(destinazioneDaDati(leggiDatiPush({ tipo, riferimento: 'c1', destinazione: 'oggi' })), { tipo: 'oggi' });
    }
  });

  it('valori ammessi di notifica_aperta: mai "altro"', () => {
    for (const tipo of TIPI_PERCORSO_DIARIO) {
      assert.equal(tipoNotifica(tipo), tipo);
      assert.deepEqual(validaProprieta('notifica_aperta', { tipo, origine: 'sistema' }), { tipo, origine: 'sistema' });
    }
  });
});

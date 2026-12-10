import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calcolaStato, CODICE_PER_SITUAZIONE, eAbbonato, haAppCompleta, primoNome, situazioneDi, type ClienteRiga, type ConsulenzaAccesso, type DatiStato, type Situazione, type StatoAccessoRiga } from './stato.ts';

const CLIENTE: ClienteRiga = {
  id: 'c1',
  status: 'booked',
  full_name: 'Giulia Rossi',
  gender: 'female',
  nutritionist_id: 'n1',
  consultation_lead_v2_id: 'l1',
};
const NUTRIZIONISTA = { id: 'n1', full_name: 'Margherita Chiadò', title: 'Dott.ssa', app_square_photo_url: 'https://x/foto.jpg' };

// Consulenza del 22 ottobre 2026 alle 18:30 a Roma (ora legale, UTC+2), come la restituisce stato_accesso.
const CONSULENZA: ConsulenzaAccesso = {
  id: 'a1',
  data: '2026-10-22',
  ora_inizio: '18:30:00',
  ora_fine: '19:30:00',
  inizio: '2026-10-22T16:30:00+00:00',
  fine: '2026-10-22T17:30:00+00:00',
  stato: 'scheduled',
  link: 'https://meet.example/abc',
  annullata_il: null,
};

function accesso(situazione: string, consulenza: ConsulenzaAccesso | null = null): StatoAccessoRiga {
  return { situazione, app_completa: situazione === 'abbonato' || situazione === 'consulenza_in_programma', consulenza, calcolata_il: '2026-10-19T10:00:00+00:00' };
}
function dati(situazione: string | null, parziale: Partial<DatiStato> = {}): DatiStato {
  return { cliente: CLIENTE, lead: null, nutrizionista: NUTRIZIONISTA, accesso: situazione === null ? null : accesso(situazione), ...parziale };
}
const LEAD = { desired_date: '2026-10-19', desired_start_time: '12:30:00' };

describe('calcolaStato', () => {
  it('ogni situazione del database ha il suo stato (tabella completa)', () => {
    const attesi: Record<Situazione, string> = {
      abbonato: 'J',
      consulenza_in_programma: 'F',
      da_confermare: 'C',
      da_confermare_orario_passato: 'D',
      consulenza_svolta: 'H',
      percorso_concluso: 'K',
      ex_abbonato: 'K',
      consulenza_non_svolta: 'I',
      annullata_tardi: 'I',
      annullata_con_preavviso: 'M',
      sconosciuta: 'L',
    };
    assert.deepEqual(CODICE_PER_SITUAZIONE, attesi);
    for (const [situazione, codice] of Object.entries(attesi)) {
      assert.equal(calcolaStato(dati(situazione, { lead: LEAD })).codice, codice, situazione);
    }
  });

  it('L: nessuna riga clients, anche se arrivasse una situazione', () => {
    assert.deepEqual(calcolaStato(dati('abbonato', { cliente: null })), { codice: 'L' });
  });

  it('L: situazione assente (copia salvata prima della regola), sconosciuta o di un tipo inatteso', () => {
    assert.deepEqual(calcolaStato(dati(null)), { codice: 'L' });
    assert.deepEqual(calcolaStato(dati('sconosciuta')), { codice: 'L' });
    assert.deepEqual(calcolaStato(dati('valore_futuro')), { codice: 'L' });
    assert.equal(situazioneDi({ ...accesso('abbonato'), situazione: 3 as unknown as string }), 'sconosciuta');
    // Nomi ereditati dagli oggetti non valgono come situazioni.
    assert.equal(situazioneDi(accesso('toString')), 'sconosciuta');
  });

  it('lo stato non dipende da clients.status né dall\'ora: decide solo la situazione', () => {
    assert.equal(calcolaStato(dati('consulenza_svolta', { cliente: { ...CLIENTE, status: 'subscribed' } })).codice, 'H');
    assert.equal(calcolaStato(dati('abbonato', { cliente: { ...CLIENTE, status: 'booked' } })).codice, 'J');
  });

  it('profilo: primo nome, genere, nutrizionista con titolo', () => {
    const s = calcolaStato(dati('abbonato'));
    assert.equal(s.codice, 'J');
    if (s.codice !== 'J') return;
    assert.equal(s.profilo.nome, 'Giulia');
    assert.equal(s.profilo.genere, 'female');
    assert.deepEqual(s.profilo.nutrizionista, { id: 'n1', nome: 'Dott.ssa Margherita Chiadò', foto: 'https://x/foto.jpg', specializzazione: null, numeroAlbo: null });
    assert.equal(s.profilo.telefono, null);
  });

  it('profilo (step 12): telefono del cliente, specializzazione e numero d\'ordine della nutrizionista', () => {
    const s = calcolaStato(
      dati('consulenza_svolta', {
        cliente: { ...CLIENTE, phone_number: ' 333 1234567 ' },
        nutrizionista: { ...NUTRIZIONISTA, expertise: 'Biologa nutrizionista', registration_number: 'PLV_A4044' },
      }),
    );
    assert.equal(s.codice, 'H');
    if (s.codice !== 'H') return;
    assert.equal(s.profilo.telefono, '333 1234567');
    assert.equal(s.profilo.nutrizionista?.specializzazione, 'Biologa nutrizionista');
    assert.equal(s.profilo.nutrizionista?.numeroAlbo, 'PLV_A4044');
  });

  it('profilo: nome completo e dati dell\'Account dalla stessa riga', () => {
    const s = calcolaStato(dati('abbonato', { cliente: { ...CLIENTE, status: 'subscribed', email: 'giulia.rossi@email.it', total_submissions: 142, diary_reminder_enabled: true, diary_reminder_weekend_enabled: false, stripe_customer_id: 'cus_1' } }));
    assert.equal(s.codice, 'J');
    if (s.codice !== 'J') return;
    assert.equal(s.profilo.nomeCompleto, 'Giulia Rossi');
    assert.deepEqual(s.profilo.account, { email: 'giulia.rossi@email.it', giornateCondivise: 142, promemoria: { diario: true, weekend: false }, conStripe: true });
  });

  it('profilo: nutrizionista ignorata se non è quella di clients.nutritionist_id', () => {
    const s = calcolaStato(dati('abbonato', { nutrizionista: { ...NUTRIZIONISTA, id: 'altra' } }));
    assert.equal(s.codice === 'J' && s.profilo.nutrizionista, null);
  });

  it('C: da confermare con lo slot desiderato del lead', () => {
    const s = calcolaStato(dati('da_confermare', { lead: LEAD }));
    assert.equal(s.codice, 'C');
    if (s.codice === 'C') assert.deepEqual({ data: s.slot.data, ora: s.slot.ora }, { data: '2026-10-19', ora: '12:30' });
  });

  it('C senza slot leggibile → D senza slot (la schermata C ha bisogno dell\'orario)', () => {
    const s = calcolaStato(dati('da_confermare', { lead: null }));
    assert.equal(s.codice, 'D');
    if (s.codice === 'D') assert.equal(s.slot, null);
  });

  it('D: orario passato con lo slot del lead, oppure senza lead o senza slot', () => {
    const s = calcolaStato(dati('da_confermare_orario_passato', { lead: { desired_date: '2026-10-19', desired_start_time: '11:59:00' } }));
    assert.equal(s.codice, 'D');
    if (s.codice === 'D') assert.equal(s.slot?.ora, '11:59');
    const senza = calcolaStato(dati('da_confermare_orario_passato', { lead: { desired_date: null, desired_start_time: null } }));
    assert.equal(senza.codice === 'D' && senza.slot, null);
  });

  it('F: consulenza in programma con la consulenza restituita dal database', () => {
    const s = calcolaStato(dati(null, { accesso: accesso('consulenza_in_programma', CONSULENZA) }));
    assert.equal(s.codice, 'F');
    if (s.codice !== 'F') return;
    assert.deepEqual(s.appuntamento, { id: 'a1', data: '2026-10-22', ora: '18:30', fine: '19:30', istante: new Date('2026-10-22T16:30:00.000Z'), stato: 'scheduled', linkVideochiamata: 'https://meet.example/abc' });
  });

  it('F: consulenza assente o fuori formato → app completa senza i dati della consulenza', () => {
    for (const consulenza of [null, { ...CONSULENZA, inizio: 'ieri' }, { ...CONSULENZA, stato: 'altro' }, { ...CONSULENZA, stato: 'completed' }]) {
      const s = calcolaStato(dati(null, { accesso: accesso('consulenza_in_programma', consulenza) }));
      assert.equal(s.codice === 'F' && s.appuntamento, null);
    }
  });

  it('F: consulenza senza link e senza fine', () => {
    const s = calcolaStato(dati(null, { accesso: accesso('consulenza_in_programma', { ...CONSULENZA, link: null, ora_fine: null }) }));
    assert.equal(s.codice === 'F' && s.appuntamento?.linkVideochiamata, null);
    assert.equal(s.codice === 'F' && s.appuntamento?.fine, null);
  });

  it('H, I, K, M: solo il profilo (la consulenza non entra nello stato)', () => {
    for (const situazione of ['consulenza_svolta', 'consulenza_non_svolta', 'annullata_tardi', 'percorso_concluso', 'ex_abbonato', 'annullata_con_preavviso']) {
      const s = calcolaStato(dati(null, { accesso: accesso(situazione, { ...CONSULENZA, stato: 'cancelled' }) }));
      assert.deepEqual(Object.keys(s).sort(), ['codice', 'profilo'], situazione);
    }
  });
});

describe('haAppCompleta ed eAbbonato', () => {
  it('app completa: abbonato e consulenza in programma, nessun altro stato', () => {
    const completi = Object.keys(CODICE_PER_SITUAZIONE).filter((s) => haAppCompleta(calcolaStato(dati(s, { lead: LEAD }))));
    assert.deepEqual(completi, ['abbonato', 'consulenza_in_programma']);
    assert.equal(haAppCompleta(null), false);
    assert.equal(haAppCompleta({ codice: 'A' }), false);
  });

  it('la regola dell\'app coincide con app_completa del database per ogni situazione', () => {
    for (const situazione of Object.keys(CODICE_PER_SITUAZIONE)) {
      assert.equal(haAppCompleta(calcolaStato(dati(situazione, { lead: LEAD }))), accesso(situazione).app_completa, situazione);
    }
  });

  it('G (consulenza appena confermata) non ha l\'app completa finché "Torna alla home" non rilegge lo stato', () => {
    const f = calcolaStato(dati(null, { accesso: accesso('consulenza_in_programma', CONSULENZA) }));
    if (f.codice !== 'F' || !f.appuntamento) return assert.fail('atteso F con la consulenza');
    assert.equal(haAppCompleta({ codice: 'G', profilo: f.profilo, appuntamento: f.appuntamento }), false);
  });

  it('abbonato: solo J (contatto diretto e abbonamento), non chi ha la consulenza in programma', () => {
    assert.equal(eAbbonato(calcolaStato(dati('abbonato'))), true);
    assert.equal(eAbbonato(calcolaStato(dati('consulenza_in_programma'))), false);
    assert.equal(eAbbonato(null), false);
  });
});

describe('primoNome', () => {
  it('prende la prima parola', () => {
    assert.equal(primoNome('  Giulia Maria Rossi '), 'Giulia');
    assert.equal(primoNome(null), '');
    assert.equal(primoNome(''), '');
  });
});

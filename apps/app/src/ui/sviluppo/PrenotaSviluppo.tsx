import { useState } from 'react';

import { TESTI_ACCOUNT, type CampiAccount } from '@/core/prenota/account';
import { ANTEPRIMA_FINTA, NUTRIZIONISTA_FINTA } from '@/core/prenota/clientFinto';
import { domandaPerId, type IdDomanda } from '@/core/prenota/domande';
import type { FasePrenota, StatoPrenota } from '@/core/prenota/flusso';
import { alternaRisposta } from '@/core/prenota/selezione';
import { ANTEPRIMA_DI_RISERVA } from '@/core/prenota/testi';
import type { Risposte } from '@/core/prenota/tipi';
import { alternaScelta, type OrarioDisponibile } from '@/core/prenotazione/orari';
import { SchermataAccesso } from '@/ui/schermate/SchermataAccesso';
import { SchermataPrenota, type AzioniPrenota, type SchermataPrenotaProps } from '@/ui/schermate/SchermataPrenota';

// Schermate della prenotazione in app con dati finti (pagina di sviluppo "Stati"), per i confronti con Figma: sezione
// "12 · Nuova journey · Ingresso e prenotazione" (1040:8735). Nessun client, nessuna copia sul telefono: solo lo stato
// della schermata; risposte, schede e orari si possono toccare. Il flusso intero si percorre da /sviluppo/prenota.

export const STATI_PRENOTA = [
  ['prenota-1-accesso', 'Prenota · 1 · Accesso con la prenotazione (1040:8737)'],
  ['prenota-2-introduzione', 'Prenota · 2 · Introduzione (1040:8767)'],
  ['prenota-2-errore', 'Prenota · 2 · Introduzione con l\'errore alla creazione del lead'],
  ['prenota-3-singola', 'Prenota · 3 · Domanda a risposta singola, q1 (1040:8832)'],
  ['prenota-4-multipla', 'Prenota · 4 · Domanda a risposta multipla, q3 (1040:8888)'],
  ['prenota-4-uomo', 'Prenota · q5 per chi ha indicato Uomo (tre opzioni nascoste), con la risposta esclusiva'],
  ['prenota-4-lunga', 'Prenota · q7a, la domanda più lunga (scorre sotto la barra, azioni fisse)'],
  ['prenota-4-errore', 'Prenota · domanda con l\'errore di salvataggio'],
  ['prenota-5-intermezzo', 'Prenota · 5 · Intermezzo con la Recensione (1040:8948)'],
  ['prenota-6-ultima', 'Prenota · 6 · Ultima domanda, q10 (1040:8994)'],
  ['prenota-7-attesa', 'Prenota · 7 · Attesa dell\'anteprima (1041:8908), ferma sulla prima frase'],
  ['prenota-7-quasi', 'Prenota · 7 · Attesa dopo 12 secondi: "Ci siamo quasi.."'],
  ['prenota-7-animata', 'Prenota · 7 · Attesa con le frasi a rotazione e la barra del tempo'],
  ['prenota-8-anteprima', 'Prenota · 8 · Anteprima del percorso (1041:8945)'],
  ['prenota-8-riserva', 'Prenota · 8 · Anteprima con le frasi di riserva'],
  ['prenota-9-ricerca', 'Prenota · 9 · Ricerca della nutrizionista (1041:9017)'],
  ['prenota-10-nutrizionista', 'Prenota · 10 · La tua nutrizionista (1041:9053)'],
  ['prenota-10-senza-badge', 'Prenota · 10 · La tua nutrizionista senza badge, senza numero d\'albo, con i testi di riserva'],
  ['prenota-11-data-ora', 'Prenota · 11 · Data e ora (1041:9162)'],
  ['prenota-11-caricamento', 'Prenota · 11 · Data e ora con gli orari in caricamento'],
  ['prenota-11-errore-orari', 'Prenota · 11 · Data e ora con l\'errore di lettura degli orari'],
  ['prenota-11-non-disponibile', 'Prenota · 11 · Data e ora: "Questo orario non è più disponibile"'],
  ['prenota-11-nessun-orario', 'Prenota · 11 · Data e ora senza orari nei prossimi 14 giorni'],
  ['prenota-12-account', 'Prenota · 12 · Crea il tuo account (1042:9043)'],
  ['prenota-12.1-consenso', 'Prenota · 12.1 · Crea il tuo account · consenso accettato (1059:9914)'],
  ['prenota-12-errori', 'Prenota · 12 · Crea il tuo account con gli errori di validazione sui quattro campi'],
  ['prenota-12-avviso', 'Prenota · 12 · Crea il tuo account con il messaggio "riprova tra poco" sopra il pulsante'],
  ['prenota-12-invio', 'Prenota · 12 · Crea il tuo account durante la creazione (pulsante in caricamento)'],
  ['prenota-13-email-registrata', 'Prenota · 13 · Email già registrata (1042:9147)'],
  ['prenota-14-controlla-email', 'Prenota · 14 · Controlla la tua email (1042:9249), reinvio disponibile'],
  ['prenota-14-attesa', 'Prenota · 14 · Controlla la tua email con il conto alla rovescia del reinvio'],
  ['prenota-14-inviata', 'Prenota · 14.1 · Controlla la tua email · email inviata di nuovo (1113:10297)'],
  ['prenota-14-troppi', 'Prenota · 14 · Controlla la tua email dopo troppi invii'],
  ['prenota-14.2-accesso-in-corso', 'Prenota · 14.2 · Accesso in corso, durante il rientro automatico (1113:10343)'],
  ['prenota-15-nessuna-disponibilita', 'Prenota · 15 · Nessuna disponibilità (1042:9304)'],
  ['prenota-16-scaduto', 'Prenota · 16 · Percorso scaduto (1102:10000)'],
] as const;

export type ChiaveStatoPrenota = (typeof STATI_PRENOTA)[number][0];

/** Gli orari del disegno Figma (settimana del 20 luglio 2026, mercoledì senza orari). */
const ORARI_FIGMA: OrarioDisponibile[] = [
  ...['09:00', '11:00'].map((time) => ({ date: '2026-07-20', time })),
  ...['11:00', '12:00'].map((time) => ({ date: '2026-07-21', time })),
  ...['15:00', '16:00', '17:00', '18:00'].flatMap((time) => [{ date: '2026-07-23', time }, { date: '2026-07-24', time }]),
  { date: '2026-07-28', time: '10:00' },
  { date: '2026-07-30', time: '15:00' },
];
const SCELTA_FIGMA: OrarioDisponibile = { date: '2026-07-24', time: '16:00' };
/** Risposte che fanno comparire quattro badge con la nutrizionista finta. */
const RISPOSTE_CON_BADGE: Risposte = { goal_step: ['lose-weight', 'gain-muscle-improve-training'], health_conditions: ['pregnancy-breastfeeding-postpartum'], dca_status: 'yes' };

const domanda = (passo: IdDomanda, selezione: string[], extra: Partial<Extract<FasePrenota, { tipo: 'domanda' }>> = {}): FasePrenota => ({ tipo: 'domanda', passo, selezione, salvataggio: false, errore: false, ...extra });
const dataOra = (extra: Partial<Extract<FasePrenota, { tipo: 'dataOra' }>> = {}): FasePrenota => ({ tipo: 'dataOra', nutrizionista: NUTRIZIONISTA_FINTA, orari: { tipo: 'pronto', orari: ORARI_FIGMA }, scheda: 0, scelta: SCELTA_FIGMA, invio: false, errore: null, ...extra });

const CAMPI_FIGMA: CampiAccount = { nome: 'Maria Rossi', email: 'maria.rossi@email.it', telefono: '333 1234567', password: 'segreta-12' };
const CAMPI_VUOTI: CampiAccount = { nome: '', email: '', telefono: '', password: '' };
const account = (extra: Partial<Extract<FasePrenota, { tipo: 'account' }>> = {}): FasePrenota => ({ tipo: 'account', nutrizionista: NUTRIZIONISTA_FINTA, campi: CAMPI_FIGMA, consenso: true, errori: {}, avviso: null, invio: false, emailEsistente: false, richiamo: null, ...extra });
const controllaEmail = (extra: Partial<Extract<FasePrenota, { tipo: 'controllaEmail' }>> = {}): FasePrenota => ({ tipo: 'controllaEmail', email: CAMPI_FIGMA.email, reinvioDalle: 0, reinvio: false, esitoReinvio: null, verifica: false, ...extra });

function statoIniziale(chiave: ChiaveStatoPrenota): { stato: StatoPrenota; attesaFerma?: SchermataPrenotaProps['attesaFerma'] } {
  const con = (fase: FasePrenota, risposte: Risposte = {}, attesaFerma?: SchermataPrenotaProps['attesaFerma']) => ({ stato: { fase, risposte }, attesaFerma });
  // La barra del disegno è ferma a 96 su 353 in tutte le schermate.
  const barra = 96 / 353;
  switch (chiave) {
    case 'prenota-1-accesso':
    case 'prenota-2-introduzione':
      return con({ tipo: 'introduzione', avvio: false, errore: false });
    case 'prenota-2-errore':
      return con({ tipo: 'introduzione', avvio: false, errore: true });
    case 'prenota-3-singola':
      return con(domanda('q1', ['25-34']));
    case 'prenota-4-multipla':
      return con(domanda('q3', ['lose-weight', 'learn-healthy-eating']));
    case 'prenota-4-uomo':
      return con(domanda('q5', ['none']), { gender: 'male' });
    case 'prenota-4-lunga':
      return con(domanda('q7a', ['relapse-old-habits']), { medical_path: 'glp1-current', dca_status: 'yes', diet_experience_step: 'solo' });
    case 'prenota-4-errore':
      return con(domanda('q4', ['vegetarian'], { errore: true }));
    case 'prenota-5-intermezzo':
      return con({ tipo: 'intermezzo', passo: 'q6_3' });
    case 'prenota-6-ultima':
      return con(domanda('q10', ['quick-preparations']));
    case 'prenota-7-attesa':
      return con({ tipo: 'attesaAnteprima' }, {}, { frase: 0, barra });
    case 'prenota-7-quasi':
      return con({ tipo: 'attesaAnteprima' }, {}, { frase: 2, quasi: true, barra: 335 / 353 });
    case 'prenota-7-animata':
      return con({ tipo: 'attesaAnteprima' });
    case 'prenota-8-anteprima':
      return con({ tipo: 'anteprima', supporto: ANTEPRIMA_FINTA.support_bullets, piano: ANTEPRIMA_FINTA.diet_bullets, riserva: false });
    case 'prenota-8-riserva':
      return con({ tipo: 'anteprima', supporto: [...ANTEPRIMA_DI_RISERVA.supporto], piano: [...ANTEPRIMA_DI_RISERVA.piano], riserva: true });
    case 'prenota-9-ricerca':
      return con({ tipo: 'attesaAssegnazione' }, {}, { barra });
    case 'prenota-10-nutrizionista':
      return con({ tipo: 'nutrizionista', nutrizionista: NUTRIZIONISTA_FINTA }, RISPOSTE_CON_BADGE);
    case 'prenota-10-senza-badge':
      return con({ tipo: 'nutrizionista', nutrizionista: { ...NUTRIZIONISTA_FINTA, title: null, registration_number: null, who_are_you: null, certifications: null, competences: null } });
    case 'prenota-11-data-ora':
      return con(dataOra());
    case 'prenota-11-caricamento':
      return con(dataOra({ orari: { tipo: 'caricamento' }, scelta: null }));
    case 'prenota-11-errore-orari':
      return con(dataOra({ orari: { tipo: 'errore' }, scelta: null }));
    case 'prenota-11-non-disponibile':
      return con(dataOra({ scelta: null, errore: 'nonDisponibile' }));
    case 'prenota-11-nessun-orario':
      return con(dataOra({ orari: { tipo: 'pronto', orari: [] }, scelta: null }));
    case 'prenota-12-account':
      return con(account({ campi: CAMPI_VUOTI, consenso: false }));
    case 'prenota-12.1-consenso':
      return con(account());
    case 'prenota-12-errori':
      return con(account({ campi: { nome: 'Maria', email: 'maria@', telefono: '333', password: 'corta' }, errori: { nome: TESTI_ACCOUNT.campi.nome.errore, email: TESTI_ACCOUNT.campi.email.errore, telefono: TESTI_ACCOUNT.campi.telefono.errore, password: TESTI_ACCOUNT.campi.password.errore } }));
    case 'prenota-12-avviso':
      return con(account({ avviso: TESTI_ACCOUNT.riprova }));
    case 'prenota-12-invio':
      return con(account({ invio: true }));
    case 'prenota-13-email-registrata':
      return con(account({ emailEsistente: true, errori: { email: TESTI_ACCOUNT.emailEsistente } }));
    case 'prenota-14-controlla-email':
      return con(controllaEmail());
    case 'prenota-14-attesa':
      return con(controllaEmail({ reinvioDalle: Date.now() + 42_000 }));
    case 'prenota-14-inviata':
      return con(controllaEmail({ reinvioDalle: Date.now() + 60_000, esitoReinvio: 'inviata' }));
    case 'prenota-14-troppi':
      return con(controllaEmail({ reinvioDalle: Date.now() + 60_000, esitoReinvio: 'troppi' }));
    case 'prenota-14.2-accesso-in-corso':
      return con(controllaEmail({ verifica: true }));
    case 'prenota-15-nessuna-disponibilita':
      return con({ tipo: 'nessunaDisponibilita' });
    case 'prenota-16-scaduto':
      return con({ tipo: 'scaduto' });
  }
}

const nulla = () => {};

export function PrenotaSviluppo({ chiave }: { chiave: ChiaveStatoPrenota }) {
  const [{ stato, attesaFerma }, setProva] = useState(() => statoIniziale(chiave));
  const [email, setEmail] = useState('giulia.rossi@email.it');
  const [password, setPassword] = useState('');
  if (chiave === 'prenota-1-accesso') {
    return <SchermataAccesso email={email} password={password} onEmail={setEmail} onPassword={setPassword} onAccedi={nulla} onPasswordDimenticata={nulla} onReinvia={nulla} variante={{ tipo: 'normale' }} onPrenota={nulla} />;
  }
  const modifica = (cambia: (fase: FasePrenota) => FasePrenota) => setProva((p) => ({ ...p, stato: { ...p.stato, fase: cambia(p.stato.fase) } }));
  const azioni: AzioniPrenota = {
    onEsci: nulla,
    onInizia: nulla,
    onTocca: (c) => modifica((f) => (f.tipo === 'domanda' ? { ...f, errore: false, selezione: alternaRisposta(domandaPerId(f.passo), f.selezione, c) } : f)),
    onAvanti: nulla,
    onIndietro: nulla,
    onContinua: nulla,
    onScopriNutrizionista: nulla,
    onScegliDataEOra: nulla,
    onScheda: (scheda) => modifica((f) => (f.tipo === 'dataOra' ? { ...f, scheda } : f)),
    onOrario: (o) => modifica((f) => (f.tipo === 'dataOra' ? { ...f, errore: null, scelta: alternaScelta(f.scelta, o) } : f)),
    onRiprovaOrari: nulla,
    onConfermaOrario: nulla,
    onRicomincia: nulla,
    onCampo: (nome, valore) => modifica((f) => (f.tipo === 'account' ? { ...f, campi: { ...f.campi, [nome]: valore }, errori: { ...f.errori, [nome]: undefined }, emailEsistente: nome === 'email' ? false : f.emailEsistente } : f)),
    onConsenso: (consenso) => modifica((f) => (f.tipo === 'account' ? { ...f, consenso } : f)),
    onCreaAccount: nulla,
    onAccediEsistente: nulla,
    onTermini: nulla,
    onPrivacy: nulla,
    onReinvia: nulla,
    onWhatsApp: nulla,
  };
  return <SchermataPrenota stato={stato} azioni={azioni} attesaFerma={attesaFerma} />;
}

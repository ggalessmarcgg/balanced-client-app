import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { andamentoSettimana } from '@/core/diario/andamento';
import { aggiornaDiario, diarioLocaleIniziale, dopoCondivisione, type DiarioLocale, type StatoRiga } from '@/core/diario/bozza';
import { aggiornaGiornata, type GiornataLocale } from '@/core/diario/giornata';
import type { RigaSettimana } from '@/core/diario/letture';
import { BLOCCHI, bloccoSuccessivo, campiDaSalvare, DIARIO_VUOTO, type Blocco, type Diario, type Pasto } from '@/core/diario/modello';
import { giorniSettimana } from '@/core/diario/settimana';
import { pannelloRipresaAperto, percorsoDaRiga, tutorialConRipresa } from '@/core/percorso/percorso';
import type { StatoCliente } from '@/core/stato/stato';
import { azzeraRipresa, dopoCondivisione as dopoCondivisioneRipresa, segnaRipresaMostrata, usePannelloRipresa } from '@/servizi/ripresa';
import { statoCorrente, type EsitoStato } from '@/servizi/statoCliente';
import type { StatoPannello } from '@/servizi/usePannelloGiornata';
import type { NotificaBreveProps } from '@/ui/NotificaBreve';
import { SchermataOggi } from '@/ui/schermate/SchermataOggi';
import { PROFILO_PRENOTAZIONE } from '@/ui/sviluppo/StatiSviluppo';

// Pagina Oggi con dati finti per i confronti con Figma (sezioni "3 · Oggi e diario" e "3.2 · Giornate e storico"):
// venerdì 9 ottobre 2026 come nei disegni, settimana L M condivisi, M non condiviso, G condiviso, V oggi, S D futuri.
// Interattiva, nessuna scrittura.

const OGGI = '2026-10-09';
const CLIENT = 'finto';
const COMMENTO = 'Ottima giornata Giulia! Bene la colazione proteica e la camminata serale. A cena prova ad aggiungere una porzione di cereali integrali, così arrivi più sazia al mattino.';
type ValoriRiga = Partial<Pick<RigaSettimana, 'energy_level' | 'hydration_level' | 'sport_type' | 'sport_duration'>>;
const riga = (data: string, status: string, commento: string | null = null, letto: boolean | null = null, review_status: string | null = 'positive', valori: ValoriRiga = {}): RigaSettimana => ({
  id: data,
  submission_date: data,
  status,
  updated_at: null,
  energy_level: null,
  satiety_level: null,
  hydration_level: null,
  sport_type: null,
  sport_duration: null,
  ...valori,
  nutritionist_comment: commento,
  comment_author_id: commento ? 'autrice' : null,
  comment_acknowledged: letto,
  review_status,
});
/** Valutazioni: L approvata, M da rivedere con commento da leggere, M in attesa con commento letto, G in attesa, V oggi da rivedere con commento letto. */
const SETTIMANA_VALUTAZIONI: RigaSettimana[] = [
  riga('2026-10-05', 'submitted', null, null, 'positive'),
  riga('2026-10-06', 'submitted', COMMENTO, false, 'needs_review'),
  riga('2026-10-07', 'submitted', COMMENTO, true, null),
  riga('2026-10-08', 'submitted', null, null, null),
  riga('2026-10-09', 'submitted', COMMENTO, true, 'needs_review'),
];
const SETTIMANA: RigaSettimana[] = [riga('2026-10-05', 'submitted'), riga('2026-10-06', 'submitted'), riga('2026-10-08', 'submitted')];
/**
 * Fase 2 della nuova journey: giornate condivise fuori dal percorso (status outside_path). L e M con i valori, M in
 * bozza (non condiviso), G senza valori, V oggi condiviso: tutte cerchio bianco come una condivisa non ancora valutata.
 */
const SETTIMANA_FUORI_PERCORSO: RigaSettimana[] = [
  riga('2026-10-05', 'outside_path', null, null, null, { energy_level: 3, hydration_level: 3 }),
  riga('2026-10-06', 'outside_path', null, null, null, { energy_level: 4, hydration_level: 2, sport_type: 'camminata', sport_duration: '30m-1h' }),
  riga('2026-10-07', 'draft', null, null, null, { energy_level: 2 }),
  riga('2026-10-08', 'outside_path', null, null, null),
  riga('2026-10-09', 'outside_path', null, null, null, { energy_level: 3, hydration_level: 3, sport_type: 'camminata', sport_duration: '30m-1h' }),
];
/**
 * Andamento · 1 (479:1908): energia L 3, M 4, G 3; idratazione L 2 L, M 2 L, G +2,5 L; sport L riposo, M 30 min – 1 ora,
 * G meno di 30 min; mercoledì non condiviso; venerdì (oggi) in bozza con energia 4, idratazione +2,5 L e sport più di 1,5 ore.
 */
const SETTIMANA_ANDAMENTO: RigaSettimana[] = [
  riga('2026-10-05', 'submitted', null, null, 'positive', { energy_level: 3, hydration_level: 3 }),
  riga('2026-10-06', 'submitted', null, null, 'positive', { energy_level: 4, hydration_level: 3, sport_type: 'camminata', sport_duration: '30m-1h' }),
  riga('2026-10-08', 'submitted', null, null, 'positive', { energy_level: 3, hydration_level: 4, sport_type: 'corsa', sport_duration: '<30m' }),
];
const DIARIO_ANDAMENTO: Diario = { ...DIARIO_VUOTO, energy_level: 4, hydration_level: 4, sport_type: 'pesi', sport_duration: '>1.5h' };
/**
 * Casi limite dell'andamento: L con la sola energia (idratazione vuota, sport riposo), M con la durata storica "<20m"
 * (primo gradino) e idratazione <1 L, M condiviso con una durata non riconosciuta ("45 min": nessuna colonna),
 * G in bozza non condivisa (trattino), oggi con "Oggi riposo" in bozza e sola idratazione.
 */
const SETTIMANA_ANDAMENTO_CASI: RigaSettimana[] = [
  riga('2026-10-05', 'submitted', null, null, 'positive', { energy_level: 2 }),
  riga('2026-10-06', 'submitted', null, null, 'positive', { energy_level: 1, hydration_level: 1, sport_type: 'bici', sport_duration: '<20m' }),
  riga('2026-10-07', 'submitted', null, null, 'positive', { energy_level: 3, hydration_level: 2, sport_type: 'corsa', sport_duration: '45 min' }),
  riga('2026-10-08', 'draft', null, null, null, { energy_level: 4, hydration_level: 4 }),
];
const DIARIO_ANDAMENTO_CASI: Diario = { ...DIARIO_VUOTO, hydration_level: 2, riposo: true };
/** Giornate · 1 (474:1328): lunedì con commento letto, giovedì con commento da leggere. */
const SETTIMANA_COMMENTI: RigaSettimana[] = [riga('2026-10-05', 'submitted', COMMENTO, true), riga('2026-10-06', 'submitted'), riga('2026-10-08', 'submitted', COMMENTO, false)];

/** Diario della schermata Oggi · 2: colazione, pranzo e spuntini compilati, cena da scrivere. */
const DIARIO_PASTI: Diario = { ...DIARIO_VUOTO, breakfast: 'Yogurt greco, fiocchi d’avena e mirtilli', lunch: 'Insalata di farro con ceci e verdure', snacks: 'Una mela e qualche mandorla' };
/** Diario delle schermate Oggi · 3 e 4: energia Buona, sazietà 7, idratazione 2 L, camminata 30 min – 1 ora. */
const DIARIO_VALORI: Diario = { ...DIARIO_PASTI, dinner: 'Pesce al forno con patate', energy_level: 3, satiety_level: 7, hydration_level: 3, sport_type: 'camminata', sport_duration: '30m-1h' };
/** Giornata di giovedì 8 ottobre nelle schermate Giornate · 2 e 4 (solo colazione e pranzo) e · 3 (completa). */
const GIORNATA_BREVE: Diario = { ...DIARIO_VUOTO, breakfast: 'Yogurt greco con frutti di bosco e un caffè', lunch: 'Pasta al pomodoro e insalata mista' };
const GIORNATA_COMPLETA: Diario = {
  ...GIORNATA_BREVE,
  dinner: 'Pollo alla griglia con verdure',
  snacks: 'Una mela a metà pomeriggio',
  day_comment: 'Sabato sono a cena fuori con amici.',
  energy_level: 3,
  satiety_level: 7,
  hydration_level: 3,
  sport_type: 'camminata',
  sport_duration: '30m-1h',
};
const AUTRICE = { nome: 'Margherita', foto: null, iniziali: 'MC', fotoPronta: false };

/** Prove dei tocchi sulla Barra superiore (riquadri da 36 con area toccabile da 44): ogni tocco si annota in una lista globale di sviluppo. */
function segnaToccoBarra(quale: 'notifiche' | 'menu'): void {
  const globale = globalThis as unknown as { __tocchiBarra?: string[] };
  (globale.__tocchiBarra ??= []).push(quale);
}

export type ScenarioOggi =
  | 'daIniziare'
  | 'pasti'
  | 'valori'
  | 'sport'
  | 'sportRiposo'
  | 'commento'
  | 'bozza'
  | 'condiviso'
  | 'erroreSalvataggio'
  | 'condivisoNotifica'
  | 'avanzamento'
  | 'valoriVuoti'
  | 'settimanaCommento'
  | 'pannelloDaLeggere'
  | 'pannelloPienoLetto'
  | 'pannelloSenzaCommento'
  | 'pannelloModifica'
  | 'pannelloCaricamento'
  | 'pannelloErrore'
  | 'pastiSpuntini'
  | 'commentoTastiera'
  | 'oggiCommentoDaLeggere'
  | 'oggiCommentoLetto'
  | 'valutazioni'
  | 'andamento'
  | 'andamentoPochiDati'
  | 'andamentoCasi'
  | 'andamentoOggiCondiviso'
  // Nuova journey, lotto 2: consulenza in programma (promemoria in cima), tutorial del diario e legenda dei colori.
  | 'journey1'
  | 'tutorial8'
  | 'tutorial7'
  // Legenda con il promemoria in cima: la Card settimana è più in basso e la pagina scorre per far stare il fumetto.
  | 'tutorial7ConPromemoria'
  // Fase 2: consulenza in programma con le giornate della settimana condivise fuori dal percorso (oggi compreso).
  | 'fuoriPercorso'
  // Esperimenti sulla condivisione (30/12/2026): card con il messaggio del percorso, pannello "Bello rivederti" già
  // aperto, e il flusso completo dopo "Invia alla nutrizionista" con la rilettura finta dello stato.
  | 'percorso'
  | 'ripresa'
  | 'ripresaFlusso';

/**
 * Opzioni degli scenari degli esperimenti. `card` = valore di `stato_percorso.card` (anche sconosciuto); `rilettura` =
 * come va la rilettura dello stato dopo la condivisione finta (`mostrata`: riuscita, ma quella ripresa è già stata
 * mostrata; `nessuna`: riuscita senza ripresa; `lenta`: oltre i 2 secondi); `tutorial` = tutorial di Oggi che spetta.
 * Dai parametri della rotta: `nome` (vuoto o "-" = senza nome), `foto=no` (nutrizionista senza foto).
 */
export type OpzioniPercorso = {
  card?: string | null;
  bozza?: boolean;
  /** Card aperta su questo blocco (il messaggio del percorso resta anche mentre si scrive). */
  blocco?: Blocco;
  /** Flusso completo dalla card chiusa da iniziare: scrittura, bozza, chiusura, riapertura, invio, pannello. */
  daIniziare?: boolean;
  rilettura?: 'ok' | 'lenta' | 'fallita' | 'mostrata' | 'nessuna';
  tutorial?: 'diario' | 'legenda';
};

// Scenario "avanzamento": i blocchi cambiano da soli ogni 3 s (avanti e poi indietro) per verificare l'indicatore.
const CICLO_BLOCCHI: Blocco[] = ['pasti', 'valori', 'sport', 'commento', 'sport', 'valori', 'pasti'];
const PASSO_CICLO_MS = 3000;

function giornata(data: string, diario: Diario): GiornataLocale {
  return { id: data, data, diario, salvato: campiDaSalvare(diario), updatedAt: null, inAttesa: false, errore: null, modificatoAlle: null };
}

type Iniziale = {
  locale: DiarioLocale;
  blocco: Blocco | null;
  pasto: Pasto | null;
  settimana: RigaSettimana[];
  pannello: StatoPannello | null;
  schermoPieno?: boolean;
  commentoAFuoco?: boolean;
};

function iniziale(scenario: ScenarioOggi, opzioni: OpzioniPercorso = {}): Iniziale {
  const bozza = (diario: Diario): StatoRiga => ({ tipo: 'bozza', id: 'riga-finta', salvato: campiDaSalvare(diario) });
  const daIniziare = diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VUOTO, { tipo: 'assente' });
  const base = { blocco: null, pasto: null, settimana: SETTIMANA, pannello: null };
  switch (scenario) {
    case 'daIniziare':
    case 'journey1':
    case 'tutorial8':
      return { ...base, locale: daIniziare, ...(scenario === 'daIniziare' ? {} : { settimana: [] }) };
    case 'tutorial7':
    case 'tutorial7ConPromemoria':
      // Legenda: giornate valutate nei giorni passati, oggi ancora da iniziare.
      return { ...base, locale: daIniziare, settimana: SETTIMANA_VALUTAZIONI.filter((r) => r.submission_date !== OGGI) };
    case 'percorso': {
      // Come nei disegni: nessun giorno condiviso; "Riparti da oggi" ha il lunedì condiviso (1198:10641). Con la legenda
      // servono giornate valutate nei giorni passati.
      const settimana = opzioni.tutorial === 'legenda' ? SETTIMANA_VALUTAZIONI.filter((r) => r.submission_date !== OGGI) : opzioni.card === 'riparti' ? [riga('2026-10-05', 'submitted')] : [];
      return { ...base, settimana, blocco: opzioni.blocco ?? null, locale: opzioni.bozza ? diarioLocaleIniziale(CLIENT, OGGI, DIARIO_PASTI, bozza(DIARIO_PASTI)) : daIniziare };
    }
    case 'ripresa':
      // Pausa · 4 (1198:10842): oggi condiviso, nessun altro giorno della settimana.
      return {
        ...base,
        settimana: opzioni.tutorial === 'legenda' ? SETTIMANA_VALUTAZIONI.filter((r) => r.submission_date !== OGGI) : [],
        locale: dopoCondivisione(diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), 'riga-finta', '2026-10-09T19:12:00.000Z'),
      };
    case 'ripresaFlusso':
      return {
        ...base,
        settimana: opzioni.tutorial === 'legenda' ? SETTIMANA_VALUTAZIONI.filter((r) => r.submission_date !== OGGI) : [],
        locale: opzioni.daIniziare ? daIniziare : diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)),
        blocco: opzioni.daIniziare ? null : 'commento',
      };
    case 'fuoriPercorso':
      return {
        ...base,
        locale: dopoCondivisione(diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), OGGI, '2026-10-09T19:12:00.000Z', 'outside_path'),
        settimana: SETTIMANA_FUORI_PERCORSO,
      };
    case 'valoriVuoti':
      return { ...base, locale: daIniziare, blocco: 'valori' };
    case 'avanzamento':
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), blocco: 'pasti' };
    case 'pasti':
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, DIARIO_PASTI, bozza(DIARIO_PASTI)), blocco: 'pasti', pasto: 'dinner' };
    case 'pastiSpuntini':
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, DIARIO_PASTI, bozza(DIARIO_PASTI)), blocco: 'pasti', pasto: 'snacks' };
    case 'commentoTastiera':
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), blocco: 'commento', commentoAFuoco: true };
    case 'valutazioni':
      return {
        ...base,
        locale: dopoCondivisione(diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), OGGI, '2026-10-09T19:12:00.000Z'),
        settimana: SETTIMANA_VALUTAZIONI,
      };
    case 'oggiCommentoDaLeggere':
    case 'oggiCommentoLetto': {
      // Oggi condiviso e commentato: Giorno della settimana "Oggi con commento da leggere / letto" (704:436, 704:442).
      const letto = scenario === 'oggiCommentoLetto';
      return {
        ...base,
        locale: dopoCondivisione(diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), OGGI, '2026-10-09T19:12:00.000Z'),
        settimana: [...SETTIMANA_COMMENTI, riga(OGGI, 'submitted', COMMENTO, letto)],
      };
    }
    case 'andamento':
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, DIARIO_ANDAMENTO, bozza(DIARIO_ANDAMENTO)), settimana: SETTIMANA_ANDAMENTO };
    case 'andamentoPochiDati':
      // Andamento · 2 (479:2100): giorni condivisi senza alcun valore e nessuna bozza.
      return { ...base, locale: daIniziare };
    case 'andamentoCasi':
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, DIARIO_ANDAMENTO_CASI, { tipo: 'assente' }), settimana: SETTIMANA_ANDAMENTO_CASI };
    case 'andamentoOggiCondiviso':
      // Oggi condiviso: la colonna di venerdì è piena, con i valori della riga della settimana.
      return {
        ...base,
        locale: dopoCondivisione(diarioLocaleIniziale(CLIENT, OGGI, DIARIO_ANDAMENTO, bozza(DIARIO_ANDAMENTO)), OGGI, '2026-10-09T19:12:00.000Z'),
        settimana: [...SETTIMANA_ANDAMENTO, riga(OGGI, 'submitted', null, null, null, { energy_level: 2, hydration_level: 2, sport_type: 'nuoto', sport_duration: '1h-1.5h' })],
      };
    case 'valori':
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), blocco: 'valori' };
    case 'sport':
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), blocco: 'sport' };
    case 'sportRiposo': {
      const riposo: Diario = { ...DIARIO_VALORI, riposo: true, sport_type: null, sport_duration: null };
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, riposo, bozza(riposo)), blocco: 'sport' };
    }
    case 'commento':
      return { ...base, locale: diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), blocco: 'commento' };
    case 'bozza':
    case 'erroreSalvataggio':
      return {
        ...base,
        locale: { ...diarioLocaleIniziale(CLIENT, OGGI, DIARIO_PASTI, bozza(DIARIO_PASTI)), inAttesa: scenario === 'erroreSalvataggio', errore: scenario === 'erroreSalvataggio' ? 'rete' : null },
      };
    case 'condiviso':
    case 'condivisoNotifica':
      return { ...base, locale: dopoCondivisione(diarioLocaleIniziale(CLIENT, OGGI, DIARIO_VALORI, bozza(DIARIO_VALORI)), 'riga-finta', '2026-10-09T19:12:00.000Z') };
    case 'settimanaCommento':
      return { ...base, locale: daIniziare, settimana: SETTIMANA_COMMENTI };
    case 'pannelloDaLeggere':
      return {
        ...base,
        locale: daIniziare,
        settimana: SETTIMANA_COMMENTI,
        pannello: { data: '2026-10-08', fase: { tipo: 'pronto', giornata: giornata('2026-10-08', GIORNATA_BREVE), commento: { testo: COMMENTO, nuovo: true, autore: AUTRICE } }, modifica: null },
      };
    case 'pannelloPienoLetto':
      return {
        ...base,
        locale: daIniziare,
        settimana: SETTIMANA_COMMENTI,
        pannello: { data: '2026-10-08', fase: { tipo: 'pronto', giornata: giornata('2026-10-08', GIORNATA_COMPLETA), commento: { testo: COMMENTO, nuovo: false, autore: AUTRICE } }, modifica: null },
        schermoPieno: true,
      };
    case 'pannelloSenzaCommento':
      return {
        ...base,
        locale: daIniziare,
        settimana: SETTIMANA_COMMENTI,
        pannello: { data: '2026-10-06', fase: { tipo: 'pronto', giornata: giornata('2026-10-06', GIORNATA_BREVE), commento: null }, modifica: null },
      };
    case 'pannelloModifica':
      return {
        ...base,
        locale: daIniziare,
        settimana: SETTIMANA_COMMENTI,
        pasto: 'dinner',
        pannello: { data: '2026-10-08', fase: { tipo: 'pronto', giornata: giornata('2026-10-08', GIORNATA_COMPLETA), commento: { testo: COMMENTO, nuovo: false, autore: AUTRICE } }, modifica: 'pasti' },
      };
    case 'pannelloCaricamento':
      return { ...base, locale: daIniziare, settimana: SETTIMANA_COMMENTI, pannello: { data: '2026-10-08', fase: { tipo: 'caricamento' }, modifica: null } };
    case 'pannelloErrore':
      return { ...base, locale: daIniziare, settimana: SETTIMANA_COMMENTI, pannello: { data: '2026-10-08', fase: { tipo: 'rete' }, modifica: null } };
  }
}

/** Pannello finto per lo storico di sviluppo: giornata completa con commento letto (giovedì 8) o breve senza commento. */
export function pannelloDiProva(data: string): StatoPannello {
  const completa = data === '2026-10-08';
  return {
    data,
    fase: { tipo: 'pronto', giornata: giornata(data, completa ? GIORNATA_COMPLETA : GIORNATA_BREVE), commento: completa ? { testo: COMMENTO, nuovo: false, autore: AUTRICE } : null },
    modifica: null,
  };
}

/** Pannello finto: la giornata si apre dalla settimana con i dati di Figma (commento da leggere su giovedì, letto su lunedì). */
function pannelloFinto(data: string, righe: RigaSettimana[]): StatoPannello {
  const r = righe.find((x) => x.submission_date === data);
  const commento = r?.nutritionist_comment ? { testo: r.nutritionist_comment, nuovo: r.comment_acknowledged !== true, autore: AUTRICE } : null;
  return { data, fase: { tipo: 'pronto', giornata: giornata(data, data === '2026-10-08' ? GIORNATA_COMPLETA : GIORNATA_BREVE), commento }, modifica: null };
}

const OPZIONI_VUOTE: OpzioniPercorso = {};

/** Promemoria del disegno (Journey · 1, 1062:10091), con il mese minuscolo come in Menu · Appuntamenti. */
const PROMEMORIA_FIGMA = { giorno: 'Giovedì 15 ottobre', orario: '18:30 – 19:10', onPress: () => {} };

/** Rilettura finta dello stato dopo la condivisione: nessuna rete, solo un'attesa e uno stato costruito qui. */
function rileggiFinta(rilettura: NonNullable<OpzioniPercorso['rilettura']>): () => Promise<EsitoStato> {
  const stato: StatoCliente = { codice: 'J', profilo: { ...PROFILO_PRENOTAZIONE, clientId: CLIENT, percorso: rilettura === 'nessuna' ? null : { card: null, ripresaIl: OGGI } } };
  return () =>
    new Promise((risolvi) => {
      if (rilettura === 'fallita') setTimeout(() => risolvi({ tipo: 'rete' }), ATTESA_FINTA_MS);
      else setTimeout(() => risolvi({ tipo: 'ok', stato, daCache: false }), rilettura === 'lenta' ? ATTESA_FINTA_LENTA_MS : ATTESA_FINTA_MS);
    });
}
const ATTESA_FINTA_MS = 400;
const ATTESA_FINTA_LENTA_MS = 4000;

export function OggiSviluppo({ scenario, opzioni = OPZIONI_VUOTE }: { scenario: ScenarioOggi; opzioni?: OpzioniPercorso }) {
  // ?scorri=fondo: la pagina parte scorsa in fondo (screenshot delle card dell'andamento, sotto la piega).
  const { scorri, nome: nomeRichiesto, foto } = useLocalSearchParams<{ scorri?: string; nome?: string; foto?: string }>();
  const [stato] = useState(() => iniziale(scenario, opzioni));
  const [locale, setLocale] = useState(stato.locale);
  const [settimana, setSettimana] = useState(stato.settimana);
  const [blocco, setBlocco] = useState<Blocco | null>(stato.blocco);
  const [pannello, setPannello] = useState<StatoPannello | null>(stato.pannello);
  const [tutorial, setTutorial] = useState<'diario' | 'legenda' | null>(
    scenario === 'tutorial8' ? 'diario' : scenario === 'tutorial7' || scenario === 'tutorial7ConPromemoria' ? 'legenda' : (opzioni.tutorial ?? null),
  );
  const [notifica, setNotifica] = useState<'errore' | 'condiviso' | null>(scenario === 'erroreSalvataggio' ? 'errore' : scenario === 'condivisoNotifica' ? 'condiviso' : null);
  const [inviando, setInviando] = useState(false);

  // Esperimenti sulla condivisione. Nome: "Giulia" nelle card e "Alessandro" nel pannello come nei disegni; ?nome=… lo
  // cambia (vuoto o "-" = senza nome). Foto: quella della nutrizionista dell'account in sessione, se c'è; ?foto=no la toglie.
  const nome = nomeRichiesto === undefined ? (scenario === 'ripresa' || scenario === 'ripresaFlusso' ? 'Alessandro' : 'Giulia') : nomeRichiesto === '-' ? '' : nomeRichiesto;
  const inSessione = statoCorrente();
  const fotoNutrizionista = foto === 'no' || !inSessione || !('profilo' in inSessione) ? null : (inSessione.profilo.nutrizionista?.foto ?? null);
  // Pannello "Bello rivederti": aperto da subito nello scenario statico; nel flusso lo decide il servizio vero
  // (`dopoCondivisione` con la rilettura finta) e lo apre lo stesso hook della rotta di Oggi, con il cliente finto.
  const [ripresaStatica, setRipresaStatica] = useState(scenario === 'ripresa');
  const [flussoPronto, setFlussoPronto] = useState(scenario !== 'ripresaFlusso');
  useEffect(() => {
    if (scenario !== 'ripresaFlusso') return;
    void azzeraRipresa(CLIENT).then(() => {
      if (opzioni.rilettura === 'mostrata') segnaRipresaMostrata(CLIENT, OGGI);
      setFlussoPronto(true);
    });
  }, [scenario, opzioni.rilettura]);
  const ripresaFlusso = usePannelloRipresa(CLIENT, (giorno) =>
    pannelloRipresaAperto({ ripresa: giorno, oggiInVista: scenario === 'ripresaFlusso', cardAperta: blocco !== null, pannelloGiornata: pannello !== null, notifica: notifica !== null }),
  );
  const ripresaAperta = scenario === 'ripresa' ? ripresaStatica : ripresaFlusso.aperto;
  const tutorialDaMostrare = tutorialConRipresa(tutorial, scenario === 'ripresa' ? (ripresaStatica ? OGGI : null) : ripresaFlusso.ripresa);

  useEffect(() => {
    if (scenario !== 'avanzamento') return;
    let i = 0;
    const timer = setInterval(() => {
      i = (i + 1) % CICLO_BLOCCHI.length;
      setBlocco(CICLO_BLOCCHI[i] ?? null);
    }, PASSO_CICLO_MS);
    return () => clearInterval(timer);
  }, [scenario]);

  const aggiorna = useCallback((diario: Diario) => setLocale((l) => aggiornaDiario(l, diario)), []);
  const condividi = useCallback(() => {
    if (scenario !== 'ripresaFlusso') {
      setLocale((l) => dopoCondivisione(l, 'riga-finta', new Date().toISOString()));
      setBlocco(null);
      setNotifica('condiviso');
      return;
    }
    // Come in useDiario: giornata condivisa, poi il pannello oppure la Notifica breve, mai insieme.
    if (!flussoPronto) return;
    setInviando(true);
    setLocale((l) => dopoCondivisione(l, 'riga-finta', new Date().toISOString()));
    void dopoCondivisioneRipresa(CLIENT, rileggiFinta(opzioni.rilettura ?? 'ok')).then((seguito) => {
      setInviando(false);
      if (seguito.tipo !== 'pannello') setNotifica('condiviso');
      setBlocco(null);
    });
  }, [scenario, flussoPronto, opzioni.rilettura]);

  const apriGiorno = useCallback(
    (data: string) => {
      setPannello(pannelloFinto(data, settimana));
      // Il commento si segna letto all'apertura: il pallino diventa verde subito.
      setSettimana((righe) => righe.map((r) => (r.submission_date === data && r.nutritionist_comment ? { ...r, comment_acknowledged: true } : r)));
    },
    [settimana],
  );
  const modifica = useCallback((blocco: Blocco | null) => setPannello((p) => (p ? { ...p, modifica: blocco } : p)), []);
  const aggiornaGiornataAperta = useCallback(
    (diario: Diario) => setPannello((p) => (p && p.fase.tipo === 'pronto' ? { ...p, fase: { ...p.fase, giornata: aggiornaGiornata(p.fase.giornata, diario) } } : p)),
    [],
  );

  const propsNotifica: (NotificaBreveProps & { chiave?: string }) | undefined =
    notifica === 'errore'
      ? { tipo: 'errore', testo: 'Sei offline: le modifiche sono salvate sul telefono.', onRiprova: () => setNotifica(null) }
      : notifica === 'condiviso'
        ? { tipo: 'conferma', testo: 'Giornata condivisa con la tua nutrizionista.', onScomparsa: () => setNotifica(null) }
        : undefined;

  return (
    <SchermataOggi
      nome={nome}
      percorso={scenario === 'percorso' || opzioni.card ? percorsoDaRiga({ card: opzioni.card ?? null, ripresa_il: null }) : null}
      ripresa={
        scenario === 'ripresa' || scenario === 'ripresaFlusso'
          ? { aperto: ripresaAperta, foto: fotoNutrizionista, iniziali: 'MC', onChiudi: scenario === 'ripresa' ? () => setRipresaStatica(false) : ripresaFlusso.chiudi }
          : null
      }
      onNotifiche={() => segnaToccoBarra('notifiche')}
      onMenu={() => segnaToccoBarra('menu')}
      locale={locale}
      giorni={giorniSettimana(OGGI, settimana)}
      andamento={andamentoSettimana(OGGI, settimana, { diario: locale.diario, condiviso: locale.riga.tipo === 'condiviso' })}
      blocco={blocco}
      inviando={inviando}
      onScrivi={() => setBlocco('pasti')}
      onRacconta={() => {}}
      onChiudi={() => setBlocco(null)}
      onAvanti={() => setBlocco((b) => (b ? bloccoSuccessivo(b) : null))}
      onIndietro={() => setBlocco((b) => (b ? (BLOCCHI[BLOCCHI.indexOf(b) - 1] ?? b) : null))}
      onVaiA={setBlocco}
      onAggiorna={aggiorna}
      onCondividi={condividi}
      pastoApertoIniziale={stato.pannello ? null : stato.pasto}
      commentoAFuoco={stato.commentoAFuoco}
      scorriInFondoAllAvvio={scorri === 'fondo'}
      notifica={propsNotifica}
      promemoria={scenario === 'journey1' || scenario === 'tutorial8' || scenario === 'tutorial7ConPromemoria' || scenario === 'fuoriPercorso' ? PROMEMORIA_FIGMA : null}
      tutorial={tutorialDaMostrare ? { tipo: tutorialDaMostrare, onHoCapito: () => setTutorial(null) } : null}
      giornata={{
        pannello,
        onApriGiorno: apriGiorno,
        onChiudiPannello: () => setPannello(null),
        onRiprovaPannello: () => setPannello((p) => (p ? pannelloFinto(p.data, settimana) : p)),
        onModifica: () => modifica('pasti'),
        onChiudiModifica: () => modifica(null),
        onAvantiModifica: () => setPannello((p) => (p?.modifica ? { ...p, modifica: bloccoSuccessivo(p.modifica) ?? p.modifica } : p)),
        onIndietroModifica: () => setPannello((p) => (p?.modifica ? { ...p, modifica: BLOCCHI[BLOCCHI.indexOf(p.modifica) - 1] ?? p.modifica } : p)),
        onVaiAModifica: modifica,
        onAggiornaGiornata: aggiornaGiornataAperta,
        schermoPieno: stato.schermoPieno,
        pastoApertoIniziale: stato.pannello ? stato.pasto : null,
      }}
    />
  );
}

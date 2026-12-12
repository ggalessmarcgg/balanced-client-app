// Domande del questionario della prima prenotazione (nuova journey, Fase 3, lotto A): 17 schermate, 12 in sequenza
// per tutti, 14 con il ramo GLP-1 (q6_1, q6_2) oppure DCA (q6_4, q6_5), 16 con entrambi; q7 ha il ramo q7a/q7b.
// Copia di ~/Desktop/onboarding-v2/src/core/questions.ts: testi ESATTI del funnel (non riformulare), chiavi = whitelist
// di upsert-lead-v3, ordine delle opzioni = ordine dei vocabolari. Differenza di forma: le condizioni del funnel
// (funzioni `showIf`) qui sono nomi (`visibileSe`, `presenteSe`) valutati in sequenza.ts, così la configurazione resta
// un dato. Il percorso endocrinologo (glp1-screening) è escluso. Il test divergenza.test.ts confronta domanda per
// domanda con il funnel quando il repo è sul disco.
import type { CampoRisposta, TipoEsperienza } from './tipi.ts';

export type IdDomanda = 'q1' | 'q2' | 'q3' | 'q4' | 'q5' | 'q6' | 'q6_1' | 'q6_2' | 'q6_3' | 'q6_4' | 'q6_5' | 'q7' | 'q7a' | 'q7b' | 'q8' | 'q9' | 'q10';

/** Condizioni sulle risposte precedenti: `nonUomo` (genere diverso da Uomo), `glp1` (assume farmaci GLP-1), `dca` (dichiara un DCA). */
export type CondizioneDomanda = 'nonUomo' | 'glp1' | 'dca';

export type OpzioneDomanda = {
  chiave: string;
  etichetta: string;
  /** Opzione mostrata solo se la condizione è vera (assente = sempre). La chiave resta valida per copia locale e server. */
  visibileSe?: CondizioneDomanda;
};

export type Domanda = {
  id: IdDomanda;
  campo: CampoRisposta;
  titolo: string;
  sottotitolo?: string;
  tipo: 'singola' | 'multipla';
  opzioni: OpzioneDomanda[];
  regole?: { minimo?: number; massimo?: number; esclusiva?: string };
  /** Domanda nella sequenza solo se la condizione è vera (assente = sempre). */
  presenteSe?: CondizioneDomanda;
  /** Solo q7a/q7b: il ramo scritto in `experience_details_step.type`. */
  ramoEsperienza?: TipoEsperienza;
  /** Solo q10: etichetta del pulsante al posto di "Avanti". */
  etichettaAvanti?: string;
};

export const DOMANDE: Domanda[] = [
  {
    id: 'q1',
    campo: 'age_range',
    titolo: 'Qual è la tua età?',
    tipo: 'singola',
    opzioni: [
      { chiave: '18-24', etichetta: '18 - 24 anni' },
      { chiave: '25-34', etichetta: '25 - 34 anni' },
      { chiave: '35-44', etichetta: '35 - 44 anni' },
      { chiave: '45-54', etichetta: '45 - 54 anni' },
      { chiave: '55+', etichetta: '+ 55 anni' },
    ],
  },
  {
    id: 'q2',
    campo: 'gender',
    titolo: 'In che genere ti identifichi?',
    tipo: 'singola',
    opzioni: [
      { chiave: 'male', etichetta: 'Uomo' },
      { chiave: 'female', etichetta: 'Donna' },
      { chiave: 'prefer-not-to-say', etichetta: 'Preferisco non dirlo' },
    ],
  },
  {
    id: 'q3',
    campo: 'goal_step',
    titolo: 'Per quale motivo sei qui?',
    sottotitolo: 'Puoi scegliere fino a 3 risposte',
    tipo: 'multipla',
    opzioni: [
      { chiave: 'lose-weight', etichetta: 'Perdere peso' },
      { chiave: 'feel-better-physically', etichetta: 'Sentirmi meglio fisicamente' },
      { chiave: 'improve-health', etichetta: 'Migliorare la mia salute' },
      { chiave: 'diet-fit-lifestyle', etichetta: 'Trovare una dieta adatta al mio stile di vita' },
      { chiave: 'learn-healthy-eating', etichetta: 'Imparare a mangiare sano' },
      { chiave: 'gain-muscle-improve-training', etichetta: 'Migliorare le prestazioni sportive o mettere massa' },
    ],
    regole: { minimo: 1, massimo: 3 },
  },
  {
    id: 'q4',
    campo: 'diet_preference',
    titolo: 'Quale regime alimentare vorresti seguire?',
    tipo: 'singola',
    opzioni: [
      { chiave: 'omnivore', etichetta: 'Onnivoro' },
      { chiave: 'pescatarian', etichetta: 'Pescetariano' },
      { chiave: 'vegetarian', etichetta: 'Vegetariano' },
      { chiave: 'vegan', etichetta: 'Vegano' },
    ],
  },
  {
    id: 'q5',
    campo: 'health_conditions',
    titolo: 'Hai una di queste condizioni?',
    tipo: 'multipla',
    opzioni: [
      { chiave: 'gi-issues', etichetta: 'Gonfiore, digestione difficile o intestino irritabile' },
      { chiave: 'high-cholesterol-triglycerides', etichetta: 'Colesterolo o trigliceridi alti' },
      { chiave: 'blood-sugar-insulin-diabetes', etichetta: 'Glicemia alta, insulino-resistenza o diabete' },
      { chiave: 'thyroid-issues', etichetta: 'Problemi alla tiroide' },
      { chiave: 'hypertension-cardiovascular', etichetta: 'Pressione alta o problemi cardiovascolari' },
      { chiave: 'cycle-pcos-endometriosis', etichetta: 'Ciclo irregolare, PCOS o endometriosi', visibileSe: 'nonUomo' },
      { chiave: 'menopause', etichetta: 'Menopausa', visibileSe: 'nonUomo' },
      { chiave: 'pregnancy-breastfeeding-postpartum', etichetta: 'Gravidanza, allattamento o post parto', visibileSe: 'nonUomo' },
      { chiave: 'other-condition', etichetta: 'Altro' },
      { chiave: 'none', etichetta: 'Nessuna' },
    ],
    regole: { minimo: 1, esclusiva: 'none' },
  },
  {
    id: 'q6',
    campo: 'medical_path',
    titolo: 'Stai seguendo un percorso medico per il peso?',
    tipo: 'singola',
    opzioni: [
      { chiave: 'no', etichetta: 'No' },
      { chiave: 'glp1-current', etichetta: 'Sto assumendo farmaci GLP-1 (es. Ozempic, Wegovy, Mounjaro)' },
      { chiave: 'bariatric-surgery', etichetta: 'Ho fatto un intervento di chirurgia bariatrica' },
      { chiave: 'glp1-considering', etichetta: 'Sto valutando i farmaci GLP-1 con il mio medico' },
    ],
  },
  {
    id: 'q6_1',
    campo: 'glp1_duration',
    titolo: 'Da quanto tempo li assumi?',
    tipo: 'singola',
    opzioni: [
      { chiave: 'about-to-start', etichetta: 'Sto per iniziare' },
      { chiave: 'under-3-months', etichetta: 'Meno di 3 mesi' },
      { chiave: '3-6-months', etichetta: 'Da 3 a 6 mesi' },
      { chiave: 'over-6-months', etichetta: 'Più di 6 mesi' },
      { chiave: 'stopping-or-stopped', etichetta: 'Sto per smettere o ho smesso da poco' },
    ],
    presenteSe: 'glp1',
  },
  {
    id: 'q6_2',
    campo: 'glp1_help',
    titolo: 'Su cosa ti serve più aiuto?',
    sottotitolo: 'Puoi scegliere fino a 2 risposte',
    tipo: 'multipla',
    opzioni: [
      { chiave: 'eat-enough-low-appetite', etichetta: 'Mangiare abbastanza anche con poca fame' },
      { chiave: 'nausea-digestive', etichetta: 'Gestire nausea o fastidi digestivi' },
      { chiave: 'preserve-muscle', etichetta: 'Non perdere massa muscolare' },
      { chiave: 'avoid-regain', etichetta: 'Non riprendere peso quando smetterò' },
      { chiave: 'lasting-habits', etichetta: 'Costruire abitudini che durino nel tempo' },
      { chiave: 'none', etichetta: 'Nessuna delle precedenti' },
    ],
    regole: { minimo: 1, massimo: 2, esclusiva: 'none' },
    presenteSe: 'glp1',
  },
  {
    id: 'q6_3',
    campo: 'dca_status',
    titolo: 'Hai ricevuto una diagnosi di disturbo del comportamento alimentare (DCA) o pensi di soffrirne?',
    tipo: 'singola',
    opzioni: [
      { chiave: 'yes', etichetta: 'Sì' },
      { chiave: 'no', etichetta: 'No' },
    ],
  },
  {
    id: 'q6_4',
    campo: 'dca_duration',
    titolo: 'Da quanto tempo ne soffri?',
    tipo: 'singola',
    opzioni: [
      { chiave: 'under-1-year', etichetta: 'Meno di 1 anno' },
      { chiave: '1-3-years', etichetta: '1–3 anni' },
      { chiave: '3-10-years', etichetta: '3–10 anni' },
      { chiave: 'over-10-years', etichetta: 'Più di 10 anni' },
    ],
    presenteSe: 'dca',
  },
  {
    id: 'q6_5',
    campo: 'dca_psychotherapy',
    titolo: 'Hai seguito o stai seguendo un percorso di psicoterapia per il tuo DCA?',
    tipo: 'singola',
    opzioni: [
      { chiave: 'current', etichetta: 'Sì, attualmente' },
      { chiave: 'past', etichetta: 'Sì, in passato' },
      { chiave: 'considering', etichetta: 'Sto considerando di iniziare' },
      { chiave: 'no', etichetta: 'No' },
    ],
    presenteSe: 'dca',
  },
  {
    id: 'q7',
    campo: 'diet_experience_step',
    titolo: 'Hai già provato a seguire un piano alimentare?',
    tipo: 'singola',
    opzioni: [
      { chiave: 'nutritionist', etichetta: 'Con il nutrizionista' },
      { chiave: 'solo', etichetta: 'Da solo fai da te' },
      { chiave: 'self-with-app', etichetta: 'Da solo con App' },
      { chiave: 'never', etichetta: 'Mai' },
    ],
  },
  {
    id: 'q7a',
    campo: 'experience_details_step',
    titolo: 'E come è andata? Ti rivedi in una delle seguenti situazioni?',
    sottotitolo: 'Puoi scegliere fino a 3 risposte',
    tipo: 'multipla',
    opzioni: [
      { chiave: 'relapse-old-habits', etichetta: 'Sono riuscito per un periodo, poi ho ripreso le vecchie abitudini' },
      { chiave: 'could-not-apply-plan', etichetta: 'Non sono mai riuscito a mettere in pratica il piano' },
      { chiave: 'plan-too-rigid-generic', etichetta: 'Il piano era troppo rigido o generico, non pensato per me' },
      { chiave: 'felt-unfollowed-or-judged', etichetta: 'Mi sentivo poco seguito o giudicato dal professionista/programma' },
      { chiave: 'demotivated-over-time', etichetta: 'Il piano funzionava ma mi sono demotivato nel tempo' },
      { chiave: 'consistent-long-term', etichetta: 'Sono riuscito a essere costante nel tempo' },
    ],
    regole: { minimo: 1, massimo: 3 },
    ramoEsperienza: 'past_experience',
  },
  {
    id: 'q7b',
    campo: 'experience_details_step',
    titolo: 'Ti rivedi in una delle seguenti situazioni?',
    sottotitolo: 'Puoi scegliere fino a 3 risposte',
    tipo: 'multipla',
    opzioni: [
      { chiave: 'relapse-old-habits', etichetta: 'Temo di riuscire a seguire ma poi di riprendere le vecchie abitudini' },
      { chiave: 'could-not-apply-plan', etichetta: 'Temo di non riuscire mai a mettere in pratica il piano' },
      { chiave: 'plan-too-rigid-generic', etichetta: 'Temo che il piano sia troppo rigido o generico, non pensato per me' },
      { chiave: 'felt-unfollowed-or-judged', etichetta: 'Temo di sentirmi poco seguito o giudicato dal professionista/programma' },
      { chiave: 'demotivated-over-time', etichetta: 'Ho paura che il piano funzioni ma di demotivarmi nel tempo' },
      { chiave: 'consistent-long-term', etichetta: 'Penso di riuscire ad essere costante' },
    ],
    regole: { minimo: 1, massimo: 3 },
    ramoEsperienza: 'no_experience',
  },
  {
    id: 'q8',
    campo: 'adherence_challenges',
    titolo: 'Quali situazioni ti mettono più in difficoltà nel seguire un piano alimentare?',
    tipo: 'multipla',
    opzioni: [
      { chiave: 'evening-hunger', etichetta: 'Fame serale o spuntini fuori pasto' },
      { chiave: 'social-eating-events', etichetta: 'Cene, aperitivi o situazioni di socialità' },
      { chiave: 'stress-emotional-days', etichetta: 'Giornate di stress o cariche di emotività' },
      { chiave: 'work-travel-commitments', etichetta: 'Trasferte, turni o impegni di lavoro' },
      { chiave: 'low-time-practical-issues', etichetta: 'Poco tempo per cucinare o altri elementi pratici' },
      { chiave: 'home-temptations', etichetta: 'Tentazioni in casa' },
      { chiave: 'holidays-no-routine', etichetta: 'Vacanze o periodi senza routine' },
      { chiave: 'none', etichetta: 'Nessuna' },
    ],
    regole: { minimo: 1, esclusiva: 'none' },
  },
  {
    id: 'q9',
    campo: 'reaction_to_setbacks',
    titolo: 'Quando non riesci a seguire il piano per alcuni giorni, cosa ti succede di solito?',
    tipo: 'singola',
    opzioni: [
      { chiave: 'quit-demotivated', etichetta: 'Mi sento demotivato e mollo' },
      { chiave: 'compensate-next-days', etichetta: 'Cerco di recuperare nei giorni successivi' },
      { chiave: 'ask-for-help', etichetta: 'Chiedo aiuto e consigli a qualcuno' },
      { chiave: 'self-fix', etichetta: 'Provo a rimediare in maniera autonoma' },
      { chiave: 'resume-normally', etichetta: 'Riprendo a seguire il piano normalmente' },
    ],
  },
  {
    id: 'q10',
    campo: 'plan_preferences',
    titolo: 'Se pensi al tuo piano alimentare, fai una delle seguenti considerazioni?',
    tipo: 'multipla',
    opzioni: [
      { chiave: 'avoid-food-boredom', etichetta: 'Non voglio stufarmi del cibo' },
      { chiave: 'cook-for-family', etichetta: 'Devo cucinare anche per altri / famiglia' },
      { chiave: 'quick-preparations', etichetta: 'Voglio impiegare poco tempo nelle preparazioni' },
      { chiave: 'need-choice-options', etichetta: 'Voglio opzioni fra cui poter scegliere' },
      { chiave: 'precise-meal-guidance', etichetta: 'Voglio indicazioni precise per ogni pasto' },
      { chiave: 'fit-work-shifts', etichetta: 'Voglio che si adegui ai miei turni di lavoro' },
    ],
    regole: { minimo: 1 },
    etichettaAvanti: 'Completa e vedi anteprima',
  },
];

export function domandaPerId(id: IdDomanda): Domanda {
  const domanda = DOMANDE.find((d) => d.id === id);
  if (!domanda) throw new Error(`Domanda sconosciuta: ${id}`);
  return domanda;
}

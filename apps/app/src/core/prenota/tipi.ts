// Tipi del questionario della prima prenotazione, portati da ~/Desktop/onboarding-v2/src/core/types.ts. I nomi dei
// campi delle risposte e delle risposte del server sono il contratto di upsert-lead-v3 e generate-plan-preview-v3:
// restano quelli del funnel (inglese), il resto è in italiano come nel resto di src/core.
import type {
  ADHERENCE_CHALLENGES,
  AGE_RANGE,
  DCA_DURATION,
  DCA_PSYCHOTHERAPY,
  DCA_STATUS,
  DIET_EXPERIENCE_STEP,
  DIET_PREFERENCE,
  EXPERIENCE_TYPE,
  EXPERIENCES,
  GENDER,
  GLP1_DURATION,
  GLP1_HELP,
  GOAL_STEP,
  HEALTH_CONDITIONS,
  MEDICAL_PATH,
  PLAN_PREFERENCES,
  REACTION_TO_SETBACKS,
} from './vocabolari.ts';

export type FasciaEta = (typeof AGE_RANGE)[number];
export type Genere = (typeof GENDER)[number];
export type Obiettivo = (typeof GOAL_STEP)[number];
export type RegimeAlimentare = (typeof DIET_PREFERENCE)[number];
export type Condizione = (typeof HEALTH_CONDITIONS)[number];
export type PercorsoMedico = (typeof MEDICAL_PATH)[number];
export type DurataGlp1 = (typeof GLP1_DURATION)[number];
export type AiutoGlp1 = (typeof GLP1_HELP)[number];
export type StatoDca = (typeof DCA_STATUS)[number];
export type DurataDca = (typeof DCA_DURATION)[number];
export type PsicoterapiaDca = (typeof DCA_PSYCHOTHERAPY)[number];
export type EsperienzaDieta = (typeof DIET_EXPERIENCE_STEP)[number];
export type TipoEsperienza = (typeof EXPERIENCE_TYPE)[number];
export type Esperienza = (typeof EXPERIENCES)[number];
export type Difficolta = (typeof ADHERENCE_CHALLENGES)[number];
export type ReazioneAgliStop = (typeof REACTION_TO_SETBACKS)[number];
export type PreferenzaPiano = (typeof PLAN_PREFERENCES)[number];

/** Valore di q7a/q7b: stesse chiavi per i due rami, `type` dice quale. */
export type DettagliEsperienza = { type: TipoEsperienza; experiences: Esperienza[] };

/** Risposte accumulate: chiave = nome del campo sul server (un campo per chiamata `update`). */
export type Risposte = {
  age_range?: FasciaEta;
  gender?: Genere;
  /** 1–3 */
  goal_step?: Obiettivo[];
  diet_preference?: RegimeAlimentare;
  /** almeno 1, `none` esclusiva */
  health_conditions?: Condizione[];
  medical_path?: PercorsoMedico;
  /** solo con medical_path `glp1-current` */
  glp1_duration?: DurataGlp1;
  /** 1–2, `none` esclusiva; solo con medical_path `glp1-current` */
  glp1_help?: AiutoGlp1[];
  dca_status?: StatoDca;
  /** solo con dca_status `yes` */
  dca_duration?: DurataDca;
  /** solo con dca_status `yes` */
  dca_psychotherapy?: PsicoterapiaDca;
  diet_experience_step?: EsperienzaDieta;
  experience_details_step?: DettagliEsperienza;
  adherence_challenges?: Difficolta[];
  reaction_to_setbacks?: ReazioneAgliStop;
  plan_preferences?: PreferenzaPiano[];
};

export type CampoRisposta = keyof Risposte;
export type ValoreRisposta = NonNullable<Risposte[CampoRisposta]>;

/** Il server conserva solo source, medium e campaign. */
export type Utm = { utm_source?: string; utm_medium?: string; utm_campaign?: string };

/** Anteprima del percorso (generate-plan-preview-v3): tre frasi per card; `used_usps` non si mostra. */
export type Anteprima = { support_bullets: string[]; diet_bullets: string[]; used_usps?: { support: string[]; diet: string[] } };

/** Profilo pubblico restituito da `assign_nutritionist` (nutritionist_profiles): sempre completo, mai una seconda lettura. */
export type NutrizionistaAssegnata = {
  id: string;
  full_name: string;
  title: string | null;
  registration_number: string | null;
  app_square_photo_url: string | null;
  who_are_you: string | null;
  certifications: string[] | null;
  competences: string[] | null;
};

/** Codici reali del server più quelli del client (`network_error`, `timeout`); il tipo resta aperto. */
export type CodiceErrore =
  | 'invalid_input'
  | 'lead_not_found'
  | 'lead_not_open'
  | 'lead_expired'
  | 'invalid_field'
  | 'insufficient_answers'
  | 'unsupported_questionnaire_version'
  | 'unknown_action'
  | 'generation_failed'
  | 'no_nutritionist_available'
  | 'nutritionist_not_assigned'
  | 'invalid_slot_format'
  | 'slot_in_past'
  | 'internal_error'
  | 'network_error'
  | 'timeout'
  | (string & {});

export type ErroreApi = { ok: false; code: CodiceErrore; message: string };
export type EsitoApi<T> = { ok: true; data: T } | ErroreApi;

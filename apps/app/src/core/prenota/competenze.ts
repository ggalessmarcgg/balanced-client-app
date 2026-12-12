// "Competenze · Perché è adatta a te" della pagina della nutrizionista: regola risposta → competenza estratta in logica
// pura da ~/Desktop/onboarding-v2/src/ui/pages/NutritionistPage.tsx (HEALTH_COMPETENCE, MEDICAL_COMPETENCE,
// GOAL_COMPETENCE, requestedCompetences, competenceBadges), dove nel funnel vive nella pagina web. Le etichette sono
// quelle di src/core/nutrizionista/competenze.ts (già copia di BADGE_LABEL).
// Un badge compare solo se la competenza richiesta dalle risposte è tra quelle della nutrizionista assegnata.
// Ordine: i filtri nella priorità del matching (DCA → GLP-1 → benessere intestinale → dieta vegetariana/vegana → sport),
// poi le condizioni di q5, poi q6, poi gli obiettivi di q3; senza doppioni; senza badge la card non si mostra.
import { ETICHETTE_COMPETENZE } from '../nutrizionista/competenze.ts';
import type { Condizione, NutrizionistaAssegnata, Obiettivo, PercorsoMedico, Risposte } from './tipi.ts';

export const COMPETENZA_PER_CONDIZIONE: Partial<Record<Condizione, string>> = {
  'gi-issues': 'gut-health',
  'high-cholesterol-triglycerides': 'insulin-resistance-metabolic',
  'blood-sugar-insulin-diabetes': 'insulin-resistance-metabolic',
  'thyroid-issues': 'insulin-resistance-metabolic',
  'hypertension-cardiovascular': 'clinical-nutrition',
  'cycle-pcos-endometriosis': 'womens-health',
  menopause: 'womens-health',
  'pregnancy-breastfeeding-postpartum': 'pregnancy-breastfeeding',
};
export const COMPETENZA_PER_PERCORSO_MEDICO: Partial<Record<PercorsoMedico, string>> = {
  'bariatric-surgery': 'overweight-obesity',
  'glp1-considering': 'overweight-obesity',
};
export const COMPETENZA_PER_OBIETTIVO: Record<Obiettivo, string> = {
  'lose-weight': 'weight-loss',
  'gain-muscle-improve-training': 'sports-nutrition',
  'feel-better-physically': 'nutrition-education-counseling',
  'improve-health': 'nutrition-education-counseling',
  'diet-fit-lifestyle': 'nutrition-education-counseling',
  'learn-healthy-eating': 'nutrition-education-counseling',
};

/** Competenze richieste dalle risposte, nell'ordine di visualizzazione, senza doppioni. */
export function competenzeRichieste(risposte: Risposte): string[] {
  const esito: string[] = [];
  const aggiungi = (competenza: string | undefined) => {
    if (competenza && !esito.includes(competenza)) esito.push(competenza);
  };
  if (risposte.dca_status === 'yes') aggiungi('eating-disorders');
  if (risposte.medical_path === 'glp1-current') aggiungi('glp1-medical-path');
  if (risposte.health_conditions?.includes('gi-issues')) aggiungi('gut-health');
  if (risposte.diet_preference === 'vegetarian' || risposte.diet_preference === 'vegan') aggiungi('vegetarian-vegan');
  if (risposte.goal_step?.includes('gain-muscle-improve-training')) aggiungi('sports-nutrition');
  for (const condizione of risposte.health_conditions ?? []) aggiungi(COMPETENZA_PER_CONDIZIONE[condizione]);
  if (risposte.medical_path) aggiungi(COMPETENZA_PER_PERCORSO_MEDICO[risposte.medical_path]);
  for (const obiettivo of risposte.goal_step ?? []) aggiungi(COMPETENZA_PER_OBIETTIVO[obiettivo]);
  return esito;
}

/** Etichette dei badge: competenze richieste ∩ competenze della nutrizionista (una chiave senza etichetta non si mostra). */
export function badgeCompetenze(risposte: Risposte, competenzeNutrizionista: string[] | null): string[] {
  const possedute = new Set(competenzeNutrizionista ?? []);
  return competenzeRichieste(risposte)
    .filter((competenza) => possedute.has(competenza))
    .map((competenza) => ETICHETTE_COMPETENZE[competenza])
    .filter((etichetta): etichetta is string => Boolean(etichetta));
}

/** Riserve del funnel per i campi vuoti del profilo (NutritionistPage.tsx, righe 93-99). */
export const RISERVE_PROFILO = {
  titolo: 'Dott.ssa',
  qualifica: 'Biologa Nutrizionista', // maiuscola di Figma (Prenota 10, 1041:9063); nel funnel "Biologa nutrizionista"
  chiSono: 'Nutrizionista specializzata con approccio personalizzato per ogni paziente.',
  certificazioni: ['Laurea magistrale in nutrizione umana', 'Master in alimentazione e dietetica applicata'],
} as const;

export type ProfiloMostrato = { nome: string; qualifica: string; numeroAlbo: string | null; foto: string | null; chiSono: string; certificazioni: string[]; badge: string[] };

/**
 * Profilo come lo mostra la pagina "La tua nutrizionista": "{title o Dott.ssa} {nome}", qualifica = title solo se
 * contiene "nutrizionist" (altrimenti la riserva), testo e certificazioni con le riserve, badge dalle risposte.
 */
export function profiloMostrato(nutrizionista: NutrizionistaAssegnata, risposte: Risposte): ProfiloMostrato {
  const titolo = nutrizionista.title?.trim() || '';
  const certificazioni = (nutrizionista.certifications ?? []).filter((c) => typeof c === 'string' && c.trim() !== '');
  return {
    nome: `${titolo || RISERVE_PROFILO.titolo} ${nutrizionista.full_name}`.trim(),
    qualifica: /nutrizionist/i.test(titolo) ? titolo : RISERVE_PROFILO.qualifica,
    numeroAlbo: nutrizionista.registration_number?.trim() || null,
    foto: nutrizionista.app_square_photo_url || null,
    chiSono: nutrizionista.who_are_you?.trim() || RISERVE_PROFILO.chiSono,
    certificazioni: certificazioni.length > 0 ? certificazioni : [...RISERVE_PROFILO.certificazioni],
    badge: badgeCompetenze(risposte, nutrizionista.competences),
  };
}

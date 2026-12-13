// Vocabolari del questionario della prima prenotazione (nuova journey, Fase 3, lotto A). Copia ESATTA di
// ~/Desktop/onboarding-v2/src/core/vocab.ts, che a sua volta è la whitelist di upsert-lead-v3: il server è la verità,
// un valore fuori elenco torna 422 invalid_field. Nomi e valori restano quelli del funnel (sono il contratto del
// server); il test divergenza.test.ts confronta le due copie quando il repo del funnel è sul disco.
export const AGE_RANGE = ['18-24', '25-34', '35-44', '45-54', '55+'] as const;
/** Il server salva `prefer-not-to-say` come `other`: l'app invia comunque `prefer-not-to-say`, come il funnel. */
export const GENDER = ['male', 'female', 'prefer-not-to-say'] as const;
export const GOAL_STEP = ['lose-weight', 'feel-better-physically', 'improve-health', 'diet-fit-lifestyle', 'learn-healthy-eating', 'gain-muscle-improve-training'] as const;
export const DIET_PREFERENCE = ['omnivore', 'pescatarian', 'vegetarian', 'vegan'] as const;
export const HEALTH_CONDITIONS = ['gi-issues', 'high-cholesterol-triglycerides', 'blood-sugar-insulin-diabetes', 'thyroid-issues', 'hypertension-cardiovascular', 'cycle-pcos-endometriosis', 'menopause', 'pregnancy-breastfeeding-postpartum', 'other-condition', 'none'] as const;
export const MEDICAL_PATH = ['no', 'glp1-current', 'bariatric-surgery', 'glp1-considering'] as const;
export const GLP1_DURATION = ['about-to-start', 'under-3-months', '3-6-months', 'over-6-months', 'stopping-or-stopped'] as const;
export const GLP1_HELP = ['eat-enough-low-appetite', 'nausea-digestive', 'preserve-muscle', 'avoid-regain', 'lasting-habits', 'none'] as const;
export const DCA_STATUS = ['no', 'yes'] as const;
export const DCA_DURATION = ['under-1-year', '1-3-years', '3-10-years', 'over-10-years'] as const;
export const DCA_PSYCHOTHERAPY = ['current', 'past', 'considering', 'no'] as const;
export const DIET_EXPERIENCE_STEP = ['nutritionist', 'solo', 'self-with-app', 'never'] as const;
export const EXPERIENCE_TYPE = ['past_experience', 'no_experience'] as const;
export const EXPERIENCES = ['relapse-old-habits', 'could-not-apply-plan', 'plan-too-rigid-generic', 'felt-unfollowed-or-judged', 'demotivated-over-time', 'consistent-long-term'] as const;
export const ADHERENCE_CHALLENGES = ['evening-hunger', 'social-eating-events', 'stress-emotional-days', 'work-travel-commitments', 'low-time-practical-issues', 'home-temptations', 'holidays-no-routine', 'none'] as const;
export const REACTION_TO_SETBACKS = ['quit-demotivated', 'compensate-next-days', 'ask-for-help', 'self-fix', 'resume-normally'] as const;
export const PLAN_PREFERENCES = ['avoid-food-boredom', 'cook-for-family', 'quick-preparations', 'need-choice-options', 'precise-meal-guidance', 'fit-work-shifts'] as const;

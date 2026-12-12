// Sequenza dei passi del questionario (funzioni pure), portata da ~/Desktop/onboarding-v2/src/core/funnel.ts:
// intro → q1…q5 → q6 → (q6_1 → q6_2 se medical_path = glp1-current) → q6_3 → (q6_4 → q6_5 se dca_status = yes)
// → q7 → (q7b se diet_experience_step = never, altrimenti q7a) → q8 → q9 → q10 → fine.
// L'intermezzo tra il gruppo q6 e q7 non è un passo: lo gestisce il flusso (flusso.ts), la barra resta ferma.
import { domandaPerId, type CondizioneDomanda, type Domanda, type IdDomanda, type OpzioneDomanda } from './domande.ts';
import type { Risposte } from './tipi.ts';

export type Passo = 'intro' | IdDomanda | 'fine';

const ORDINE: IdDomanda[] = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q6_1', 'q6_2', 'q6_3', 'q6_4', 'q6_5', 'q7', 'q7a', 'q8', 'q9', 'q10'];

/** La prima domanda dopo l'intermezzo. */
export const PRIMO_PASSO_DOPO_INTERMEZZO: Passo = 'q7';

export function condizioneVera(condizione: CondizioneDomanda | undefined, risposte: Risposte): boolean {
  if (condizione === 'nonUomo') return risposte.gender !== 'male';
  if (condizione === 'glp1') return risposte.medical_path === 'glp1-current';
  if (condizione === 'dca') return risposte.dca_status === 'yes';
  return true;
}

function ramoQ7(risposte: Risposte): IdDomanda {
  return risposte.diet_experience_step === 'never' ? 'q7b' : 'q7a';
}

/** Le domande della sequenza per le risposte correnti (rami risolti): 12, 14 o 16. */
export function sequenzaDomande(risposte: Risposte): IdDomanda[] {
  return ORDINE.map((id) => (id === 'q7a' ? ramoQ7(risposte) : id)).filter((id) => condizioneVera(domandaPerId(id).presenteSe, risposte));
}

/** Opzioni visibili della domanda (q5: tre opzioni nascoste a chi ha indicato Uomo). */
export function opzioniVisibili(domanda: Domanda, risposte: Risposte): OpzioneDomanda[] {
  return domanda.opzioni.filter((o) => condizioneVera(o.visibileSe, risposte));
}

export function passoSuccessivo(passo: Passo, risposte: Risposte): Passo {
  if (passo === 'intro') return 'q1';
  if (passo === 'fine') return 'fine';
  const sequenza = sequenzaDomande(risposte);
  const indice = sequenza.indexOf(passo);
  return indice === sequenza.length - 1 ? 'fine' : (sequenza[indice + 1] ?? 'fine');
}

export function passoPrecedente(passo: Passo, risposte: Risposte): Passo {
  if (passo === 'intro') return 'intro';
  if (passo === 'fine') return 'q10';
  const sequenza = sequenzaDomande(risposte);
  const indice = sequenza.indexOf(passo);
  return indice <= 0 ? 'intro' : (sequenza[indice - 1] ?? 'intro');
}

/**
 * Una domanda ha risposta se il campo esiste e rispetta il minimo; per q7a/q7b anche il ramo salvato deve essere
 * quello corrente (se cambia q7, la vecchia risposta non vale più).
 */
export function domandaRisposta(domanda: Domanda, risposte: Risposte): boolean {
  const valore = risposte[domanda.campo];
  if (valore == null) return false;
  if (domanda.campo === 'experience_details_step') {
    const dettagli = risposte.experience_details_step;
    return dettagli != null && dettagli.type === domanda.ramoEsperienza && dettagli.experiences.length >= (domanda.regole?.minimo ?? 0);
  }
  if (Array.isArray(valore)) return valore.length >= (domanda.regole?.minimo ?? 0);
  return true;
}

/** Primo passo senza risposta (ripresa); `fine` se il questionario è completo. */
export function primoPassoIncompleto(risposte: Risposte): Passo {
  for (const id of sequenzaDomande(risposte)) {
    if (!domandaRisposta(domandaPerId(id), risposte)) return id;
  }
  return 'fine';
}

/** Barra di avanzamento: posizione nella sequenza corrente su 12 (14 con GLP-1 o DCA, 16 con entrambi); null fuori dalle domande. */
export function avanzamento(passo: Passo, risposte: Risposte): { valore: number; totale: number } | null {
  if (passo === 'intro' || passo === 'fine') return null;
  const sequenza = sequenzaDomande(risposte);
  const indice = sequenza.indexOf(passo);
  return indice < 0 ? null : { valore: indice + 1, totale: sequenza.length };
}

/**
 * Risposte che restano quando ne cambia una a monte: senza `glp1-current` decadono glp1_duration e glp1_help, senza
 * dca_status `yes` decadono dca_duration e dca_psychotherapy (il server le azzera nello stesso update).
 */
export function potaRisposteDipendenti(risposte: Risposte): Risposte {
  let esito = risposte;
  if (esito.medical_path !== 'glp1-current') {
    const { glp1_duration: _durata, glp1_help: _aiuto, ...resto } = esito;
    esito = resto;
  }
  if (esito.dca_status !== 'yes') {
    const { dca_duration: _durata, dca_psychotherapy: _psicoterapia, ...resto } = esito;
    esito = resto;
  }
  return esito;
}

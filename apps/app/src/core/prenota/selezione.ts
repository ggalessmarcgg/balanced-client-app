// Regole delle risposte (funzioni pure), estratte dal funnel dove vivono nell'interfaccia:
// ~/Desktop/onboarding-v2/src/ui/components/QuestionTemplate.tsx (tocco, validità, massimo) e
// src/ui/pages/Questionnaire.tsx (selectionFor, valueFor).
// - Tutte le domande sono obbligatorie: singola = esattamente 1, multipla = almeno `minimo` (predefinito 1).
// - Multipla con `massimo`: raggiunto il massimo le altre non si aggiungono e si spengono (opacità ridotta, non toccabili).
// - Risposta esclusiva: sceglierla azzera le altre, sceglierne un'altra la toglie.
import type { Domanda } from './domande.ts';
import { opzioniVisibili } from './sequenza.ts';
import type { DettagliEsperienza, Risposte, ValoreRisposta } from './tipi.ts';

/**
 * Opacità delle risposte non selezionabili al massimo raggiunto: il valore del funnel (SelectableCard disattivata e token
 * `opacity.disabled` di onboarding-v2: 0,5).
 */
export const OPACITA_RISPOSTA_DISATTIVATA = 0.5;

/** Nuova selezione dopo il tocco su una risposta. */
export function alternaRisposta(domanda: Domanda, selezione: string[], chiave: string): string[] {
  if (domanda.tipo === 'singola') return [chiave];
  if (selezione.includes(chiave)) return selezione.filter((k) => k !== chiave);
  const { massimo, esclusiva } = domanda.regole ?? {};
  if (esclusiva && chiave === esclusiva) return [chiave];
  const base = esclusiva ? selezione.filter((k) => k !== esclusiva) : selezione;
  if (massimo != null && base.length >= massimo) return selezione;
  return [...base, chiave];
}

/** "Avanti" attivo: singola con una risposta, multipla con almeno il minimo. */
export function selezioneValida(domanda: Domanda, selezione: string[]): boolean {
  return domanda.tipo === 'singola' ? selezione.length === 1 : selezione.length >= (domanda.regole?.minimo ?? 1);
}

/** Vero per le risposte non scelte quando la multipla ha raggiunto il massimo (un tocco non le aggiunge). */
export function rispostaOltreIlMassimo(domanda: Domanda, selezione: string[], chiave: string): boolean {
  const massimo = domanda.regole?.massimo;
  if (domanda.tipo !== 'multipla' || massimo == null) return false;
  return selezione.length >= massimo && !selezione.includes(chiave);
}

/**
 * Selezione salvata da ripresentare: per q7a/q7b vale solo se il ramo coincide; le chiavi non più visibili (q5 dopo un
 * cambio di genere) si scartano, così non rientrano nel salvataggio successivo.
 */
export function selezioneSalvata(domanda: Domanda, risposte: Risposte): string[] {
  const valore = risposte[domanda.campo];
  if (valore == null) return [];
  if (domanda.campo === 'experience_details_step') {
    const dettagli = valore as DettagliEsperienza;
    return dettagli.type === domanda.ramoEsperienza ? [...dettagli.experiences] : [];
  }
  const visibili = new Set(opzioniVisibili(domanda, risposte).map((o) => o.chiave));
  const chiavi = Array.isArray(valore) ? [...(valore as string[])] : [valore as string];
  return chiavi.filter((k) => visibili.has(k));
}

/** Forma del valore per il server: stringa (singola), elenco (multipla), `{ type, experiences }` (q7a/q7b). */
export function valorePerServer(domanda: Domanda, selezione: string[]): ValoreRisposta {
  if (domanda.campo === 'experience_details_step') {
    return { type: domanda.ramoEsperienza, experiences: selezione } as DettagliEsperienza;
  }
  return (domanda.tipo === 'singola' ? selezione[0] : selezione) as ValoreRisposta;
}

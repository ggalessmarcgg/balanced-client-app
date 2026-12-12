// Ripresa del questionario (funzioni pure). Come nel funnel (~/Desktop/onboarding-v2/src/lib/answers.ts e
// Questionnaire.tsx, "ripresa a tre livelli") sul telefono restano solo il token del lead e la copia delle risposte,
// con due segni di avanzamento accesi soltanto dopo un'azione riuscita sul server; nessuna lettura del lead esiste.
// Decisioni per l'app (12/12/2026): la copia sta nel portachiavi sotto un'unica chiave (`balanced.prenota`: sono
// risposte sulla salute), porta la data di salvataggio e si scarta dopo 30 giorni, la stessa soglia con cui il server
// fa scadere il lead (nel browser il funnel non ha scadenza: su iOS il portachiavi sopravvive alla disinstallazione).
// Una copia assente, malformata, di un'altra versione o scaduta si scarta in blocco. Mai in rotte, Sentry o PostHog.
import { DOMANDE } from './domande.ts';
import { primoPassoIncompleto } from './sequenza.ts';
import type { IdDomanda } from './domande.ts';
import type { Risposte } from './tipi.ts';
import { EXPERIENCE_TYPE } from './vocabolari.ts';

export const CHIAVE_PRENOTA = 'balanced.prenota';
export const VERSIONE_COPIA = 1;
export const GIORNI_VALIDITA_COPIA = 30;
const MS_AL_GIORNO = 86_400_000;

export type CopiaPrenota = {
  token: string;
  risposte: Risposte;
  /** Vero dopo un assign_nutritionist riuscito. */
  assegnata: boolean;
  /** Vero dopo un set_desired_slot riuscito. */
  orarioScelto: boolean;
  /** Istante dell'ultimo salvataggio (ms). */
  salvatoIl: number;
};

const chiaviPerCampo = new Map<string, Set<string>>();
for (const domanda of DOMANDE) {
  const insieme = chiaviPerCampo.get(domanda.campo) ?? new Set<string>();
  for (const opzione of domanda.opzioni) insieme.add(opzione.chiave);
  chiaviPerCampo.set(domanda.campo, insieme);
}
const tipiEsperienza = new Set<string>(EXPERIENCE_TYPE);

function sottoinsieme(valore: unknown, ammesse: Set<string>): valore is string[] {
  return Array.isArray(valore) && valore.every((k) => typeof k === 'string' && ammesse.has(k));
}

/** Ogni campo presente deve avere forma e chiavi valide; un campo sconosciuto rende la copia incoerente. */
export function risposteValide(valore: unknown): valore is Risposte {
  if (typeof valore !== 'object' || valore === null || Array.isArray(valore)) return false;
  for (const [campo, valoreCampo] of Object.entries(valore)) {
    const ammesse = chiaviPerCampo.get(campo);
    if (!ammesse) return false;
    const domanda = DOMANDE.find((d) => d.campo === campo);
    if (campo === 'experience_details_step') {
      const dettagli = valoreCampo as { type?: unknown; experiences?: unknown } | null;
      if (typeof dettagli !== 'object' || dettagli === null || !tipiEsperienza.has(dettagli.type as string) || !sottoinsieme(dettagli.experiences, ammesse)) return false;
    } else if (domanda?.tipo === 'multipla') {
      if (!sottoinsieme(valoreCampo, ammesse)) return false;
    } else if (typeof valoreCampo !== 'string' || !ammesse.has(valoreCampo)) {
      return false;
    }
  }
  return true;
}

export function copiaScaduta(salvatoIl: number, adesso: number): boolean {
  return adesso - salvatoIl > GIORNI_VALIDITA_COPIA * MS_AL_GIORNO;
}

export function serializzaCopia(copia: CopiaPrenota): string {
  return JSON.stringify({ versione: VERSIONE_COPIA, ...copia });
}

/** Legge la copia salvata; null se assente, malformata, incoerente, di un'altra versione o più vecchia di 30 giorni. */
export function leggiCopia(testo: string | null, adesso: number): CopiaPrenota | null {
  if (!testo) return null;
  try {
    const dato = JSON.parse(testo) as { versione?: unknown; token?: unknown; risposte?: unknown; assegnata?: unknown; orarioScelto?: unknown; salvatoIl?: unknown } | null;
    if (typeof dato !== 'object' || dato === null || dato.versione !== VERSIONE_COPIA) return null;
    if (typeof dato.token !== 'string' || dato.token === '' || !risposteValide(dato.risposte)) return null;
    if (typeof dato.assegnata !== 'boolean' || typeof dato.orarioScelto !== 'boolean') return null;
    if (typeof dato.salvatoIl !== 'number' || !Number.isFinite(dato.salvatoIl) || copiaScaduta(dato.salvatoIl, adesso)) return null;
    return { token: dato.token, risposte: dato.risposte, assegnata: dato.assegnata, orarioScelto: dato.orarioScelto, salvatoIl: dato.salvatoIl };
  } catch {
    return null;
  }
}

/**
 * Da dove si riprende (la prima corrispondenza vince):
 * - `domanda`: la prima senza risposta (l'intermezzo alla ripresa non compare);
 * - `account`: questionario completo e orario già registrato → pagina dell'account, nessuna chiamata;
 * - `assegnazione`: già assegnata → attesa e assign_nutritionist (idempotente) → pagina della nutrizionista. Senza il
 *   segno `assegnata` qui non si assegna mai: sarebbe un'assegnazione in un momento passivo;
 * - `anteprima`: attesa e anteprima (dalla copia del server).
 */
export type PuntoDiRipresa = { tipo: 'domanda'; passo: IdDomanda } | { tipo: 'account' } | { tipo: 'assegnazione' } | { tipo: 'anteprima' };

export function puntoDiRipresa(copia: Pick<CopiaPrenota, 'risposte' | 'assegnata' | 'orarioScelto'>): PuntoDiRipresa {
  const passo = primoPassoIncompleto(copia.risposte);
  if (passo !== 'fine' && passo !== 'intro') return { tipo: 'domanda', passo };
  if (copia.orarioScelto) return { tipo: 'account' };
  if (copia.assegnata) return { tipo: 'assegnazione' };
  return { tipo: 'anteprima' };
}

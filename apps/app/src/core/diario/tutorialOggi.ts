// Tutorial di Oggi (nuova customer journey, lotto 2): il fumetto del diario prima del percorso (Figma Tutorial · 8
// 1073:9810, solo per chi ha la consulenza in programma) e la legenda dei colori delle giornate (Tutorial · 7 1071:9778,
// per tutti). Regole pure: cosa spetta, quale mostrare (uno solo per apertura di Oggi), cosa è già stato visto.
import type { GiornoSettimana } from './settimana.ts';

export type TutorialOggi = 'diario' | 'legenda';
/** Vero = già chiuso con "Ho capito": non ricompare. Salvato per cliente, resta dopo "Esci". */
export type TutorialOggiVisti = Record<TutorialOggi, boolean>;

export const NESSUN_TUTORIAL_DI_OGGI_VISTO: TutorialOggiVisti = { diario: false, legenda: false };

/** Chiave nel portachiavi (per cliente). */
export function chiaveTutorialOggi(clientId: string): string {
  return `balanced.oggi.tutorial.${clientId}`;
}

/** Valore salvato → visti; assente o illeggibile = nessuno visto. */
export function tutorialOggiVistiDa(testo: string | null | undefined): TutorialOggiVisti {
  if (!testo) return NESSUN_TUTORIAL_DI_OGGI_VISTO;
  try {
    const v = JSON.parse(testo) as Partial<Record<TutorialOggi, unknown>> | null;
    return { diario: v?.diario === true, legenda: v?.legenda === true };
  } catch {
    return NESSUN_TUTORIAL_DI_OGGI_VISTO;
  }
}

/**
 * La legenda spetta la prima volta che la settimana mostra almeno un giorno, diverso da oggi, valutato dalla
 * nutrizionista (approvato o da rivedere): sono i giorni che nella Card settimana hanno il cerchio colorato.
 */
export function settimanaConGiornateValutate(giorni: GiornoSettimana[]): boolean {
  return giorni.some((g) => (g.stato === 'condiviso' || g.stato === 'condivisoDaLeggere' || g.stato === 'condivisoLetto') && (g.valutazione === 'approvata' || g.valutazione === 'daRivedere'));
}

/**
 * Il tutorial che spetta adesso, uno solo: prima quello del diario (solo prima del percorso), altrimenti la legenda. Se
 * spetterebbero entrambi la legenda aspetta l'apertura successiva di Oggi (chi chiama mostra un solo tutorial per apertura).
 */
export function tutorialOggiCheSpetta(visti: TutorialOggiVisti, condizioni: { primaDelPercorso: boolean; giornateValutate: boolean }): TutorialOggi | null {
  if (condizioni.primaDelPercorso && !visti.diario) return 'diario';
  if (condizioni.giornateValutate && !visti.legenda) return 'legenda';
  return null;
}

/** Testo del Tutorial · 8 (Figma 1073:9962). */
export const TESTO_TUTORIAL_DIARIO = "Puoi già iniziare il tuo diario. Scrivi o racconta a voce com'è andata la giornata e condividila. La nutrizionista leggerà e commenterà i diari dopo l'inizio del percorso.";

/** Legenda dei colori (Figma "Suggerimento legenda" 1071:9754): titolo e quattro righe, ognuna con il suo pallino. */
export type VoceLegenda = 'approvata' | 'daRivedere' | 'commentoDaLeggere' | 'commentoLetto';
export const LEGENDA_GIORNATE: { titolo: string; voci: { voce: VoceLegenda; testo: string }[] } = {
  titolo: 'I colori delle tue giornate',
  voci: [
    { voce: 'approvata', testo: 'approvata dalla tua nutrizionista' },
    { voce: 'daRivedere', testo: 'da rivedere: leggi il suo commento' },
    { voce: 'commentoDaLeggere', testo: 'nuovo commento da leggere' },
    { voce: 'commentoLetto', testo: 'commento già letto' },
  ],
};

// Quali passi della prenotazione in app si misurano (evento `prenota_passo`, piano di traccia del 12/12/2026) e quando.
// Regola di privacy: i rami GLP-1 e DCA (q6_1–q6_5) compaiono solo a chi ha dato una certa risposta sulla salute, quindi
// non hanno un passo; il passo `q6` si segna una volta sola per percorso, uguale per tutti, così né il nome del passo né il
// numero di eventi rivelano una risposta. Per lo stesso motivo q7a e q7b (che dipendono dalla q7) non hanno un passo.
import type { PassoPrenota } from '../analisi/eventi.ts';
import type { FasePrenota } from './flusso.ts';
import type { IdDomanda } from './domande.ts';

/** Domande con un passo proprio; le altre (q6_1–q6_5, q7a, q7b) non si misurano. */
const PASSO_PER_DOMANDA: Partial<Record<IdDomanda, PassoPrenota>> = { q1: 'q1', q2: 'q2', q3: 'q3', q4: 'q4', q5: 'q5', q6: 'q6', q7: 'q7', q8: 'q8', q9: 'q9', q10: 'q10' };

/** Il passo che corrisponde a una schermata, o null se la schermata non si misura. */
export function passoDellaFase(fase: FasePrenota): PassoPrenota | null {
  switch (fase.tipo) {
    case 'introduzione':
      return 'intro';
    case 'domanda':
      return PASSO_PER_DOMANDA[fase.passo] ?? null;
    case 'intermezzo':
      return 'intermezzo';
    case 'attesaAnteprima':
      return 'attesa_anteprima';
    case 'anteprima':
      return 'anteprima';
    case 'attesaAssegnazione':
      return 'ricerca_nutrizionista';
    case 'nutrizionista':
      return 'nutrizionista';
    case 'dataOra':
      return 'data_ora';
    case 'account':
      return 'account';
    case 'controllaEmail':
      return 'controlla_email';
    case 'nessunaDisponibilita':
      return 'nessuna_disponibilita';
    case 'scaduto':
      return 'percorso_scaduto';
    case 'entrato':
      return null;
  }
}

/**
 * Traccia dei passi di un percorso (una per schermata della prenotazione aperta): riceve ogni fase e restituisce il passo
 * da misurare, oppure null. Un passo non si ripete due volte di fila (la fase cambia anche senza cambiare schermata:
 * selezione, caricamento); tornando indietro e poi avanti si segna di nuovo, come nel funnel. `q6` fa eccezione: una
 * volta sola per percorso, perché dal gruppo q6 si torna alla q6 da domande che non tutti vedono.
 */
export function creaTracciaPassi(): (fase: FasePrenota) => PassoPrenota | null {
  let ultimo: PassoPrenota | null = null;
  let q6Segnato = false;
  return (fase) => {
    const passo = passoDellaFase(fase);
    if (!passo || passo === ultimo) return null;
    if (passo === 'q6') {
      // Dentro il gruppo q6 l'ultimo passo resta `q6` (i rami non hanno un passo): il ritorno alla q6 non si segna.
      if (q6Segnato) {
        ultimo = passo;
        return null;
      }
      q6Segnato = true;
    }
    ultimo = passo;
    return passo;
  };
}

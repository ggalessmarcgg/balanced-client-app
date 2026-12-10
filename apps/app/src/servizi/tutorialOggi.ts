// Tutorial di Oggi (nuova journey, lotto 2): "già visto" nel portachiavi per cliente, come i tutorial del Piano e di
// Racconta (resta dopo "Esci": un altro account li rivede). Regole in src/core/diario/tutorialOggi.ts.
import { useCallback, useEffect, useState } from 'react';

import { chiaveTutorialOggi, tutorialOggiCheSpetta, tutorialOggiVistiDa, type TutorialOggi, type TutorialOggiVisti } from '@/core/diario/tutorialOggi';
import { leggi, rimuovi, scrivi } from '@/servizi/archivio';

export async function tutorialOggiVisti(clientId: string): Promise<TutorialOggiVisti> {
  try {
    return tutorialOggiVistiDa(await leggi(chiaveTutorialOggi(clientId)));
  } catch {
    return tutorialOggiVistiDa(null);
  }
}

function segnaTutorialOggiVisti(clientId: string, visti: TutorialOggiVisti): void {
  scrivi(chiaveTutorialOggi(clientId), JSON.stringify(visti)).catch(() => {});
}

/** Solo per la pagina di sviluppo: i tutorial di Oggi tornano "mai visti" per questo cliente. */
export async function azzeraTutorialOggi(clientId: string): Promise<void> {
  await rimuovi(chiaveTutorialOggi(clientId)).catch(() => {});
}

/**
 * Il tutorial di Oggi da mostrare (null = nessuno) e la sua chiusura. Uno solo per apertura della schermata: il primo
 * che spetta resta scelto finché non si chiude con "Ho capito", e dopo la chiusura non ne compare un altro fino alla
 * prossima apertura di Oggi (la legenda aspetta, se prima è comparso il tutorial del diario).
 */
export function useTutorialOggi(clientId: string, condizioni: { primaDelPercorso: boolean; giornateValutate: boolean }): { tutorial: TutorialOggi | null; hoCapito: () => void } {
  // Esito della lettura per cliente: un altro cliente riparte da "non ancora letto" senza setState nell'effetto.
  const [letto, setLetto] = useState<{ clientId: string; visti: TutorialOggiVisti } | null>(null);
  const [apertura, setApertura] = useState<{ clientId: string; scelto: TutorialOggi | null; chiuso: boolean }>({ clientId, scelto: null, chiuso: false });
  useEffect(() => {
    let attivo = true;
    tutorialOggiVisti(clientId).then((visti) => {
      if (attivo) setLetto({ clientId, visti });
    });
    return () => {
      attivo = false;
    };
  }, [clientId]);

  const visti = letto?.clientId === clientId ? letto.visti : null;
  const corrente = apertura.clientId === clientId ? apertura : { clientId, scelto: null, chiuso: false };
  const spetta = visti && !corrente.chiuso ? tutorialOggiCheSpetta(visti, condizioni) : null;
  // Il primo tutorial che spetta in questa apertura resta scelto (stato derivato in render, come in SchermataOggi).
  if (!corrente.scelto && spetta) setApertura({ clientId, scelto: spetta, chiuso: false });

  const scelto = corrente.chiuso ? null : corrente.scelto;
  const hoCapito = useCallback(() => {
    if (!scelto || !visti) return;
    const dopo = { ...visti, [scelto]: true };
    setLetto({ clientId, visti: dopo });
    setApertura({ clientId, scelto, chiuso: true });
    segnaTutorialOggiVisti(clientId, dopo);
  }, [clientId, scelto, visti]);
  return { tutorial: scelto, hoCapito };
}

import type { ReactNode } from 'react';

import type { Profilo } from '@/core/stato/stato';
import type { Prenotazione } from '@/servizi/usePrenotazione';
import { PannelloSceltaOrario } from '@/ui/prenotazione/PannelloSceltaOrario';
import { NotificaInBasso } from '@/ui/schermate/NotificaInBasso';
import { SchermataPrenotazione } from '@/ui/schermate/SchermataPrenotazione';
import { SchermataConsulenzaAnnullata } from '@/ui/schermate/SchermateStato';

export type FlussoRiprenotazioneProps = {
  profilo: Profilo;
  /** Stato e azioni di `usePrenotazione` con i servizi della riprenotazione (veri nella rotta, finti in sviluppo). */
  prenotazione: Prenotazione;
  onEsci: () => void;
  onAccount?: () => void;
  onNutrizionista?: () => void;
  onMenu?: () => void;
  onEmailSupporto?: () => void;
  onTelefonoSupporto?: () => void;
  /** Notifica breve dei contatti copiati. */
  sovrapposti?: ReactNode;
};

/**
 * Riprenotazione gratuita dopo un annullamento con preavviso (situazione M, nuova journey Fase 4a). Journey · 8
 * (1043:9668) con "Scegli un nuovo orario" → pannello "Scegli un orario" (Journey · 9, 1043:9736) → riepilogo di Stati · 1
 * (550:3636) con l'orario scelto, "Conferma la consulenza" e "Modifica". Finché non c'è un orario scelto resta Journey · 8.
 */
export function FlussoRiprenotazione({ profilo, prenotazione: p, onEsci, onAccount, onNutrizionista, onMenu, onEmailSupporto, onTelefonoSupporto, sovrapposti }: FlussoRiprenotazioneProps) {
  const sopra = (
    <>
      <PannelloSceltaOrario
        aperto={p.pannello.aperto}
        motivo={p.pannello.motivo}
        orari={p.orari}
        scheda={p.scheda}
        scelta={p.scelta}
        onScheda={p.onScheda}
        onOrario={p.onOrario}
        onConferma={p.onConfermaOrario}
        onAnnulla={p.onChiudiPannello}
        onRiprova={p.onRiprovaOrari}
        onEmailSupporto={onEmailSupporto}
        onTelefonoSupporto={onTelefonoSupporto}
      />
      {sovrapposti}
      {p.avviso ? <NotificaInBasso key={p.avviso.chiave} tipo="errore" testo={p.avviso.testo} onScomparsa={p.nascondiAvviso} onRiprova={p.onConferma} /> : null}
    </>
  );
  if (p.slot) {
    return <SchermataPrenotazione variante="daConfermare" profilo={profilo} slot={p.slot} confermando={p.confermando} onConferma={p.onConferma} onModifica={p.onModifica} onMenu={onMenu} onAccount={onAccount} sovrapposti={sopra} />;
  }
  return (
    <SchermataConsulenzaAnnullata
      profilo={profilo}
      onScegliOrario={p.onScegliOrario}
      onEsci={onEsci}
      onAccount={onAccount}
      onNutrizionista={onNutrizionista}
      onEmailSupporto={onEmailSupporto}
      onTelefonoSupporto={onTelefonoSupporto}
      sovrapposti={sopra}
    />
  );
}

import { useState, type ReactNode } from 'react';

import { TESTI_RIPRENOTA, type CodiceRiprenota } from '@/core/prenotazione/pagamento';
import { inizialiNome } from '@/core/account/account';
import type { Profilo } from '@/core/stato/stato';
import type { RiprenotaLink } from '@/servizi/useRiprenotazioneLink';
import { PannelloSceltaOrario } from '@/ui/prenotazione/PannelloSceltaOrario';
import { NotificaInBasso } from '@/ui/schermate/NotificaInBasso';
import { SchermataInAttesaConferma } from '@/ui/schermate/SchermataInAttesaConferma';
import { SchermataConsulenzaNonSvolta, SchermataPercorsoConcluso } from '@/ui/schermate/SchermateStato';

export type FlussoRiprenotazioneLinkProps = {
  /** I: consulenza non svolta o annullata tardi (Journey · 6). K: percorso concluso o ex abbonato (Journey · 5). */
  codice: CodiceRiprenota;
  profilo: Profilo;
  /** Stato e azioni di `useRiprenotazioneLink` (servizi veri nelle rotte, finti in sviluppo). */
  riprenota: RiprenotaLink;
  onEsci: () => void;
  onAccount?: () => void;
  onNutrizionista?: () => void;
  onEmailSupporto?: () => void;
  onTelefonoSupporto?: () => void;
  onWhatsApp?: () => void;
  /** Dialogo dell'uscita e Notifica breve dei contatti copiati. */
  sovrapposti?: ReactNode;
};

/**
 * Riprenotazione dagli stati I e K (nuova journey, Fase 4b). Journey · 5 (1043:9464) o · 6 (1043:9532) con "Riprenota
 * la consulenza" → pannello "Scegli un orario" con "Continua" (Journey · 10, 1043:9855) → richiesta del link →
 * Journey · 11 (1062:10102) con la card "In attesa di conferma". Finché c'è una card valida si mostra Journey · 11.
 * La richiesta non riuscita mostra la Notifica breve con "Riprova" sopra la zona dei pulsanti.
 */
export function FlussoRiprenotazioneLink({ codice, profilo, riprenota: r, onEsci, onAccount, onNutrizionista, onEmailSupporto, onTelefonoSupporto, onWhatsApp, sovrapposti }: FlussoRiprenotazioneLinkProps) {
  const [altezzaAzioni, setAltezzaAzioni] = useState(0);
  const [altezzaPiede, setAltezzaPiede] = useState(0);
  // La notifica sta sopra i pulsanti che si vedono: quelli del pannello se è aperto, altrimenti quelli della schermata.
  const zona = r.pannello.aperto ? altezzaAzioni : r.card ? altezzaPiede : 0;
  const sopra = (
    <>
      <PannelloSceltaOrario
        aperto={r.pannello.aperto}
        motivo={r.pannello.motivo}
        orari={r.orari}
        scheda={r.scheda}
        scelta={r.scelta}
        onScheda={r.onScheda}
        onOrario={r.onOrario}
        onConferma={r.onContinua}
        onAnnulla={r.onChiudiPannello}
        onRiprova={r.onRiprovaOrari}
        onEmailSupporto={onEmailSupporto}
        onTelefonoSupporto={onTelefonoSupporto}
        etichettaConferma={TESTI_RIPRENOTA.continua}
        confermando={r.invio === 'pannello'}
        onAltezzaAzioni={setAltezzaAzioni}
      />
      {sovrapposti}
      {r.avviso ? <NotificaInBasso key={r.avviso.chiave} sopraIlPiede={zona > 0 ? zona : undefined} tipo="errore" testo={r.avviso.testo} onRiprova={r.onRiprova} onScomparsa={r.nascondiAvviso} /> : null}
    </>
  );
  if (r.card) {
    return (
      <SchermataInAttesaConferma
        card={r.card}
        email={profilo.account.email}
        account={{ nomeCompleto: profilo.nomeCompleto, iniziali: inizialiNome(profilo.nomeCompleto) }}
        onAccount={onAccount}
        reinvio={r.invio === 'reinvio'}
        esitoReinvio={r.esitoReinvio}
        messaggio={r.messaggio}
        onReinvia={r.onReinvia}
        onAltroOrario={r.onAltroOrario}
        onEsci={onEsci}
        onWhatsApp={onWhatsApp}
        onAltezzaPiede={setAltezzaPiede}
        sovrapposti={sopra}
      />
    );
  }
  const Schermata = codice === 'K' ? SchermataPercorsoConcluso : SchermataConsulenzaNonSvolta;
  return (
    <Schermata
      profilo={profilo}
      onRiprenota={r.onRiprenota}
      messaggio={r.messaggio}
      onEsci={onEsci}
      onAccount={onAccount}
      onNutrizionista={onNutrizionista}
      onEmailSupporto={onEmailSupporto}
      onTelefonoSupporto={onTelefonoSupporto}
      sovrapposti={sopra}
    />
  );
}

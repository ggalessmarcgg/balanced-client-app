import { StyleSheet, View } from 'react-native';

import { SUPPORTO } from '@/core/accesso/costanti';
import { TESTI_CONFERMA, TESTI_NESSUN_ORARIO, TESTI_PANNELLO, type MotivoPannello } from '@/core/prenotazione/conferma';
import type { OrarioDisponibile, StatoOrari } from '@/core/prenotazione/orari';
import { Messaggio } from '@/ui/Messaggio';
import { PannelloDalBasso } from '@/ui/PannelloDalBasso';
import { NotaAnticipo, SelettoreOrari } from '@/ui/prenotazione/SelettoreOrari';
import { Pulsante } from '@/ui/Pulsante';
import { RigaElenco } from '@/ui/RigaElenco';
import { Testo } from '@/ui/Testo';
import { spazio } from '@/ui/theme';

export type PannelloSceltaOrarioProps = {
  aperto: boolean;
  /** Variante del componente Figma 555:422: avviso in alto per orario passato e non disponibile, nessuno per la modifica. */
  motivo: MotivoPannello;
  orari: StatoOrari;
  scheda: number;
  scelta: OrarioDisponibile | null;
  onScheda: (scheda: number) => void;
  onOrario: (orario: OrarioDisponibile) => void;
  onConferma: () => void;
  onAnnulla: () => void;
  onRiprova: () => void;
  /** Variante "Nessun orario" (738:7440): contatti del supporto da copiare. */
  onEmailSupporto?: () => void;
  onTelefonoSupporto?: () => void;
  /** Etichetta del pulsante principale: "Conferma orario" (predefinita) o "Continua" (Journey · 10, 1043:9887). */
  etichettaConferma?: string;
  /** Journey · 10: "Continua" fa partire la richiesta e resta in caricamento finché non arriva la risposta. */
  confermando?: boolean;
  /** Altezza della zona dei pulsanti, per tenere una Notifica breve sopra di essa. */
  onAltezzaAzioni?: (altezza: number) => void;
};

// Misure dal componente Figma 555:422: pannello pt 12 / px 20 / pb 34, gap 20; selettore e nota in
// src/ui/prenotazione/SelettoreOrari.tsx (condivisi con la pagina "Data e ora" della prenotazione in app); azioni "Conferma orario" + "Annulla" (gap 4) nel piede fisso del
// pannello (decisione del 22/10/2026): il foglio si apre alto quanto il contenuto, con molti orari scorre solo la parte
// sopra le azioni, che restano sempre visibili come nel diario; `distanzaPiede` 0 tiene i 20 di Figma dalla nota.
// "Conferma orario" non chiama nulla: passa l'orario scelto alla card (due passaggi in ogni variante, 22/10/2026).
// Solo nella riprenotazione dagli stati I e K (Journey · 10) il pulsante è "Continua" e fa partire la richiesta.
export function PannelloSceltaOrario({ aperto, motivo, orari, scheda, scelta, onScheda, onOrario, onConferma, onAnnulla, onRiprova, onEmailSupporto, onTelefonoSupporto, etichettaConferma = TESTI_CONFERMA.confermaOrario, confermando = false, onAltezzaAzioni }: PannelloSceltaOrarioProps) {
  const nessunOrario = orari.tipo === 'pronto' && orari.orari.length === 0;
  const testi = TESTI_PANNELLO[motivo];

  if (nessunOrario) {
    return (
      <PannelloDalBasso
        aperto={aperto}
        onChiudi={onAnnulla}
        etichetta={TESTI_NESSUN_ORARIO.titolo}
        distanzaPiede={0}
        piede={
          <View style={stili.azioni}>
            <Pulsante etichetta={TESTI_CONFERMA.chiudi} livello="terziario" onPress={onAnnulla} style={stili.centrato} />
          </View>
        }
      >
        <Testo stile="h2" accessibilityRole="header">
          {TESTI_NESSUN_ORARIO.titolo}
        </Testo>
        <Messaggio tipo="info" testo={TESTI_NESSUN_ORARIO.avviso} />
        <View style={stili.supporto}>
          <RigaElenco tipo="copia" etichetta={SUPPORTO.email} onPress={onEmailSupporto} />
          <RigaElenco tipo="copia" etichetta={SUPPORTO.telefono} onPress={onTelefonoSupporto} />
        </View>
      </PannelloDalBasso>
    );
  }

  const confermabile = orari.tipo === 'pronto' && scelta !== null;
  return (
    <PannelloDalBasso
      aperto={aperto}
      onChiudi={onAnnulla}
      etichetta={testi.titolo}
      distanzaPiede={0}
      piede={
        <View style={stili.azioni} onLayout={onAltezzaAzioni ? (e) => onAltezzaAzioni(e.nativeEvent.layout.height) : undefined}>
          <Pulsante etichetta={etichettaConferma} stato={confermando ? 'caricamento' : confermabile ? 'normale' : 'disabilitato'} onPress={onConferma} />
          <Pulsante etichetta={TESTI_CONFERMA.annulla} livello="terziario" onPress={confermando ? undefined : onAnnulla} style={stili.centrato} />
        </View>
      }
    >
      <Testo stile="h2" accessibilityRole="header">
        {testi.titolo}
      </Testo>
      {testi.avviso ? <Messaggio tipo="info" testo={testi.avviso} /> : null}
      <SelettoreOrari orari={orari} scheda={scheda} scelta={scelta} onScheda={onScheda} onOrario={onOrario} onRiprova={onRiprova} />
      <NotaAnticipo />
    </PannelloDalBasso>
  );
}

const stili = StyleSheet.create({
  azioni: { alignSelf: 'stretch', alignItems: 'center', gap: spazio[4] },
  centrato: { alignSelf: 'center' },
  supporto: { alignSelf: 'stretch' },
});

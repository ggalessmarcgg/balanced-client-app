import { PixelRatio, StyleSheet, View } from 'react-native';

import { LEGENDA_GIORNATE, type VoceLegenda } from '@/core/diario/tutorialOggi';
import { LIMITE_INGRANDIMENTO_TESTO, Testo } from '@/ui/Testo';
import { colori, raggio, spazio } from '@/ui/theme';

// Contenuto del "Suggerimento legenda" (Figma 1071:9754): titolo in Etichetta e quattro righe (gap 10) con l'indicatore
// in un riquadro da 20 e il testo Body details, tutto su testo/su-azione. Diametri degli indicatori dal disegno: 16 per
// le giornate (approvata, da rivedere), 10 per il commento da leggere, 8 per il commento letto; i colori sono quelli dei
// cerchi e dei pallini della Card settimana.
const RIQUADRO = 20;
const INDICATORE: Record<VoceLegenda, { diametro: number; colore: string }> = {
  approvata: { diametro: 16, colore: colori.azione.primaria },
  daRivedere: { diametro: 16, colore: colori.stato.daRivedere },
  commentoDaLeggere: { diametro: 10, colore: colori.stato.notifica },
  commentoLetto: { diametro: 8, colore: colori.azione.primaria },
};

/** Altezza del fumetto della legenda nel disegno (punta compresa), più la distanza dall'elemento e un margine dal bordo. */
const ALTEZZA_SUGGERIMENTO_LEGENDA = 229;
const MARGINE_SOTTO = spazio[12];

/** Spazio da lasciare sotto la Card settimana perché la legenda ci stia (cresce con il testo di sistema, fino al limite). */
export function spazioSottoPerLegenda(): number {
  return Math.ceil(ALTEZZA_SUGGERIMENTO_LEGENDA * Math.min(PixelRatio.getFontScale(), LIMITE_INGRANDIMENTO_TESTO)) + MARGINE_SOTTO;
}

export function LegendaGiornate() {
  return (
    <>
      <Testo stile="etichetta" colore={colori.testo.suAzione} accessibilityRole="header">
        {LEGENDA_GIORNATE.titolo}
      </Testo>
      <View style={stili.legenda}>
        {LEGENDA_GIORNATE.voci.map(({ voce, testo }) => (
          <View key={voce} style={stili.riga}>
            <View style={stili.riquadro}>
              <View style={{ width: INDICATORE[voce].diametro, height: INDICATORE[voce].diametro, borderRadius: raggio.pieno, backgroundColor: INDICATORE[voce].colore }} />
            </View>
            <Testo stile="bodyDetails" colore={colori.testo.suAzione} style={stili.testo}>
              {testo}
            </Testo>
          </View>
        ))}
      </View>
    </>
  );
}

const stili = StyleSheet.create({
  legenda: { alignSelf: 'stretch', gap: spazio[10] },
  riga: { flexDirection: 'row', alignItems: 'center', gap: spazio[8] },
  riquadro: { width: RIQUADRO, height: RIQUADRO, alignItems: 'center', justifyContent: 'center' },
  testo: { flex: 1 },
});

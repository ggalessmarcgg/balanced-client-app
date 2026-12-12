import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NotificaBreve, type NotificaBreveProps } from '@/ui/NotificaBreve';
import { margine, spazio } from '@/ui/theme';

/**
 * Notifica breve nella posizione delle schermate Figma (Trasversali 4 e 5, 563:5122): margini 20 e 16 sopra
 * l'area sicura inferiore, sopra il contenuto. Nelle pagine con la barra di navigazione va sopra la barra:
 * chi la usa passa `sopra` (altezza della barra + 8). Sta sopra anche al Pannello dal basso (zIndex 10): con un
 * pannello aperto (es. "Elimina account" con la rete assente) la notifica resta visibile.
 * **Dove c'è una zona fissa di pulsanti la notifica sta sopra quella zona** (regola del 12/12/2026, Stati · 1.1
 * 1119:10455): chi la usa passa `sopraIlPiede`, l'altezza misurata della zona, e la notifica sta 8 sopra, senza
 * coprire i pulsanti.
 */
export function NotificaInBasso({ sopra = 0, sopraIlPiede, ...props }: NotificaBreveProps & { sopra?: number; sopraIlPiede?: number }) {
  const insets = useSafeAreaInsets();
  const distanza = sopraIlPiede !== undefined ? sopraIlPiede + spazio[8] : spazio[16] + sopra;
  return (
    <View style={[stili.posizione, { bottom: insets.bottom + distanza }]} pointerEvents="box-none">
      <NotificaBreve {...props} />
    </View>
  );
}

const stili = StyleSheet.create({
  posizione: { position: 'absolute', left: margine.pagina, right: margine.pagina, zIndex: 20, elevation: 20 },
});

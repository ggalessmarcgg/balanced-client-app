import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { RECENSIONE } from '@/core/prenota/testi';
import { Separatore } from '@/ui/Separatore';
import { Testo } from '@/ui/Testo';
import { colori, coloriMarchi, raggio, spazio } from '@/ui/theme';

const STELLA = 16;
const STELLA_LOGO = 14;

/**
 * Recensione Trustpilot dell'intermezzo (Figma 1046:483), a testo fisso al posto dell'immagine del funnel: card bianca
 * con ombra leggera (0/4/8 all'8 %), padding 24/20, raggio card, gap 12; citazione in Body, cinque stelle Trustpilot
 * (16, gap 2) con l'autore in Caption secondario, separatore, valutazione in Caption secondario e logo (stella 14 +
 * "Trustpilot" in Caption SemiBold). Testi in src/core/prenota/testi.ts: da aggiornare quando cambiano su Trustpilot.
 */
export function Recensione() {
  return (
    <View style={stili.card} accessible accessibilityLabel={`${RECENSIONE.etichetta}. ${RECENSIONE.citazione}`}>
      <Testo stile="body">{RECENSIONE.citazione}</Testo>
      <View style={stili.stelleEAutore}>
        <View style={stili.stelle}>
          {Array.from({ length: RECENSIONE.stelle }, (_, i) => (
            <Svg key={i} width={STELLA} height={STELLA} viewBox="0 0 16 16">
              <Rect width={16} height={16} fill={coloriMarchi.trustpilot} />
              <Path d="M8 2.6L9.45 6.1L13.2 6.42L10.35 8.9L11.21 12.58L8 10.62L4.79 12.58L5.65 8.9L2.8 6.42L6.55 6.1L8 2.6Z" fill={colori.primitivi.white} />
            </Svg>
          ))}
        </View>
        <Testo stile="caption" colore={colori.testo.secondario}>
          {RECENSIONE.autore}
        </Testo>
      </View>
      <Separatore />
      <View style={stili.piede}>
        <Testo stile="caption" colore={colori.testo.secondario} style={stili.valutazione}>
          {RECENSIONE.valutazione}
        </Testo>
        <View style={stili.logo}>
          <Svg width={STELLA_LOGO} height={STELLA_LOGO} viewBox="0 0 14 14">
            <Path d="M7 0.875L8.575 4.725L12.6875 5.075L9.5375 7.7875L10.5 11.8125L7 9.7125L3.5 11.8125L4.4625 7.7875L1.3125 5.075L5.425 4.725L7 0.875Z" fill={coloriMarchi.trustpilot} />
          </Svg>
          <Testo stile="captionSemiBold">{RECENSIONE.fonte}</Testo>
        </View>
      </View>
    </View>
  );
}

const stili = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    gap: spazio[12],
    paddingHorizontal: spazio[24],
    paddingVertical: spazio[20],
    borderRadius: raggio.card,
    backgroundColor: colori.primitivi.white,
    ...Platform.select({
      ios: { shadowColor: colori.primitivi.black, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 4 } },
      default: { elevation: 3 },
    }),
  },
  stelleEAutore: { flexDirection: 'row', alignItems: 'center', gap: spazio[8] },
  stelle: { flexDirection: 'row', gap: spazio[2] },
  piede: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spazio[8] },
  valutazione: { flex: 1 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: spazio[3] },
});

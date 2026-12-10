import { StyleSheet, View } from 'react-native';

import { Messaggio } from '@/ui/Messaggio';
import { Separatore } from '@/ui/Separatore';
import { Testo } from '@/ui/Testo';
import { colori, raggio, spazio } from '@/ui/theme';

export const TESTI_REVISIONI_PRIMA_DEL_PERCORSO = {
  titolo: 'Le revisioni partono con il percorso',
  testo: 'Quando inizierai il percorso, ogni 7 diari condivisi la tua nutrizionista ti scriverà una revisione.',
  messaggio: 'Puoi già provare il diario. La tua nutrizionista leggerà e commenterà i diari quando inizierai il percorso.',
} as const;

export type CardPrimaDelPercorsoProps = {
  /** Foto (o iniziali) della nutrizionista del cliente per il messaggio; null se non si conosce. */
  nutrizionista: { foto: string | null; iniziali: string } | null;
};

/**
 * Revisioni prima del percorso (Journey · 3, Figma 1043:9393): card sfondo/card (padding 32, gap 16) con Heading, testo
 * Body details attenuato, separatore con 8 sopra e sotto e il messaggio della nutrizionista (foto 32). Per chi ha la
 * consulenza in programma e non è abbonato, al posto della card "Inizia".
 */
export function CardPrimaDelPercorso({ nutrizionista }: CardPrimaDelPercorsoProps) {
  return (
    <View style={stili.card}>
      <Testo stile="heading" accessibilityRole="header">
        {TESTI_REVISIONI_PRIMA_DEL_PERCORSO.titolo}
      </Testo>
      <Testo stile="bodyDetails" colore={colori.testo.attenuato}>
        {TESTI_REVISIONI_PRIMA_DEL_PERCORSO.testo}
      </Testo>
      <View style={stili.separatore}>
        <Separatore />
      </View>
      <Messaggio tipo="nutrizionista" dentroCard testo={TESTI_REVISIONI_PRIMA_DEL_PERCORSO.messaggio} nutrizionista={nutrizionista} />
    </View>
  );
}

const stili = StyleSheet.create({
  card: { alignSelf: 'stretch', padding: spazio[32], gap: spazio[16], borderRadius: raggio.card, backgroundColor: colori.sfondo.card },
  separatore: { alignSelf: 'stretch', paddingVertical: spazio[8] },
});

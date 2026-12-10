import { Pressable, StyleSheet, View } from 'react-native';

import { Icona } from '@/ui/icone';
import { Testo } from '@/ui/Testo';
import { colori, opacita, raggio, spazio } from '@/ui/theme';
import { Vetro } from '@/ui/Vetro';

export type PromemoriaConsulenzaProps = {
  /** "Giovedì 15 ottobre" oppure "Oggi" (le stesse etichette della card di Menu · Appuntamenti). */
  giorno: string;
  /** "18:30 – 19:10". */
  orario: string;
  /** Tocco: apre Menu · Appuntamenti. */
  onPress?: () => void;
};

/**
 * Promemoria consulenza (Figma 1062:462): card in vetro in cima a Oggi per chi non è abbonato e ha la consulenza in
 * programma. Icona Calendario semplice (Lucide calendar), giorno (H2) e orario (Body large all'80 %) con gli stessi stili della card appuntamento,
 * freccia. Padding 20 / 20 / 20 / 24, gap 16; tra giorno e orario 2.
 */
export function PromemoriaConsulenza({ giorno, orario, onPress }: PromemoriaConsulenzaProps) {
  return (
    <Vetro style={stili.card}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed }) => [stili.contenuto, pressed && stili.premuto]}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`La tua consulenza: ${giorno}, ${orario}`}
        accessibilityHint={onPress ? 'Apre gli appuntamenti' : undefined}
      >
        <Icona misura={24} nome="Calendario semplice" />
        <View style={stili.quando}>
          <Testo stile="h2">{giorno}</Testo>
          <Testo stile="bodyLarge" colore={colori.testo.corpoAttenuato}>
            {orario}
          </Testo>
        </View>
        <Icona misura={24} nome="Avanti" />
      </Pressable>
    </Vetro>
  );
}

const stili = StyleSheet.create({
  card: { alignSelf: 'stretch', borderRadius: raggio.card },
  contenuto: { flexDirection: 'row', alignItems: 'center', gap: spazio[16], paddingLeft: spazio[24], paddingRight: spazio[20], paddingVertical: spazio[20] },
  premuto: { opacity: opacita.pulsantePremuto },
  quando: { flex: 1, gap: spazio[2] },
});

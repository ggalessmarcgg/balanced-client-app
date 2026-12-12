import { StyleSheet, View } from 'react-native';

import { Pulsante } from '@/ui/Pulsante';
import { Testo } from '@/ui/Testo';
import { colori, margine, spazio } from '@/ui/theme';

export type CaricamentoConTestoProps = {
  /** Testo in grassetto: ciò che sta succedendo ("Preparando il tuo diario", "Accesso in corso"). */
  titolo: string;
  /** Riga piccola grigia sopra il titolo ("Ci vorrà qualche secondo..."); assente in "Accesso in corso". */
  attesa?: string;
};

/**
 * Caricamento a tutta pagina con testo: riga piccola grigia (facoltativa), titolo in Etichetta e i tre puntini a
 * saltello del Pulsante, centrati, con 4 tra un elemento e l'altro (Figma: Racconta · 7 459:922 e · 7.1 756:7718,
 * spazio portato a 4 il 12/12/2026; Prenota · 14.2 "Accesso in corso" 1113:10343 senza la riga grigia).
 */
export function CaricamentoConTesto({ titolo, attesa }: CaricamentoConTestoProps) {
  return (
    <View style={stili.corpo} accessibilityLiveRegion="polite">
      {attesa ? (
        <Testo stile="bodyDetails" colore={colori.testo.secondario} style={stili.testo}>
          {attesa}
        </Testo>
      ) : null}
      <Testo stile="etichetta" style={stili.testo} accessibilityRole="header">
        {titolo}
      </Testo>
      <Pulsante etichetta={titolo} livello="terziario" stato="caricamento" style={stili.centrato} />
    </View>
  );
}

const stili = StyleSheet.create({
  corpo: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingTop: spazio[24], paddingHorizontal: margine.pagina, gap: spazio[4] },
  testo: { alignSelf: 'stretch', textAlign: 'center' },
  centrato: { alignSelf: 'center' },
});

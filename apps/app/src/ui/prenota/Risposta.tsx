import { Pressable, StyleSheet } from 'react-native';

import { Testo } from '@/ui/Testo';
import { colori, margine, raggio, spazio } from '@/ui/theme';

export type RispostaProps = {
  etichetta: string;
  selezionata: boolean;
  onPress?: () => void;
  /** Domanda a risposta singola (radio) o multipla (casella): cambia solo il ruolo per lo screen reader. */
  multipla?: boolean;
  disabilitata?: boolean;
};

/**
 * Risposta del questionario di prenotazione in app (Figma 1040:9187): a tutta larghezza, testo App/Body a sinistra su
 * più righe, altezza minima 56, padding 20/16, raggio card. Non selezionata su sfondo/card; selezionata su
 * azione/primaria con testo/su-azione. Nelle multiple, raggiunto il massimo, le altre restano toccabili ma non cambiano.
 */
export function Risposta({ etichetta, selezionata, onPress, multipla = false, disabilitata = false }: RispostaProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabilitata}
      accessibilityRole={multipla ? 'checkbox' : 'radio'}
      accessibilityLabel={etichetta}
      accessibilityState={multipla ? { checked: selezionata, disabled: disabilitata } : { selected: selezionata, disabled: disabilitata }}
      style={[stili.base, selezionata ? stili.selezionata : stili.nonSelezionata]}
    >
      <Testo stile="body" colore={selezionata ? colori.testo.suAzione : colori.testo.primario} style={stili.testo}>
        {etichetta}
      </Testo>
    </Pressable>
  );
}

const ALTEZZA_MINIMA = 56;

const stili = StyleSheet.create({
  base: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', minHeight: ALTEZZA_MINIMA, paddingHorizontal: margine.pagina, paddingVertical: spazio[16], borderRadius: raggio.card },
  nonSelezionata: { backgroundColor: colori.sfondo.card },
  selezionata: { backgroundColor: colori.azione.primaria },
  testo: { flex: 1 },
});

import { StyleSheet, View } from 'react-native';

import { FotoProfilo } from '@/ui/FotoProfilo';
import { Icona } from '@/ui/icone';
import { Testo } from '@/ui/Testo';
import { colori, raggio, spazio } from '@/ui/theme';

export type MessaggioProps = {
  testo: string;
  /**
   * Errore: terracotta, solo per validazione ed errori. Info: neutro su card. Nutrizionista (1062:455): come Info, con
   * la foto tonda della nutrizionista (32) al posto dell'icona, centrata sul testo; per i messaggi che parlano a suo
   * nome. (Figma 419:104, "Tipo")
   */
  tipo: 'errore' | 'info' | 'nutrizionista';
  /** Icona centrata in verticale rispetto al testo su più righe (card Notifiche di Account · 2 e · 3, Figma 492:3632). */
  iconaCentrata?: boolean;
  /** Tipo nutrizionista: foto (o iniziali finché non c'è). */
  nutrizionista?: { foto: string | null; iniziali: string } | null;
  /**
   * Tipo nutrizionista dentro una card (Journey · 3, 1064:9767): niente fondo né padding propri, testo attenuato come
   * il resto della card.
   */
  dentroCard?: boolean;
};

const FOTO_NUTRIZIONISTA = 32;

/** Messaggio a livello di schermata: icona a 20 e testo Body details, padding verticale 14. */
export function Messaggio({ testo, tipo, iconaCentrata = false, nutrizionista = null, dentroCard = false }: MessaggioProps) {
  if (tipo === 'nutrizionista') {
    return (
      <View style={[stili.nutrizionista, !dentroCard && stili.base, !dentroCard && stili.riquadroNutrizionista]}>
        <FotoProfilo misura={FOTO_NUTRIZIONISTA} foto={nutrizionista?.foto} iniziali={nutrizionista?.iniziali} />
        <Testo stile="bodyDetails" colore={dentroCard ? colori.testo.attenuato : colori.testo.primario} style={stili.testoInfo}>
          {testo}
        </Testo>
      </View>
    );
  }
  if (tipo === 'errore') {
    return (
      <View style={[stili.base, stili.errore]} accessibilityRole="alert">
        <Icona misura={24} nome="Avviso" dimensione={20} colore={colori.stato.errore} />
        <Testo stile="bodyDetails" colore={colori.testo.errore} style={stili.testoErrore}>
          {testo}
        </Testo>
      </View>
    );
  }
  return (
    <View style={[stili.base, stili.info, iconaCentrata && stili.centrato]} accessibilityLiveRegion="polite">
      <Icona misura={24} nome="Info" dimensione={20} />
      <Testo stile="bodyDetails" style={stili.testoInfo}>
        {testo}
      </Testo>
    </View>
  );
}

const stili = StyleSheet.create({
  base: { alignSelf: 'stretch', flexDirection: 'row', minHeight: 48, borderRadius: raggio.foto },
  // Figma 419:92 e 419:98 (12/12/2026): padding verticale 14, icona centrata sul testo, altezza che segue il testo
  // (una riga: 14 + 20 + 14 = 48; tre righe di Info: 79).
  errore: { paddingVertical: spazio[14], gap: spazio[4], alignItems: 'center', justifyContent: 'center' },
  testoErrore: { flexShrink: 1 },
  info: {
    paddingVertical: spazio[14],
    paddingHorizontal: spazio[16],
    gap: spazio[12],
    alignItems: 'center',
    backgroundColor: colori.sfondo.card,
  },
  testoInfo: { flex: 1 },
  nutrizionista: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spazio[12] },
  riquadroNutrizionista: { paddingVertical: spazio[12], paddingHorizontal: spazio[16], backgroundColor: colori.sfondo.card },
  centrato: { alignItems: 'center' },
});

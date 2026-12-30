import { StyleSheet, View } from 'react-native';

import { TESTI_RIPRESA } from '@/core/percorso/percorso';
import { FotoProfilo } from '@/ui/FotoProfilo';
import { PannelloDalBasso } from '@/ui/PannelloDalBasso';
import { Pulsante } from '@/ui/Pulsante';
import { TitoloAccento } from '@/ui/schermate/TitoloAccento';
import { Testo } from '@/ui/Testo';
import { spazio } from '@/ui/theme';

export type PannelloRipresaProps = {
  aperto: boolean;
  /** Nome di battesimo del cliente; vuoto → "Bello rivederti!". */
  nome: string;
  /** Foto quadrata della nutrizionista del cliente; senza foto (o finché non è pronta) le iniziali. */
  foto: string | null;
  iniziali: string | undefined;
  /** "Chiudi", velo, trascinamento verso il basso, tasto indietro di Android. */
  onChiudi: () => void;
};

/**
 * Pannello della ripartenza (esperimento "Non fermarsi", Figma "Pausa · 4 · Ripartenza" 1198:10842): Pannello dal basso
 * con gap 24, titolo H1 centrato con "rivederti" in corsivo, foto tonda 48 della nutrizionista, il suo messaggio tra
 * virgolette in Body centrato (gap 8 dalla foto) e "Chiudi" terziario compatto. Compare una volta per ripresa.
 */
export function PannelloRipresa({ aperto, nome, foto, iniziali, onChiudi }: PannelloRipresaProps) {
  const titolo = TESTI_RIPRESA.titolo(nome);
  return (
    <PannelloDalBasso aperto={aperto} onChiudi={onChiudi} etichetta={`${titolo.prima}${titolo.accento}${titolo.dopo ?? ''}`} spaziatura={spazio[24]}>
      <TitoloAccento {...titolo} allineamento="centro" />
      <View style={stili.messaggio}>
        <FotoProfilo misura={MISURA_FOTO} foto={foto} iniziali={iniziali} />
        <Testo stile="body" style={stili.centrato}>
          {TESTI_RIPRESA.messaggio}
        </Testo>
      </View>
      <Pulsante etichetta={TESTI_RIPRESA.chiudi} livello="terziarioCompatto" onPress={onChiudi} accessibilityHint="Chiude il messaggio" style={stili.azione} />
    </PannelloDalBasso>
  );
}

/** Foto della nutrizionista nel pannello (Figma 1200:484). */
const MISURA_FOTO = 48;

const stili = StyleSheet.create({
  messaggio: { alignSelf: 'stretch', alignItems: 'center', gap: spazio[8] },
  centrato: { alignSelf: 'stretch', textAlign: 'center' },
  // Il terziario compatto si allinea da solo a sinistra: qui sta al centro, come nel disegno.
  azione: { alignSelf: 'center' },
});

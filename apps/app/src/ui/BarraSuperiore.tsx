import { Pressable, StyleSheet, View } from 'react-native';

import { Icona } from '@/ui/icone';
import { Logo } from '@/ui/Logo';
import { colori, margine, misuraIcona, raggio, spazio, tocco } from '@/ui/theme';

export type BarraSuperioreProps = {
  /** Campanella | Con nuove (pallino rosso) | Nascosta (l'area 44 resta, così la larghezza non cambia). */
  notifiche?: 'campanella' | 'conNuove' | 'nascosta';
  /** Menu | Chiudi | Nascosta. */
  azione?: 'menu' | 'chiudi' | 'nascosta';
  onNotifiche?: () => void;
  onAzione?: () => void;
};

// Pallino "Da leggere" del Pulsante notifiche (Figma 474:177): 10 × 10 a (15, 0) nel riquadro 24 dell'icona,
// contorno esterno 2 color sfondo/pagina → riquadro di 14 a (13, −2).
/** Riquadro di campanella, menu e chiudi: 36 di larghezza; l'area toccabile si allarga a 44 con l'hitSlop. */
const LARGHEZZA_RIQUADRO = 36;
const MARGINE_DESTRO = 14;
const AREA_TOCCABILE = { left: (tocco.minimoIos - LARGHEZZA_RIQUADRO) / 2, right: (tocco.minimoIos - LARGHEZZA_RIQUADRO) / 2 };
const PALLINO = 10;
const CONTORNO_PALLINO = 2;

/**
 * Barra superiore delle schermate in-app (Figma 625:382): Logo a sinistra, spazio a riempimento, due riquadri larghi 36
 * e alti 44 (notifiche e azione; dal 12/12/2026, prima 44 × 44: le due icone stanno più vicine). Padding 4 / 14 / 4 /
 * margine pagina, gap 4, altezza 52. L'area toccabile resta 44 × 44: i 4 mancanti per lato li aggiunge l'hitSlop.
 */
export function BarraSuperiore({ notifiche = 'campanella', azione = 'menu', onNotifiche, onAzione }: BarraSuperioreProps) {
  return (
    <View style={stili.barra}>
      <Logo etichetta="Balanced" />
      <View style={stili.spazio} />
      {notifiche === 'nascosta' ? (
        <View style={stili.area} />
      ) : (
        <Pressable
          onPress={onNotifiche}
          hitSlop={AREA_TOCCABILE}
          style={stili.area}
          accessibilityRole="button"
          accessibilityLabel={notifiche === 'conNuove' ? 'Notifiche, nuove da leggere' : 'Notifiche'}
        >
          <View style={stili.icona}>
            <Icona misura={24} nome="Campanella" />
            {notifiche === 'conNuove' && <View style={stili.pallino} />}
          </View>
        </Pressable>
      )}
      {azione === 'nascosta' ? (
        <View style={stili.area} />
      ) : (
        <Pressable onPress={onAzione} hitSlop={AREA_TOCCABILE} style={stili.area} accessibilityRole="button" accessibilityLabel={azione === 'menu' ? 'Menu' : 'Chiudi'}>
          <Icona misura={24} nome={azione === 'menu' ? 'Menu' : 'Chiudi'} />
        </Pressable>
      )}
    </View>
  );
}

const stili = StyleSheet.create({
  barra: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spazio[4],
    minHeight: 52,
    paddingTop: spazio[4],
    paddingBottom: spazio[4],
    paddingRight: MARGINE_DESTRO,
    paddingLeft: margine.pagina,
  },
  spazio: { flex: 1 },
  area: { width: LARGHEZZA_RIQUADRO, height: tocco.minimoIos, alignItems: 'center', justifyContent: 'center' },
  icona: { width: misuraIcona[24], height: misuraIcona[24] },
  pallino: {
    position: 'absolute',
    left: 15 - CONTORNO_PALLINO,
    top: -CONTORNO_PALLINO,
    width: PALLINO + 2 * CONTORNO_PALLINO,
    height: PALLINO + 2 * CONTORNO_PALLINO,
    borderRadius: raggio.pieno,
    borderWidth: CONTORNO_PALLINO,
    borderColor: colori.sfondo.pagina,
    backgroundColor: colori.stato.notifica,
  },
});

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useAreaToccabile } from '@/ui/areaToccabile';
import { Testo } from '@/ui/Testo';
import { colori, raggio, spazio } from '@/ui/theme';

export type SuggerimentoProps = {
  /** Testo del fumetto; in alternativa `contenuto`. */
  testo?: string;
  /**
   * Contenuto al posto del testo ("Suggerimento legenda" 1071:9754: titolo e righe con i pallini): il fumetto usa allora
   * lo spazio 14 tra le parti invece di 10.
   */
  contenuto?: ReactNode;
  /** Indicazione del passo (Caption al 60 %, a sinistra del piede); vuota nei tutorial di Racconta. */
  passo?: string;
  onHoCapito: () => void;
  /**
   * Dove sta la punta (proprietà "Freccia" del componente Figma 585:267): "sotto" quando il fumetto sta sopra l'elemento
   * (Racconta, punta centrata); "sopra" quando sta sotto (Tutorial · 1 del Piano 586:5457, punta a 32 dal bordo sinistro).
   */
  freccia?: 'sotto' | 'sopra';
  /** Con la freccia sopra: centro della punta dal bordo sinistro del fumetto (predefinito 32; Tutorial · 2 586:5598: sotto il centro dell'elemento). */
  centroPunta?: number;
  /** Etichetta dell'azione: "Ho capito" (predefinito) oppure "Avanti" nel primo passo di un tutorial a più fumetti (586:5457). */
  azione?: string;
};

/** Larghezza del fumetto e misure della punta (Figma "Suggerimento" nelle schermate Tutorial · 3, 4, 5). */
export const LARGHEZZA_SUGGERIMENTO = 280;
const PUNTA = { larghezza: 14, altezza: 7.5, riga: 10 };
/** Centro della punta con Freccia=Sopra (Figma 586:5590: il triangolo va da 25 a 39 nella riga larga 280). */
const CENTRO_PUNTA_SOPRA = 32;

function tracciatoPunta(freccia: 'sotto' | 'sopra', centroPunta: number): string {
  if (freccia === 'sopra') {
    const c = Math.max(PUNTA.larghezza / 2, Math.min(LARGHEZZA_SUGGERIMENTO - PUNTA.larghezza / 2, centroPunta));
    return `M${c} 0L${c + PUNTA.larghezza / 2} ${PUNTA.altezza}L${c - PUNTA.larghezza / 2} ${PUNTA.altezza}Z`;
  }
  const c = LARGHEZZA_SUGGERIMENTO / 2;
  return `M${c} ${PUNTA.riga}L${c - PUNTA.larghezza / 2} ${PUNTA.riga - PUNTA.altezza}L${c + PUNTA.larghezza / 2} ${PUNTA.riga - PUNTA.altezza}Z`;
}

/**
 * Suggerimento del tutorial: fumetto su testo/primario (raggio foto, padding 14 / 16, gap 10) con il testo in Body
 * details su azione, il piede con il passo ("1 di 2") e l'azione ("Ho capito" o "Avanti", Link in badge/sfondo), e la
 * punta verso l'elemento evidenziato.
 */
export function Suggerimento({ testo, contenuto, passo = ' ', onHoCapito, freccia = 'sotto', centroPunta = CENTRO_PUNTA_SOPRA, azione = 'Ho capito' }: SuggerimentoProps) {
  const { hitSlop, onLayout } = useAreaToccabile();
  const punta = (
    <Svg width={LARGHEZZA_SUGGERIMENTO} height={PUNTA.riga} accessible={false} importantForAccessibility="no-hide-descendants">
      <Path d={tracciatoPunta(freccia, centroPunta)} fill={colori.testo.primario} />
    </Svg>
  );
  return (
    <View style={stili.suggerimento} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {freccia === 'sopra' && punta}
      <View style={[stili.fumetto, contenuto ? stili.conContenuto : null]}>
        {contenuto ?? (
          <Testo stile="bodyDetails" colore={colori.testo.suAzione}>
            {testo}
          </Testo>
        )}
        <View style={stili.piede}>
          <Testo stile="caption" colore={colori.testo.suAzione} style={stili.passo}>
            {passo}
          </Testo>
          <Pressable onPress={onHoCapito} hitSlop={hitSlop} onLayout={onLayout} accessibilityRole="button" accessibilityLabel={azione}>
            <Testo stile="link" colore={colori.badge.sfondo}>
              {azione}
            </Testo>
          </Pressable>
        </View>
      </View>
      {freccia === 'sotto' && punta}
    </View>
  );
}

const stili = StyleSheet.create({
  suggerimento: { width: LARGHEZZA_SUGGERIMENTO, alignItems: 'stretch' },
  fumetto: { paddingVertical: spazio[14], paddingHorizontal: spazio[16], gap: spazio[10], backgroundColor: colori.testo.primario, borderRadius: raggio.foto, overflow: 'hidden' },
  conContenuto: { gap: spazio[14] },
  piede: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Il passo è al 60 % su testo scuro: lo stesso dell'opacità del Figma (opacity-60 sul testo su azione).
  passo: { opacity: 0.6 },
});

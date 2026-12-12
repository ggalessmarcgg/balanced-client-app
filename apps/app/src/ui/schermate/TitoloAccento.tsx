import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { LIMITE_INGRANDIMENTO_TESTO, Testo } from '@/ui/Testo';
import { testi } from '@/ui/theme';
import { correzioneVerticale } from '@/ui/theme/testo-correzioni';

export type TitoloAccentoProps = {
  /** Parte in DM Sans (es. "Ciao ", "Accedi al tuo "). */
  prima?: string;
  /** Parte in DM Serif Display corsivo (es. "Giulia,", "percorso"). */
  accento: string;
  dopo?: string;
  /** app: H1 32 + Accento serif (saluti in-app). accesso: H1 Accesso 36 + Accento serif 36 (schermate di accesso). */
  contesto?: 'app' | 'accesso';
  /** Allineamento del testo (centrato nella conferma della consulenza, Figma 550:3890). */
  allineamento?: 'sinistra' | 'centro';
} & Pick<TextProps, 'accessibilityRole'>;

/** Titolo con la parola in corsivo serif, come i saluti e i titoli delle schermate di accesso in Figma. */
export function TitoloAccento({ prima = '', accento, dopo = '', contesto = 'app', allineamento = 'sinistra', accessibilityRole = 'header' }: TitoloAccentoProps) {
  const accesso = contesto === 'accesso';
  return (
    <Testo stile={accesso ? 'h1Accesso' : 'h1'} accessibilityRole={accessibilityRole} style={[allineamento === 'centro' && stili.centrato, rigaMista(accesso ? 'h1Accesso' : 'h1')]}>
      {prima}
      <Text style={accesso ? testi.accentoSerifAccesso : testi.accentoSerif} maxFontSizeMultiplier={LIMITE_INGRANDIMENTO_TESTO}>
        {accento}
      </Text>
      {dopo}
    </Testo>
  );
}

// Su iOS una riga che contiene la parola in serif sta circa 1,7 pt più in alto che in Figma (il font più alto governa la
// riga): misurato il 12/12/2026 su tutti i titoli della nuova journey ("Ciao Giulia," 131–159 in Figma, 129,3–157,3
// nell'app). La correzione dello stile h1 vale per la riga solo sans; qui si aggiunge la differenza della riga mista.
// Nei titoli su più righe la riga solo sans resta così circa 1 pt più in basso. Android ha già la sua misura.
const CORREZIONE_RIGA_MISTA = 5 / 3;
const rigaMista = (stile: 'h1' | 'h1Accesso') => (Platform.OS === 'ios' ? { transform: [{ translateY: (correzioneVerticale[stile] ?? 0) + CORREZIONE_RIGA_MISTA }] } : null);

const stili = StyleSheet.create({ centrato: { alignSelf: 'stretch', textAlign: 'center' } });

import { Pressable, StyleSheet } from 'react-native';

import { TESTO_AIUTO } from '@/core/prenota/testi';
import { useAreaToccabile } from '@/ui/areaToccabile';
import { Icona } from '@/ui/icone';
import { Testo } from '@/ui/Testo';
import { coloriMarchi, spazio } from '@/ui/theme';

/**
 * "Serve aiuto?" con l'icona di WhatsApp (Figma 1052:456), in alto a destra nelle schermate della prenotazione in app
 * come nell'intestazione del funnel: Body details + icona 20 nel verde di WhatsApp, gap 4, area toccabile 44. Apre
 * WhatsApp del supporto fuori dall'app (eccezione voluta alla regola dei contatti copiati).
 */
export function ServeAiuto({ onPress }: { onPress?: () => void }) {
  const { hitSlop, onLayout } = useAreaToccabile();
  return (
    <Pressable onPress={onPress} hitSlop={hitSlop} onLayout={onLayout} accessibilityRole="link" accessibilityLabel={`${TESTO_AIUTO} Scrivici su WhatsApp`} style={stili.riga}>
      <Testo stile="bodyDetails">{TESTO_AIUTO}</Testo>
      <Icona misura={20} nome="WhatsApp" colore={coloriMarchi.whatsapp} />
    </Pressable>
  );
}

const stili = StyleSheet.create({ riga: { flexDirection: 'row', alignItems: 'center', gap: spazio[4] } });

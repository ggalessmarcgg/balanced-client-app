import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TESTI_ACCOUNT } from '@/core/prenota/account';
import { Icona } from '@/ui/icone';
import { LIMITE_INGRANDIMENTO_TESTO, Testo } from '@/ui/Testo';
import { colori, opacita, spazio, testi, tocco } from '@/ui/theme';

export type ConsensoProps = {
  accettato: boolean;
  onCambia: (accettato: boolean) => void;
  onTermini: () => void;
  onPrivacy: () => void;
  disabilitato?: boolean;
};

const CASELLA = 22;
const ALTEZZA = 42;
const AREA_TOCCABILE = { top: (tocco.minimoIos - ALTEZZA) / 2, bottom: (tocco.minimoIos - ALTEZZA) / 2 };
const BORDO = 1.5;
const RAGGIO_CASELLA = 6;
const SPUNTA = 14;

/**
 * Consenso (Figma 1038:463): casella con il testo "Accetto i Termini e l'Informativa privacy", nella zona del pulsante,
 * centrata, non preselezionata. Casella 22 con raggio 6 e bordo 1,5 bordo/selezione su sfondo/card; accettata: piena in
 * azione/primaria con la spunta. Testo Body details 130 con "Termini" e "Informativa privacy" in verde semi-bold: sono
 * link che si aprono nel browser interno. Tutta la riga è toccabile (almeno 44 di altezza).
 */
export function Consenso({ accettato, onCambia, onTermini, onPrivacy, disabilitato = false }: ConsensoProps) {
  const t = TESTI_ACCOUNT.consenso;
  return (
    <Pressable
      onPress={() => onCambia(!accettato)}
      disabled={disabilitato}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: accettato, disabled: disabilitato }}
      accessibilityLabel={`${t.prima}${t.termini}${t.mezzo}${t.privacy}`}
      hitSlop={AREA_TOCCABILE}
      style={[stili.riga, disabilitato && stili.disabilitato]}
    >
      <View style={[stili.casella, accettato && stili.casellaAccettata]}>{accettato ? <Icona misura={20} nome="Spunta" dimensione={SPUNTA} colore={colori.testo.suAzione} /> : null}</View>
      <Testo stile="bodyDetails130">
        {t.prima}
        <Text style={stili.link} onPress={onTermini} accessibilityRole="link" maxFontSizeMultiplier={LIMITE_INGRANDIMENTO_TESTO}>
          {t.termini}
        </Text>
        {t.mezzo}
        <Text style={stili.link} onPress={onPrivacy} accessibilityRole="link" maxFontSizeMultiplier={LIMITE_INGRANDIMENTO_TESTO}>
          {t.privacy}
        </Text>
      </Testo>
    </Pressable>
  );
}

const stili = StyleSheet.create({
  // Alta 42 come in Figma (casella 22 + 10 sopra e sotto, 1059:9910); l'area toccabile arriva a 44 con l'hitSlop.
  riga: { flexDirection: 'row', alignItems: 'center', gap: spazio[12], paddingVertical: spazio[10], minHeight: ALTEZZA },
  casella: { width: CASELLA, height: CASELLA, borderRadius: RAGGIO_CASELLA, borderWidth: BORDO, borderColor: colori.bordo.selezione, backgroundColor: colori.sfondo.card, alignItems: 'center', justifyContent: 'center' },
  casellaAccettata: { backgroundColor: colori.azione.primaria, borderColor: colori.azione.primaria },
  link: { ...testi.etichettaPiccola130, color: colori.azione.primaria },
  // Durante la creazione dell'account (Prenota · 12.3, 1118:10904): attenuato come i campi.
  disabilitato: { opacity: opacita.campoDisabilitato },
});

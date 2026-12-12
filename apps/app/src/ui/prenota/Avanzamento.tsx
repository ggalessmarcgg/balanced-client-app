import { useEffect, useState } from 'react';
import { Animated, Easing as EasingRN, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { PASSI_FINALI } from '@/core/prenota/testi';
import { TRANSIZIONI, useRiduciMovimento } from '@/ui/riduciMovimento';
import { colori, raggio, spazio } from '@/ui/theme';

const ALTEZZA = 4;
const RAGGIO_BARRA = 2;

/**
 * Avanzamento questionario (Figma 1038:453): binario linea/separatore alto 4 con raggio 2, riempimento azione/primaria
 * largo in proporzione al passo. Al cambio di domanda la larghezza scorre in 300 ms ease-out in entrambe le direzioni
 * (come la barra del funnel); con "Riduci movimento" salta.
 */
export function AvanzamentoQuestionario({ valore, totale }: { valore: number; totale: number }) {
  return <Barra frazione={totale > 0 ? valore / totale : 0} durataMs={TRANSIZIONI.tacchetteMs} etichetta={`Domanda ${valore} di ${totale}`} valore={valore} totale={totale} />;
}

/** Dove si ferma la barra del tempo se l'attesa supera la stima: quasi piena, come la barra d'attesa delle ricette. */
const RIEMPIMENTO_MASSIMO = 335 / 353;

/**
 * Barra del tempo delle schermate di attesa (Figma 1059:9852, lo stesso componente dell'avanzamento): si riempie nel
 * tempo stimato e poi resta quasi piena. `ferma` (pagina di sviluppo) la tiene a quel punto per i confronti con Figma.
 */
export function BarraTempo({ stimaMs, ferma }: { stimaMs: number; ferma?: number }) {
  if (ferma !== undefined) return <Barra frazione={ferma} durataMs={0} />;
  // Con la curva "tempo" la barra parte vuota e al montaggio scorre fino al punto d'arrivo.
  return <Barra frazione={RIEMPIMENTO_MASSIMO} durataMs={stimaMs} curva="tempo" />;
}

function Barra({ frazione, durataMs, curva = 'passo', etichetta, valore, totale }: { frazione: number; durataMs: number; curva?: 'passo' | 'tempo'; etichetta?: string; valore?: number; totale?: number }) {
  const riduci = useRiduciMovimento();
  const limitata = Math.max(0, Math.min(1, frazione));
  const posizione = useSharedValue(curva === 'tempo' ? 0 : limitata);
  useEffect(() => {
    posizione.value = riduci && curva === 'passo' ? limitata : withTiming(limitata, { duration: durataMs, easing: curva === 'tempo' ? Easing.out(Easing.quad) : Easing.out(Easing.ease) });
  }, [limitata, durataMs, riduci, curva, posizione]);
  const stile = useAnimatedStyle(() => ({ width: `${posizione.value * 100}%` }));
  return (
    <View style={stili.binario} accessible={Boolean(etichetta)} accessibilityRole={etichetta ? 'progressbar' : undefined} accessibilityLabel={etichetta} accessibilityValue={valore !== undefined && totale !== undefined ? { min: 0, max: totale, now: valore } : undefined}>
      <Reanimated.View style={[stili.riempimento, stile]} />
    </View>
  );
}

const SEGMENTO = 20;
const SEGMENTO_ATTIVO = 40;

/**
 * Indicatore dei passi (Figma 1046:482): tre tacche per le pagine finali della prenotazione (nutrizionista, data e ora,
 * account), compatte e centrate, non toccabili. Attiva azione/primaria lunga 40, le altre linea/guida lunghe 20, gap 4;
 * al cambio di pagina larghezza e colore animano in 300 ms ease-out come l'Indicatore di avanzamento.
 */
export function IndicatorePassi({ passo }: { passo: 1 | 2 | 3 }) {
  return (
    <View style={stili.passi} accessible accessibilityRole="progressbar" accessibilityLabel={`Passo ${passo} di ${PASSI_FINALI.length}: ${PASSI_FINALI[passo - 1]}`} accessibilityValue={{ min: 1, max: PASSI_FINALI.length, now: passo }}>
      {PASSI_FINALI.map((nome, i) => (
        <Tacca key={nome} attiva={i === passo - 1} />
      ))}
    </View>
  );
}

function Tacca({ attiva }: { attiva: boolean }) {
  const riduci = useRiduciMovimento();
  const [stato] = useState(() => new Animated.Value(attiva ? 1 : 0));
  useEffect(() => {
    Animated.timing(stato, { toValue: attiva ? 1 : 0, duration: riduci ? 0 : TRANSIZIONI.tacchetteMs, easing: EasingRN.out(EasingRN.ease), useNativeDriver: false }).start();
  }, [attiva, stato, riduci]);
  const width = stato.interpolate({ inputRange: [0, 1], outputRange: [SEGMENTO, SEGMENTO_ATTIVO] });
  const backgroundColor = stato.interpolate({ inputRange: [0, 1], outputRange: [colori.linea.guida, colori.azione.primaria] });
  return <Animated.View style={[stili.tacca, { width, backgroundColor }]} />;
}

const stili = StyleSheet.create({
  binario: { alignSelf: 'stretch', height: ALTEZZA, borderRadius: RAGGIO_BARRA, backgroundColor: colori.linea.separatore, overflow: 'hidden' },
  riempimento: { height: ALTEZZA, borderRadius: RAGGIO_BARRA, backgroundColor: colori.azione.primaria },
  passi: { flexDirection: 'row', alignItems: 'center', gap: spazio[4] },
  tacca: { height: ALTEZZA, borderRadius: raggio.pieno },
});

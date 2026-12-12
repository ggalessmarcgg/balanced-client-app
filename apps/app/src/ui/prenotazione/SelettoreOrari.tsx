import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TESTI_CONFERMA } from '@/core/prenotazione/conferma';
import { ETICHETTE_SCHEDE, giorniDagliOrari, giorniDellaScheda, NOTA_ANTICIPO, raggruppaPerData, SCHEDE, stessoOrario, type GiornoGriglia, type OrarioDisponibile, type StatoOrari } from '@/core/prenotazione/orari';
import { Messaggio } from '@/ui/Messaggio';
import { useAreaToccabile } from '@/ui/areaToccabile';
import { ErroreCaricamento } from '@/ui/ErroreCaricamento';
import { Segnaposto } from '@/ui/Segnaposto';
import { LIMITE_INGRANDIMENTO_TESTO, Testo } from '@/ui/Testo';
import { colori, raggio, spazio, testi } from '@/ui/theme';

export type SelettoreOrariProps = {
  orari: StatoOrari;
  scheda: number;
  scelta: OrarioDisponibile | null;
  onScheda: (scheda: number) => void;
  onOrario: (orario: OrarioDisponibile) => void;
  onRiprova: () => void;
  /** Testo dell'errore di lettura (predefinito: quello del pannello degli stati C e D). */
  testoErrore?: string;
  /** Nessun orario nell'elenco: messaggio informativo sotto il titolo (Prenota · 11.4, 1118:10679). Nel pannello c'è la variante dedicata. */
  messaggioVuoto?: string;
};

// Selettore di giorno e ora, condiviso dal Pannello scelta orario degli stati C e D (Figma 555:422) e dalla pagina
// "Data e ora" della prenotazione in app (Prenota · 11, 1041:9216): gap 16; schede e chip px 16 / py 8 con raggio badge
// (10), bordo 1 azione/primaria da non selezionate, piene da selezionate; griglia a 5 colonne con gap 8, testata del
// giorno su sfondo/card (py 8, raggio 10) con Etichetta piccola 130 + Caption; "N/A" in Caption al 40 %. I giorni
// vengono dalle date della funzione del database (src/core/prenotazione/orari.ts), mai dal fuso del telefono.
// Sotto il titolo "Seleziona il giorno", che resta sempre: la griglia, oppure il Segnaposto (caricamento, Prenota · 11.1
// 1118:10327 e Stati · 4.4 1119:10625), l'errore di caricamento con "Riprova" (11.2 1118:10441, Stati · 4.5 1119:10829) o il
// messaggio "nessun orario" (11.4).
const BORDO = 1;
/** Segnaposto del caricamento degli orari: 120 come in Prenota · 11.1 (1118:10327) e Stati · 4.4 (1119:10625). */
const ALTEZZA_SEGNAPOSTO = 120;

export function SelettoreOrari({ orari, scheda, scelta, onScheda, onOrario, onRiprova, testoErrore = TESTI_CONFERMA.erroreOrari, messaggioVuoto }: SelettoreOrariProps) {
  const giorni = useMemo(() => (orari.tipo === 'pronto' ? giorniDagliOrari(orari.orari) : []), [orari]);
  const perData = useMemo(() => (orari.tipo === 'pronto' ? raggruppaPerData(orari.orari) : new Map<string, string[]>()), [orari]);
  return (
    <View style={stili.selettore}>
      <Testo stile="heading" accessibilityRole="header">
        {TESTI_CONFERMA.selezionaGiorno}
      </Testo>
      {orari.tipo === 'errore' ? (
        <ErroreCaricamento descrizione={testoErrore} onRiprova={onRiprova} />
      ) : orari.tipo === 'caricamento' ? (
        <Segnaposto altezza={ALTEZZA_SEGNAPOSTO} />
      ) : messaggioVuoto && orari.orari.length === 0 ? (
        <Messaggio tipo="info" testo={messaggioVuoto} />
      ) : (
        <>
          <View style={stili.schede} accessibilityRole="tablist">
            {Array.from({ length: SCHEDE }, (_, i) => (
              <Scheda key={i} etichetta={ETICHETTE_SCHEDE[i] ?? ''} selezionata={scheda === i} onPress={() => onScheda(i)} />
            ))}
          </View>
          <View style={stili.griglia}>
            {giorniDellaScheda(giorni, scheda).map((giorno) => (
              <Colonna key={giorno.data} giorno={giorno} ore={perData.get(giorno.data) ?? []} scelta={scelta} onOrario={onOrario} />
            ))}
          </View>
        </>
      )}
    </View>
  );
}

/** Nota sotto la griglia: "Nota:" in grassetto, poi il limite dei 14 giorni. */
export function NotaAnticipo() {
  return (
    <Testo stile="bodyDetails130">
      <Text style={stiliTesto.grassetto} maxFontSizeMultiplier={LIMITE_INGRANDIMENTO_TESTO}>
        {NOTA_ANTICIPO.etichetta}
      </Text>
      {NOTA_ANTICIPO.testo}
    </Testo>
  );
}

function Scheda({ etichetta, selezionata, onPress }: { etichetta: string; selezionata: boolean; onPress: () => void }) {
  const { hitSlop, onLayout } = useAreaToccabile();
  return (
    <Pressable onPress={onPress} hitSlop={hitSlop} onLayout={onLayout} accessibilityRole="tab" accessibilityState={{ selected: selezionata }} style={[stili.scheda, selezionata ? stili.pieno : stili.contorno]}>
      <Testo stile={selezionata ? 'etichettaPiccola130' : 'bodyDetails130'} colore={selezionata ? colori.testo.suAzione : colori.testo.primario}>
        {etichetta}
      </Testo>
    </Pressable>
  );
}

function Colonna({ giorno, ore, scelta, onOrario }: { giorno: GiornoGriglia; ore: string[]; scelta: OrarioDisponibile | null; onOrario: (orario: OrarioDisponibile) => void }) {
  return (
    <View style={stili.colonna}>
      <View style={stili.testataGiorno} accessible accessibilityLabel={`${giorno.giorno} ${giorno.etichetta}`}>
        <Testo stile="etichettaPiccola130">{giorno.giorno}</Testo>
        <Testo stile="caption">{giorno.etichetta}</Testo>
      </View>
      {ore.length === 0 ? (
        <Testo stile="caption" colore={colori.testo.disabilitato} style={stili.nonDisponibile} accessibilityLabel="Nessun orario">
          {TESTI_CONFERMA.nonDisponibile}
        </Testo>
      ) : (
        ore.map((ora) => {
          const orario = { date: giorno.data, time: ora };
          return <Chip key={ora} etichetta={ora} selezionato={stessoOrario(scelta, orario)} onPress={() => onOrario(orario)} />;
        })
      )}
    </View>
  );
}

function Chip({ etichetta, selezionato, onPress }: { etichetta: string; selezionato: boolean; onPress: () => void }) {
  const { hitSlop, onLayout } = useAreaToccabile();
  return (
    <Pressable onPress={onPress} hitSlop={hitSlop} onLayout={onLayout} accessibilityRole="button" accessibilityLabel={etichetta} accessibilityState={{ selected: selezionato }} style={[stili.chip, selezionato ? stili.pieno : stili.contorno]}>
      <Testo stile={selezionato ? 'etichettaPiccola130' : 'bodyDetails130'} colore={selezionato ? colori.testo.suAzione : colori.testo.primario}>
        {etichetta}
      </Testo>
    </Pressable>
  );
}

const stili = StyleSheet.create({
  selettore: { alignSelf: 'stretch', gap: spazio[16] },
  schede: { flexDirection: 'row', gap: spazio[8] },
  // Il bordo sta dentro il riquadro: il padding si riduce di 1 così la pillola selezionata (piena) ha la stessa misura.
  scheda: { paddingHorizontal: spazio[16] - BORDO, paddingVertical: spazio[8] - BORDO, borderRadius: raggio.badge, borderWidth: BORDO, alignItems: 'center', justifyContent: 'center' },
  contorno: { backgroundColor: colori.sfondo.pagina, borderColor: colori.azione.primaria },
  pieno: { backgroundColor: colori.azione.primaria, borderColor: colori.azione.primaria },
  griglia: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-start', gap: spazio[8] },
  colonna: { flex: 1, gap: spazio[8] },
  testataGiorno: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: spazio[8], borderRadius: raggio.badge, backgroundColor: colori.sfondo.card },
  chip: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingVertical: spazio[8] - BORDO, borderRadius: raggio.badge, borderWidth: BORDO },
  nonDisponibile: { alignSelf: 'stretch', textAlign: 'center' },
});
const stiliTesto = StyleSheet.create({ grassetto: { ...testi.etichettaPiccola130 } });

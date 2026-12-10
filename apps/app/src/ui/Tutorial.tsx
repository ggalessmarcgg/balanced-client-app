import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { riquadroNellaFinestra, scorrimentoPerSpazioSotto, stessoRiquadro, type Riquadro } from '@/core/tutorial/riquadro';
import { LARGHEZZA_SUGGERIMENTO, Suggerimento } from '@/ui/Suggerimento';
import { colori, margine, opacita, spazio } from '@/ui/theme';

/** Posizione nella finestra dell'elemento da evidenziare. */
export type RiquadroTutorial = Riquadro;

type Vista = ComponentRef<typeof View>;

/**
 * Misura nella finestra di un elemento dentro il contenuto scorrevole di una Pagina, fornita dalla Pagina stessa
 * (`null` se non si riesce). Serve perché dopo uno scorrimento programmato `measureInWindow` può restare alla posizione
 * di prima dello scorrimento: l'evento di scorrimento lo consuma il worklet di Reanimated sul thread dell'interfaccia e
 * l'albero di Fabric non riceve il nuovo spostamento (difetto del 23/10/2026, riepilogo di Racconta).
 */
export type MisuraNellaFinestra = (vista: Vista, esito: (riquadro: Riquadro | null) => void) => void;
/** Collegamento tra l'hook (nella schermata) e la Pagina, che gli dà la sua misura finché è montata (poi null). */
export type CollegaMisura = (misura: MisuraNellaFinestra | null) => void;
/** Scorre il contenuto della Pagina di `delta` punti (positivo = contenuto verso l'alto), senza animazione. */
export type ScorriDi = (delta: number) => void;
/** Come `CollegaMisura`, per lo scorrimento: serve ai tutorial con `spazioSotto`. */
export type CollegaScorrimento = (scorri: ScorriDi | null) => void;
/**
 * Dal Tutorial all'hook: il fumetto, misurato, esce dal fondo della finestra di `eccesso` punti (la stima di `spazioSotto`
 * non bastava, es. testo di sistema ingrandito che manda a capo le righe): si scorre ancora e si rimisura.
 */
export type AdattaTutorial = (eccesso: number) => void;
/** Correzioni dopo la misura vera del fumetto: al massimo due, poi il tutorial resta dov'è (si chiude anche dal velo). */
const MASSIMO_CORREZIONI = 2;
/** Dopo uno scorrimento programmato la posizione arriva con qualche fotogramma di ritardo: intanto non si misura. */
const ATTESA_DOPO_SCORRIMENTO_MS = 150;

/**
 * Misura l'elemento da evidenziare: `ref` e `onLayout` vanno sul contenitore dell'elemento nella pagina; `riquadro`
 * è la sua posizione nella finestra, null finché non è misurato, se non sta per intero nello schermo o se il tutorial
 * non è attivo (in tutti questi casi il tutorial non compare). Se l'elemento sta nel contenuto scorrevole della Pagina,
 * la schermata passa `collegaMisura` alla Pagina e la misura passa da lei (vedi `MisuraNellaFinestra`); altrimenti
 * (elemento nel piede) si usa `measureInWindow`.
 *
 * `spazioSotto` (fumetto sotto l'elemento, es. la legenda sotto la Card settimana): se sotto l'elemento non restano quei
 * punti, prima di mostrare il tutorial la Pagina scorre di quanto manca (una volta sola, come lo scorrimento in fondo del
 * riepilogo di Racconta), poi si rimisura. Richiede `collegaScorrimento` sulla Pagina.
 */
export function useRiquadroTutorial(
  attivo: boolean,
  { spazioSotto = 0 }: { spazioSotto?: number } = {},
): { ref: (v: Vista | null) => void; onLayout: () => void; riquadro: RiquadroTutorial | null; collegaMisura: CollegaMisura; collegaScorrimento: CollegaScorrimento; adatta: AdattaTutorial } {
  const { width: larghezzaFinestra, height: altezzaFinestra } = useWindowDimensions();
  const { top: margineAlto, bottom: areaSicuraSotto } = useSafeAreaInsets();
  const misuratore = useRef<MisuraNellaFinestra | null>(null);
  const scorritore = useRef<ScorriDi | null>(null);
  /** Scorrimento già fatto per questa attivazione (una volta sola) e istante fino a cui le misure non valgono. */
  const scorso = useRef(false);
  const inPausaFino = useRef(0);
  const correzioni = useRef(0);
  const vista = useRef<Vista | null>(null);
  const [riquadro, setRiquadro] = useState<RiquadroTutorial | null>(null);
  const misura = useCallback(() => {
    if (!attivo) return;
    const v = vista.current;
    if (!v) return;
    if (Date.now() < inPausaFino.current) return;
    const finestra = { larghezza: larghezzaFinestra, altezza: altezzaFinestra };
    const esito = (r: Riquadro | null) => {
      if (r && spazioSotto > 0 && !scorso.current && scorritore.current) {
        // Il fumetto deve stare sopra l'area sicura inferiore (indicatore home).
        const delta = scorrimentoPerSpazioSotto(r, { larghezza: larghezzaFinestra, altezza: altezzaFinestra - areaSicuraSotto }, spazioSotto, margineAlto);
        if (delta > 0) {
          // Si scorre e si lascia la misura ai nuovi tentativi (vedi sotto): il tutorial compare già al posto giusto.
          scorso.current = true;
          inPausaFino.current = Date.now() + ATTESA_DOPO_SCORRIMENTO_MS;
          scorritore.current(delta);
          return;
        }
      }
      const valido = r && riquadroNellaFinestra(r, finestra) ? r : null;
      setRiquadro((prec) => (stessoRiquadro(prec, valido) ? prec : valido));
    };
    const dallaPagina = misuratore.current;
    if (dallaPagina) dallaPagina(v, esito);
    else v.measureInWindow((x, y, larghezza, altezza) => esito({ x, y, larghezza, altezza }));
  }, [attivo, larghezzaFinestra, altezzaFinestra, spazioSotto, margineAlto, areaSicuraSotto]);
  useEffect(() => {
    if (!attivo) {
      scorso.current = false;
      correzioni.current = 0;
    }
    misura();
  }, [attivo, misura]);
  // Finché il tutorial è attivo e l'elemento non è ancora misurabile (scorrimento programmato non ancora applicato,
  // transizione di navigazione in corso, layout in arrivo) si riprova a intervalli per qualche secondo: senza, un solo
  // tentativo mancato lasciava il tutorial nascosto per sempre (difetto del 23/10/2026 al primo arrivo sul riepilogo).
  useEffect(() => {
    if (!attivo || riquadro) return;
    const timer = setInterval(misura, INTERVALLO_RIMISURA_MS);
    const fine = setTimeout(() => clearInterval(timer), DURATA_RIMISURA_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(fine);
    };
  }, [attivo, riquadro, misura]);
  const ref = useCallback((v: Vista | null) => {
    vista.current = v;
  }, []);
  const collegaMisura = useCallback<CollegaMisura>((m) => {
    misuratore.current = m;
  }, []);
  const collegaScorrimento = useCallback<CollegaScorrimento>((s) => {
    scorritore.current = s;
  }, []);
  const adatta = useCallback<AdattaTutorial>(
    (eccesso) => {
      if (!riquadro || !scorritore.current || correzioni.current >= MASSIMO_CORREZIONI) return;
      const delta = Math.min(eccesso, riquadro.y - margineAlto);
      if (delta <= 0) return;
      correzioni.current += 1;
      inPausaFino.current = Date.now() + ATTESA_DOPO_SCORRIMENTO_MS;
      scorritore.current(delta);
      // Il riquadro di prima non vale più: i nuovi tentativi di misura lo rimettono alla posizione scorsa.
      setRiquadro(null);
    },
    [riquadro, margineAlto],
  );
  // Da inattivo la misura non vale (l'elemento può essere cambiato): si rifà alla prossima attivazione.
  return { ref, onLayout: misura, riquadro: attivo ? riquadro : null, collegaMisura, collegaScorrimento, adatta };
}

export type TutorialProps = {
  /** Posizione dell'elemento evidenziato; finché è null il tutorial non compare. */
  riquadro: RiquadroTutorial | null;
  /** Copia dell'elemento evidenziato, resa sopra il velo nella stessa posizione (non toccabile). */
  elemento: ReactNode;
  /** Testo del fumetto; in alternativa `contenuto` (legenda dei colori). */
  testo?: string;
  contenuto?: ReactNode;
  /** "Ho capito", e anche un tocco sul velo: il tutorial si chiude e non ricompare. */
  onHoCapito: () => void;
  /**
   * Dove sta il fumetto rispetto all'elemento: sopra, centrato (Racconta, predefinito); sotto, allineato al margine
   * sinistro con la punta in alto (Tutorial · 1 del Piano 586:5457: fumetto a 20 dal bordo, 4 sotto l'evidenza);
   * sotto, allineato al margine destro con la punta sotto il centro dell'elemento (Tutorial · 2 586:5598).
   */
  disposizione?: 'sopraCentrato' | 'sottoASinistra' | 'sottoADestra';
  /** Da `useRiquadroTutorial`: chiamata se il fumetto sotto l'elemento, una volta misurato, esce dal fondo della finestra. */
  adatta?: AdattaTutorial;
  /** Con il fumetto sotto a sinistra: distanza dall'evidenza (predefinita 4; 6 nei Tutorial · 7 e · 8 di Oggi). */
  distanzaSotto?: number;
  /** Indicazione del passo nel piede del fumetto ("1 di 2"); vuota nei tutorial a un solo fumetto. */
  passo?: string;
  /** Etichetta dell'azione ("Ho capito" predefinito, "Avanti" nel primo passo). */
  azione?: string;
};

/** Nuovi tentativi di misura dell'elemento da evidenziare: ogni 250 ms per 4 s. */
const INTERVALLO_RIMISURA_MS = 250;
const DURATA_RIMISURA_MS = 4000;

/** Distanza tra la punta del suggerimento e l'elemento evidenziato (Figma Tutorial · 3: 7 → spazio 8). */
const DISTANZA = spazio[8];
/** Con il fumetto sotto: 4 tra l'evidenza e la riga della punta (Figma 586:5457: evidenza fino a 356, suggerimento da 360). */
const DISTANZA_SOTTO = spazio[4];
/** Margine tra il fumetto sotto l'elemento e il fondo utile della finestra. */
const MARGINE_FONDO = spazio[8];
/** Tutorial · 2 (586:5598): evidenza fino a 285, suggerimento da 287. */
const DISTANZA_SOTTO_DESTRA = spazio[2];

/**
 * Tutorial a schermo (sezione Figma 1.1, schema delle schermate Tutorial): velo testo/primario al 40 %, l'elemento
 * evidenziato sopra il velo nella sua posizione e il Suggerimento con la punta verso di lui; si chiude con "Ho capito"
 * e, per sicurezza, con un tocco sul velo (così non può mai bloccare la schermata). Su Android lo chiude anche
 * "indietro" di sistema (tasto o gesto), come "Ho capito": senza, l'indietro passava alla schermata sotto il velo
 * (correzione del 30/10/2026).
 */
export function Tutorial({ riquadro, elemento, testo, contenuto, onHoCapito, disposizione = 'sopraCentrato', distanzaSotto = DISTANZA_SOTTO, adatta, passo, azione }: TutorialProps) {
  const { width: larghezzaFinestra, height: altezzaFinestra } = useWindowDimensions();
  const { bottom: areaSicuraSotto } = useSafeAreaInsets();
  const [altezzaSuggerimento, setAltezzaSuggerimento] = useState(0);
  const visibile = riquadro !== null;
  useEffect(() => {
    if (!visibile) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onHoCapito();
      return true;
    });
    return () => sub.remove();
  }, [visibile, onHoCapito]);
  // Fumetto sotto l'elemento: se, misurato, esce dal fondo (area sicura e un margine), l'hook scorre ancora la pagina.
  const fondoFumetto = riquadro && disposizione !== 'sopraCentrato' && altezzaSuggerimento > 0 ? riquadro.y + riquadro.altezza + (disposizione === 'sottoASinistra' ? distanzaSotto : DISTANZA_SOTTO_DESTRA) + altezzaSuggerimento : 0;
  const eccesso = Math.ceil(fondoFumetto + MARGINE_FONDO - (altezzaFinestra - areaSicuraSotto));
  useEffect(() => {
    if (eccesso > 0 && fondoFumetto > 0) adatta?.(eccesso);
  }, [eccesso, fondoFumetto, adatta]);
  if (!riquadro) return null;
  const sotto = disposizione !== 'sopraCentrato';
  const sinistra = disposizione === 'sottoASinistra' ? margine.pagina : disposizione === 'sottoADestra' ? larghezzaFinestra - margine.pagina - LARGHEZZA_SUGGERIMENTO : Math.round((larghezzaFinestra - LARGHEZZA_SUGGERIMENTO) / 2);
  const alto = disposizione === 'sottoASinistra' ? riquadro.y + riquadro.altezza + distanzaSotto : disposizione === 'sottoADestra' ? riquadro.y + riquadro.altezza + DISTANZA_SOTTO_DESTRA : riquadro.y - DISTANZA - altezzaSuggerimento;
  const centroPunta = disposizione === 'sottoADestra' ? riquadro.x + riquadro.larghezza / 2 - sinistra : undefined;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable style={[StyleSheet.absoluteFill, stili.velo]} onPress={onHoCapito} accessible={false} />
      <View style={{ position: 'absolute', left: riquadro.x, top: riquadro.y, width: riquadro.larghezza, height: riquadro.altezza }} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        {elemento}
      </View>
      <View style={[stili.suggerimento, { left: sinistra, top: alto, opacity: altezzaSuggerimento > 0 ? 1 : 0 }]} onLayout={(e) => setAltezzaSuggerimento(e.nativeEvent.layout.height)}>
        <Suggerimento testo={testo} contenuto={contenuto} passo={passo} azione={azione} onHoCapito={onHoCapito} freccia={sotto ? 'sopra' : 'sotto'} centroPunta={centroPunta} />
      </View>
    </View>
  );
}

const stili = StyleSheet.create({
  velo: { backgroundColor: colori.testo.primario, opacity: opacita.veloTutorial },
  suggerimento: { position: 'absolute' },
});

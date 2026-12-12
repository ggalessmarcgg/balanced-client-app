import { Image } from 'expo-image';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent, type StyleProp, type TextInput, type ViewStyle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { secondiAlReinvio, TESTI_ACCOUNT, TESTI_CONTROLLA_EMAIL, type CampoAccount } from '@/core/prenota/account';
import { domandaPerId } from '@/core/prenota/domande';
import { profiloMostrato } from '@/core/prenota/competenze';
import type { FasePrenota, StatoPrenota } from '@/core/prenota/flusso';
import { rispostaOltreIlMassimo, selezioneValida } from '@/core/prenota/selezione';
import { avanzamento, opzioniVisibili } from '@/core/prenota/sequenza';
import {
  ATTESA_ANTEPRIMA,
  ATTESA_ASSEGNAZIONE,
  TESTI_ANTEPRIMA,
  TESTI_DATA_ORA,
  TESTI_DOMANDA,
  TESTI_INTERMEZZO,
  TESTI_INTRO,
  TESTI_NESSUNA_DISPONIBILITA,
  TESTI_NUTRIZIONISTA,
  TESTI_SCADUTO,
  TRANSIZIONI_PRENOTA,
  type TitoloAccentato,
} from '@/core/prenota/testi';
import { TESTI_NESSUN_ORARIO } from '@/core/prenotazione/conferma';
import type { OrarioDisponibile } from '@/core/prenotazione/orari';
import { CampoPassword } from '@/ui/CampoPassword';
import { CaricamentoConTesto } from '@/ui/CaricamentoConTesto';
import { CampoTesto } from '@/ui/CampoTesto';
import { Icona } from '@/ui/icone';
import { IconaPercorso } from '@/ui/icone/svg/IconaPercorso';
import { Intestazione } from '@/ui/Intestazione';
import { Messaggio } from '@/ui/Messaggio';
import { Opzione } from '@/ui/Opzione';
import { AvanzamentoQuestionario, BarraTempo, IndicatorePassi } from '@/ui/prenota/Avanzamento';
import { Consenso } from '@/ui/prenota/Consenso';
import { Recensione } from '@/ui/prenota/Recensione';
import { Risposta } from '@/ui/prenota/Risposta';
import { ServeAiuto } from '@/ui/prenota/ServeAiuto';
import { NotaAnticipo, SelettoreOrari } from '@/ui/prenotazione/SelettoreOrari';
import { Pulsante } from '@/ui/Pulsante';
import { useRiduciMovimento } from '@/ui/riduciMovimento';
import { Pagina } from '@/ui/schermate/Pagina';
import { TitoloAccento } from '@/ui/schermate/TitoloAccento';
import { PROPRIETA_SCORRIMENTO } from '@/ui/scorrimento';
import { Separatore } from '@/ui/Separatore';
import { FornitoreCampi, useScorrimentoConTastiera } from '@/ui/tastiera';
import { LIMITE_INGRANDIMENTO_TESTO, Testo } from '@/ui/Testo';
import { colori, margine, raggio, spazio, testi } from '@/ui/theme';

export type AzioniPrenota = {
  /** Freccia dell'introduzione e "Hai già un account? Accedi": si torna al login. */
  onEsci: () => void;
  onInizia: () => void;
  onTocca: (chiave: string) => void;
  onAvanti: () => void;
  onIndietro: () => void;
  onContinua: () => void;
  onScopriNutrizionista: () => void;
  onScegliDataEOra: () => void;
  onScheda: (indice: number) => void;
  onOrario: (orario: OrarioDisponibile) => void;
  onRiprovaOrari: () => void;
  onConfermaOrario: () => void;
  onRicomincia: () => void;
  /** Modulo dell'account (Prenota · 12). */
  onCampo: (nome: CampoAccount, valore: string) => void;
  onConsenso: (accettato: boolean) => void;
  onCreaAccount: () => void;
  /** Email già registrata (Prenota · 13): "Accedi alla tua area personale" porta al login con l'email compilata. */
  onAccediEsistente: () => void;
  onTermini: () => void;
  onPrivacy: () => void;
  /** "Invia di nuovo l'email" (Prenota · 14). */
  onReinvia: () => void;
  /** "Serve aiuto?" e "Scrivici su WhatsApp". */
  onWhatsApp: () => void;
};

export type SchermataPrenotaProps = {
  stato: StatoPrenota;
  azioni: AzioniPrenota;
  /** Pagina di sviluppo: schermate di attesa ferme su una frase e su un punto della barra, per i confronti con Figma. */
  attesaFerma?: { frase?: number; quasi?: boolean; barra?: number };
  sovrapposti?: ReactNode;
};

/**
 * Prenotazione in app · questionario della prima consulenza (Figma, sezione "12 · Nuova journey · Ingresso e
 * prenotazione" 1040:8735: Prenota · 2 … 16). Una schermata per ogni fase del flusso
 * (src/core/prenota/flusso.ts), sola presentazione. Struttura comune: fondo sfondo/pagina, "Serve aiuto?" in alto a
 * destra (px 20, py 8), sotto la barra di avanzamento (pt 16) o le tre tacche (pt 8) fisse, corpo scorrevole (pt 24,
 * px 20, gap 24) e "Azioni" fisse in fondo (pt 12, pb 8, px 20, gap 4) con il pulsante principale e "Indietro" sotto.
 */
export function SchermataPrenota({ stato, azioni, attesaFerma, sovrapposti }: SchermataPrenotaProps) {
  const riduci = useRiduciMovimento();
  // Scorrimento tra i tre passi finali: al cambio di passo lo stato di prima resta per il tempo dello scorrimento, così la
  // pagina che esce continua a mostrare ciò che mostrava (stato "di prima" tenuto come informazione del render precedente).
  const [memoria, setMemoria] = useState<{ stato: StatoPrenota; uscente: StatoPrenota | null; avanti: boolean }>({ stato, uscente: null, avanti: true });
  if (memoria.stato !== stato) {
    const da = passoFinale(memoria.stato.fase);
    const a = passoFinale(stato.fase);
    if (da !== null && a !== null && da !== a && !riduci) setMemoria({ stato, uscente: memoria.stato, avanti: a > da });
    else setMemoria({ stato, uscente: a !== null && memoria.uscente && passoFinale(memoria.uscente.fase) !== a ? memoria.uscente : null, avanti: memoria.avanti });
  }
  const uscente = memoria.uscente;
  useEffect(() => {
    if (!uscente) return undefined;
    const timer = setTimeout(() => setMemoria((m) => (m.uscente === uscente ? { ...m, uscente: null } : m)), TRANSIZIONI_PRENOTA.scorrimentoMs + TRANSIZIONI_PRENOTA.margineScorrimentoMs);
    return () => clearTimeout(timer);
  }, [uscente]);
  return (
    <Riduci.Provider value={riduci}>
      <Fase stato={stato} uscente={uscente} avanti={memoria.avanti} azioni={azioni} attesaFerma={attesaFerma} sovrapposti={sovrapposti} />
    </Riduci.Provider>
  );
}

function Fase({ stato, uscente, avanti, azioni, attesaFerma, sovrapposti }: SchermataPrenotaProps & { uscente: StatoPrenota | null; avanti: boolean }) {
  const { fase } = stato;
  switch (fase.tipo) {
    case 'introduzione':
      return <Introduzione fase={fase} azioni={azioni} sovrapposti={sovrapposti} />;
    case 'domanda':
    case 'intermezzo':
      return <Questionario fase={fase} stato={stato} azioni={azioni} sovrapposti={sovrapposti} />;
    case 'attesaAnteprima':
      return <AttesaAnteprima azioni={azioni} ferma={attesaFerma} sovrapposti={sovrapposti} />;
    case 'attesaAssegnazione':
      return (
        <Struttura azioni={azioni} sovrapposti={sovrapposti} scorrevole={false}>
          <View style={stili.attesa} accessibilityRole="progressbar" accessibilityLiveRegion="polite">
            <View style={stili.fraseAttesa}>
              <Titolo titolo={ATTESA_ASSEGNAZIONE.frase} centrato />
            </View>
            <View style={stili.barraTempo}>
              <BarraTempo stimaMs={ATTESA_ASSEGNAZIONE.stimaMs} ferma={attesaFerma?.barra} />
            </View>
          </View>
        </Struttura>
      );
    case 'anteprima':
      return (
        <Struttura azioni={azioni} sovrapposti={sovrapposti} spaziatura={spazio[12]} piede={<Azioni principale={{ etichetta: TESTI_ANTEPRIMA.azione, onPress: azioni.onScopriNutrizionista }} />}>
          <Salita>
            <ElencoAnteprima titolo={TESTI_ANTEPRIMA.titoloSupporto} frasi={fase.supporto} />
          </Salita>
          <Salita ritardata>
            <ElencoAnteprima titolo={TESTI_ANTEPRIMA.titoloPiano} frasi={fase.piano} />
          </Salita>
          <Salita ritardata>
            <View style={[stili.card, stili.rigaIcona]}>
              <Icona misura={20} nome="Obiettivi" />
              <Testo stile="etichetta" style={stili.cresce}>
                {TESTI_ANTEPRIMA.obiettivi}
              </Testo>
            </View>
          </Salita>
        </Struttura>
      );
    case 'nutrizionista':
    case 'dataOra':
    case 'account':
      return <PassiFinali stato={stato} uscente={uscente} avanti={avanti} azioni={azioni} sovrapposti={sovrapposti} />;
    case 'controllaEmail':
      return <ControllaEmail fase={fase} azioni={azioni} sovrapposti={sovrapposti} />;
    case 'entrato':
      // Accesso riuscito: chi usa la schermata porta subito allo smistamento.
      return <Pagina>{null}</Pagina>;
    case 'nessunaDisponibilita':
      // Prenota · 15 (1042:9304): "Torna all'accesso" (1105:10018) riporta al login senza cancellare il percorso salvato.
      return (
        <Struttura
          azioni={azioni}
          sovrapposti={sovrapposti}
          dissolvenza="nessunaDisponibilita"
          piede={<Azioni principale={{ etichetta: TESTI_NESSUNA_DISPONIBILITA.azione, onPress: azioni.onWhatsApp }} secondaria={{ etichetta: TESTI_NESSUNA_DISPONIBILITA.accesso, onPress: azioni.onEsci }} />}
        >
          <Titolo titolo={TESTI_NESSUNA_DISPONIBILITA.titolo} />
          <TestoConEvidenza {...TESTI_NESSUNA_DISPONIBILITA.testo} />
        </Struttura>
      );
    case 'scaduto':
      return (
        <Struttura azioni={azioni} sovrapposti={sovrapposti} dissolvenza="scaduto" piede={<Azioni principale={{ etichetta: TESTI_SCADUTO.azione, onPress: azioni.onRicomincia }} />}>
          <Titolo titolo={TESTI_SCADUTO.titolo} />
          <TestoConEvidenza {...TESTI_SCADUTO.testo} />
        </Struttura>
      );
  }
}

// ── Transizioni ──────────────────────────────────────────────────────────────────────────────────────────────────

/** "Riduci movimento" letto una volta in cima alla schermata: le parti che compaiono dopo lo trovano già risolto. */
const Riduci = createContext(false);

/** Dissolvenza d'ingresso del funnel (solo opacità, 0,2 s ease-out); nessuna con "Riduci movimento". */
function Dissolvenza({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const riduci = useContext(Riduci);
  const [opacita] = useState(() => new Animated.Value(riduci ? 1 : 0));
  useEffect(() => {
    Animated.timing(opacita, { toValue: 1, duration: riduci ? 0 : TRANSIZIONI_PRENOTA.dissolvenzaMs, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
  }, [opacita, riduci]);
  return <Animated.View style={[style, { opacity: opacita }]}>{children}</Animated.View>;
}

/**
 * Ingresso delle card dell'anteprima come nel funnel (ob2-rise): opacità e una piccola salita in 300 ms ease-out; la
 * seconda sezione e la card degli obiettivi partono 150 ms dopo. Nessuna con "Riduci movimento".
 */
function Salita({ children, ritardata = false }: { children: ReactNode; ritardata?: boolean }) {
  const riduci = useContext(Riduci);
  const [fase] = useState(() => new Animated.Value(riduci ? 1 : 0));
  useEffect(() => {
    Animated.timing(fase, { toValue: 1, duration: riduci ? 0 : TRANSIZIONI_PRENOTA.salitaMs, delay: riduci || !ritardata ? 0 : TRANSIZIONI_PRENOTA.ritardoSalitaMs, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
  }, [fase, riduci, ritardata]);
  return <Animated.View style={[stili.testoPieno, { opacity: fase, transform: [{ translateY: fase.interpolate({ inputRange: [0, 1], outputRange: [TRANSIZIONI_PRENOTA.salitaPx, 0] }) }] }]}>{children}</Animated.View>;
}

type RuoloStrato = 'fermo' | 'entra' | 'esce';

/**
 * Una pagina dei tre passi finali: scorre in 250 ms ease-out, il contenuto con le sue azioni (le tacche restano ferme).
 * Chi entra parte da fuori schermo (da destra andando avanti, da sinistra tornando indietro); chi esce va dal lato
 * opposto e non riceve tocchi. È la stessa istanza prima e dopo: lo scorrimento del contenuto non si perde.
 */
function Strato({ ruolo, avanti, children }: { ruolo: RuoloStrato; avanti: boolean; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const [x] = useState(() => new Animated.Value(ruolo === 'entra' ? (avanti ? width : -width) : 0));
  useEffect(() => {
    if (ruolo === 'fermo') return;
    Animated.timing(x, { toValue: ruolo === 'entra' ? 0 : avanti ? -width : width, duration: TRANSIZIONI_PRENOTA.scorrimentoMs, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
  }, [ruolo, avanti, width, x]);
  return (
    <Animated.View pointerEvents={ruolo === 'esce' ? 'none' : 'auto'} style={[ruolo === 'esce' ? StyleSheet.absoluteFill : stili.cresce, { transform: [{ translateX: x }] }]}>
      {children}
    </Animated.View>
  );
}

const PASSO_FINALE = { nutrizionista: 1, dataOra: 2, account: 3 } as const;
type FaseFinale = Extract<FasePrenota, { tipo: keyof typeof PASSO_FINALE }>;

function passoFinale(fase: FasePrenota): 1 | 2 | 3 | null {
  return fase.tipo === 'nutrizionista' || fase.tipo === 'dataOra' || fase.tipo === 'account' ? PASSO_FINALE[fase.tipo] : null;
}

/**
 * Prenota · 10 e 11 e il segnaposto dell'account: "Serve aiuto?" e le tre tacche restano fermi, sotto le pagine scorrono
 * di lato. Alla prima comparsa (dall'attesa o dalla ripresa) la pagina entra in dissolvenza, come nel funnel.
 */
function PassiFinali({ stato, uscente, avanti, azioni, sovrapposti }: { stato: StatoPrenota; uscente: StatoPrenota | null; avanti: boolean; azioni: AzioniPrenota; sovrapposti?: ReactNode }) {
  const strati: { stato: StatoPrenota; ruolo: RuoloStrato }[] = uscente && passoFinale(uscente.fase) !== null ? [{ stato: uscente, ruolo: 'esce' }, { stato, ruolo: 'entra' }] : [{ stato, ruolo: 'fermo' }];
  return (
    <Pagina scorrevole={false} sovrapposti={sovrapposti}>
      <View style={stili.aiuto}>
        <ServeAiuto onPress={azioni.onWhatsApp} />
      </View>
      <View style={stili.passi}>
        <IndicatorePassi passo={passoFinale(stato.fase) ?? 1} />
      </View>
      <Dissolvenza style={stili.strati}>
        {strati.map((strato) => (
          <Strato key={strato.stato.fase.tipo} ruolo={strato.ruolo} avanti={avanti}>
            <PaginaFinale stato={strato.stato} azioni={azioni} />
          </Strato>
        ))}
      </Dissolvenza>
    </Pagina>
  );
}

function PaginaFinale({ stato, azioni }: { stato: StatoPrenota; azioni: AzioniPrenota }) {
  const fase = stato.fase as FaseFinale;
  if (fase.tipo === 'nutrizionista') return <PaginaNutrizionista fase={fase} stato={stato} azioni={azioni} />;
  if (fase.tipo === 'dataOra') return <PaginaDataOra fase={fase} azioni={azioni} />;
  return <PaginaAccount fase={fase} azioni={azioni} />;
}

/**
 * Corpo scorrevole e azioni di una pagina dei passi finali (stesse misure della Struttura). Con `conCampi` lo
 * scorrimento segue la regola unica della tastiera (campo a fuoco subito sopra la tastiera, lo scorrimento non la chiude,
 * le azioni restano al loro posto, coperte), come fa la `Pagina`.
 */
function CorpoEAzioni({ children, piede, spazioSotto = spazio[24], conCampi = false, portaInVista = null }: { children: ReactNode; piede: ReactNode; spazioSotto?: number; conCampi?: boolean; portaInVista?: PortaInVista | null }) {
  const stileContenuto = [stili.corpo, { gap: spazio[24], paddingBottom: spazioSotto }];
  if (conCampi) {
    return (
      <CorpoConCampi piede={piede} stileContenuto={stileContenuto} portaInVista={portaInVista}>
        {children}
      </CorpoConCampi>
    );
  }
  return (
    <>
      <ScrollView {...PROPRIETA_SCORRIMENTO} style={stili.cresce} contentContainerStyle={stileContenuto}>
        {children}
      </ScrollView>
      {piede}
    </>
  );
}

/** Etichetta, campo e messaggio d'errore: quanto deve stare in vista sotto la cima del campo richiamato. */
const ALTEZZA_CAMPO_IN_VISTA = 100;

/** Richiesta di portare in vista un punto del contenuto (`y` dall'alto); `volta` cambia a ogni richiesta. */
type PortaInVista = { y: number; volta: number };

function CorpoConCampi({ children, piede, stileContenuto, portaInVista }: { children: ReactNode; piede: ReactNode; stileContenuto: StyleProp<ViewStyle>; portaInVista: PortaInVista | null }) {
  const insets = useSafeAreaInsets();
  const [altezzaPiede, setAltezzaPiede] = useState(0);
  const { riferimento, posizione, onScroll, stileSpazio, contesto } = useScorrimentoConTastiera(altezzaPiede + insets.bottom);
  const riduci = useContext(Riduci);
  const [altezzaVista, setAltezzaVista] = useState(0);
  // Come `scrollIntoView` con "nearest" nel funnel: si scorre solo se il campo non è già in vista, e del minimo.
  useEffect(() => {
    if (!portaInVista || altezzaVista === 0) return;
    const scorso = posizione.value;
    const cima = portaInVista.y - spazio[24];
    const fondo = portaInVista.y + ALTEZZA_CAMPO_IN_VISTA;
    if (cima < scorso) riferimento.current?.scrollTo({ y: Math.max(0, cima), animated: !riduci });
    else if (fondo > scorso + altezzaVista) riferimento.current?.scrollTo({ y: fondo - altezzaVista, animated: !riduci });
    // Solo alla richiesta (`volta`): non quando cambiano le misure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portaInVista?.volta]);
  return (
    <>
      <Reanimated.ScrollView {...PROPRIETA_SCORRIMENTO} ref={riferimento} onScroll={onScroll} scrollEventThrottle={16} onLayout={(e) => setAltezzaVista(e.nativeEvent.layout.height)} style={stili.cresce} contentContainerStyle={stileContenuto} keyboardShouldPersistTaps="handled" keyboardDismissMode="none">
        <FornitoreCampi value={contesto}>{children}</FornitoreCampi>
        <Reanimated.View style={stileSpazio} />
      </Reanimated.ScrollView>
      <View onLayout={(e) => setAltezzaPiede(e.nativeEvent.layout.height)}>{piede}</View>
    </>
  );
}

// ── Prenota · 12, 12.1 e 13 · Crea il tuo account (1042:9043, 1059:9914, 1042:9147) ──────────────────────────────

/**
 * Modulo dell'account: nome e cognome, email, telefono con la nota, password con la nota; nella zona del pulsante il
 * Consenso e "Crea account e prenota", spento finché il consenso non è accettato. Invio passa al campo successivo e
 * dall'ultimo chiude la tastiera. Con l'email già registrata (Prenota · 13) il campo è in errore e il pulsante diventa
 * "Accedi alla tua area personale"; modificando l'email si torna allo stato normale.
 */
function PaginaAccount({ fase, azioni }: { fase: Extract<FasePrenota, { tipo: 'account' }>; azioni: AzioniPrenota }) {
  const email = useRef<ComponentRef<typeof TextInput>>(null);
  const telefono = useRef<ComponentRef<typeof TextInput>>(null);
  const password = useRef<ComponentRef<typeof TextInput>>(null);
  const t = TESTI_ACCOUNT.campi;
  // Come nel funnel: al tocco sul pulsante con errori (o con l'email già registrata) il primo campo in errore torna in
  // vista. Le posizioni dei campi nel contenuto si misurano al layout.
  const [posizioni, setPosizioni] = useState<{ cima: number; campi: Partial<Record<CampoAccount, number>> }>({ cima: 0, campi: {} });
  const misura = (campo: CampoAccount | 'cima') => (e: LayoutChangeEvent) => {
    const y = e.nativeEvent.layout.y;
    setPosizioni((p) => (campo === 'cima' ? (p.cima === y ? p : { ...p, cima: y }) : p.campi[campo] === y ? p : { ...p, campi: { ...p.campi, [campo]: y } }));
  };
  const richiamo = fase.richiamo;
  const yRichiamo = richiamo ? posizioni.cima + (posizioni.campi[richiamo.campo] ?? 0) : 0;
  const portaInVista = useMemo(() => (richiamo ? { y: yRichiamo, volta: richiamo.volta } : null), [richiamo, yRichiamo]);
  return (
    <CorpoEAzioni
      conCampi
      portaInVista={portaInVista}
      piede={
        <View style={[stili.azioni, stili.azioniAccount]}>
          {fase.avviso ? <Messaggio tipo="errore" testo={fase.avviso} /> : null}
          <Consenso accettato={fase.consenso} onCambia={azioni.onConsenso} onTermini={azioni.onTermini} onPrivacy={azioni.onPrivacy} disabilitato={fase.invio} />
          {fase.emailEsistente ? (
            <Pulsante etichetta={TESTI_ACCOUNT.accedi} onPress={azioni.onAccediEsistente} />
          ) : (
            <Pulsante etichetta={TESTI_ACCOUNT.azione} stato={fase.invio ? 'caricamento' : fase.consenso ? 'normale' : 'disabilitato'} onPress={azioni.onCreaAccount} />
          )}
          <Pulsante etichetta={TESTI_ACCOUNT.indietro} livello="terziario" onPress={azioni.onIndietro} style={stili.centrato} />
        </View>
      }
    >
      <Titolo titolo={TESTI_ACCOUNT.titolo} />
      <View style={stili.campi} onLayout={misura('cima')}>
        <View style={stili.testoPieno} onLayout={misura('nome')}>
          <CampoTesto
            etichetta={t.nome.etichetta}
            segnaposto={t.nome.segnaposto}
            valore={fase.campi.nome}
            onChangeText={(v) => azioni.onCampo('nome', v)}
            messaggio={fase.errori.nome}
            disabilitato={fase.invio}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => email.current?.focus()}
          />
        </View>
        <View style={stili.testoPieno} onLayout={misura('email')}>
          <CampoTesto
            inputRef={email}
            etichetta={t.email.etichetta}
            segnaposto={t.email.segnaposto}
            valore={fase.campi.email}
            onChangeText={(v) => azioni.onCampo('email', v)}
            messaggio={fase.errori.email}
            disabilitato={fase.invio}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => telefono.current?.focus()}
          />
        </View>
        <View style={stili.campoConNota} onLayout={misura('telefono')}>
          <CampoTesto
            inputRef={telefono}
            etichetta={t.telefono.etichetta}
            segnaposto={t.telefono.segnaposto}
            valore={fase.campi.telefono}
            onChangeText={(v) => azioni.onCampo('telefono', v)}
            messaggio={fase.errori.telefono}
            disabilitato={fase.invio}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => password.current?.focus()}
          />
          <Testo stile="bodyDetailsCorsivo">{t.telefono.nota}</Testo>
        </View>
        <View style={stili.campoConNota} onLayout={misura('password')}>
          <CampoPassword
            inputRef={password}
            etichetta={t.password.etichetta}
            segnaposto={t.password.segnaposto}
            valore={fase.campi.password}
            onChangeText={(v) => azioni.onCampo('password', v)}
            messaggio={fase.errori.password}
            disabilitato={fase.invio}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
          />
          <Testo stile="bodyDetailsCorsivo">{t.password.nota}</Testo>
        </View>
      </View>
    </CorpoEAzioni>
  );
}

// ── Prenota · 14 · Controlla la tua email (1042:9249) ────────────────────────────────────────────────────────────

/**
 * Dopo la creazione dell'account: l'azione è nella posta. Card promemoria, card del reinvio con il conto alla rovescia
 * di 60 secondi (come nel login) e in fondo "Problemi con l'email? Scrivici su WhatsApp". Nessun "Indietro": al ritorno
 * in primo piano l'app prova da sé ad accedere.
 */
function ControllaEmail({ fase, azioni, sovrapposti }: { fase: Extract<FasePrenota, { tipo: 'controllaEmail' }>; azioni: AzioniPrenota; sovrapposti?: ReactNode }) {
  const t = TESTI_CONTROLLA_EMAIL;
  const [secondi, setSecondi] = useState(() => secondiAlReinvio(fase.reinvioDalle, Date.now()));
  useEffect(() => {
    const aggiorna = () => setSecondi(secondiAlReinvio(fase.reinvioDalle, Date.now()));
    const timer = setInterval(aggiorna, 500);
    return () => clearInterval(timer);
  }, [fase.reinvioDalle]);
  // Prenota · 14.2: mentre l'accesso del rientro automatico è in corso, il caricamento con testo al posto del contenuto.
  if (fase.verifica) {
    return (
      <Pagina sovrapposti={sovrapposti} scorrevole={false}>
        <View style={stili.intestazioneVuota} />
        <CaricamentoConTesto titolo={t.accessoInCorso} />
      </Pagina>
    );
  }
  return (
    <Struttura
      azioni={azioni}
      sovrapposti={sovrapposti}
      dissolvenza="controllaEmail"
      piede={
        <Pressable onPress={azioni.onWhatsApp} accessibilityRole="link" style={stili.problemi}>
          <Testo stile="bodyDetails" style={stili.testoCentrato}>
            {t.problemi.prima}
            <Text style={testi.etichettaPiccola} maxFontSizeMultiplier={LIMITE_INGRANDIMENTO_TESTO}>
              {t.problemi.evidenza}
            </Text>
          </Testo>
        </Pressable>
      }
    >
      <Titolo titolo={t.titolo} />
      <TestoConEvidenza prima={t.testo.prima} evidenza={fase.email} dopo={t.testo.dopo} />
      <View style={stili.cardEmail}>
        <View style={[stili.card, stili.cardPromemoria]}>
          {t.promemoria.map((riga) => (
            <View key={riga.evidenza} style={stili.rigaPromemoria}>
              <Icona misura={20} nome={riga.icona} />
              {riga.evidenzaPrima ? <TestoConEvidenza prima="" evidenza={riga.evidenza} dopo={riga.testo} /> : <TestoConEvidenza prima={riga.testo} evidenza={riga.evidenza} dopo="" />}
            </View>
          ))}
        </View>
        <View style={[stili.card, stili.cardReinvio]}>
          <Testo stile="etichetta">{t.domandaReinvio}</Testo>
          {/* Esito del reinvio sotto la domanda (Prenota · 14.1, 1113:10341); i due errori non sono disegnati. */}
          {fase.esitoReinvio === 'inviata' ? (
            <TestoConEvidenza prima={t.inviata.prima} evidenza={fase.email} dopo={t.inviata.dopo} />
          ) : fase.esitoReinvio ? (
            <Testo stile="body" colore={colori.testo.errore}>
              {fase.esitoReinvio === 'troppi' ? t.troppi : t.errore}
            </Testo>
          ) : null}
          {secondi > 0 ? (
            <Pulsante etichetta={t.reinviaTra(secondi)} livello="secondario" stato="disabilitato" />
          ) : (
            <Pulsante etichetta={t.reinvia} livello="secondario" stato={fase.reinvio ? 'caricamento' : 'normale'} onPress={azioni.onReinvia} />
          )}
        </View>
      </View>
    </Struttura>
  );
}

// ── Struttura comune ─────────────────────────────────────────────────────────────────────────────────────────────

type StrutturaProps = {
  azioni: AzioniPrenota;
  children: ReactNode;
  /** Barra di avanzamento, fissa sotto "Serve aiuto?" a tutta larghezza con 16 sopra (Avanzamento, 1040:8925). */
  testata?: ReactNode;
  piede?: ReactNode;
  /** Corpo con gli elementi centrati (intermezzo). */
  centrato?: boolean;
  spaziatura?: number;
  /** Spazio in fondo al corpo scorrevole (24; 40 nella pagina della nutrizionista, 1041:9057). */
  spazioSotto?: number;
  scorrevole?: boolean;
  /** Il corpo entra in dissolvenza (pagine d'errore, come nel funnel). */
  dissolvenza?: string;
  /** Il corpo riparte dall'alto a ogni cambio di questa chiave (domande e intermezzo: nessuna animazione, come nel funnel). */
  chiaveCorpo?: string;
  sovrapposti?: ReactNode;
};

function Struttura({ azioni, children, testata, piede, centrato = false, spaziatura = spazio[24], spazioSotto = spazio[24], scorrevole = true, dissolvenza, chiaveCorpo, sovrapposti }: StrutturaProps) {
  const corpo = (
    <ScrollView key={chiaveCorpo} {...PROPRIETA_SCORRIMENTO} style={stili.cresce} contentContainerStyle={[stili.corpo, { gap: spaziatura, paddingBottom: spazioSotto }, centrato && stili.corpoCentrato]}>
      {children}
    </ScrollView>
  );
  return (
    <Pagina scorrevole={false} piede={piede} sovrapposti={sovrapposti}>
      <View style={stili.aiuto}>
        <ServeAiuto onPress={azioni.onWhatsApp} />
      </View>
      {testata ? <View style={stili.avanzamento}>{testata}</View> : null}
      {!scorrevole ? (
        <View style={stili.cresce}>{children}</View>
      ) : dissolvenza ? (
        <Dissolvenza key={dissolvenza} style={stili.cresce}>
          {corpo}
        </Dissolvenza>
      ) : (
        corpo
      )}
    </Pagina>
  );
}

function Azioni({ principale, indietro, secondaria, sopra }: { principale?: { etichetta: string; onPress: () => void; stato?: 'normale' | 'disabilitato' | 'caricamento' }; indietro?: () => void; secondaria?: { etichetta: string; onPress: () => void }; sopra?: ReactNode }) {
  return (
    <View style={stili.azioni}>
      {sopra}
      {principale ? <Pulsante etichetta={principale.etichetta} stato={principale.stato ?? 'normale'} onPress={principale.onPress} /> : null}
      {indietro ? <Pulsante etichetta={TESTI_DOMANDA.indietro} livello="terziario" onPress={indietro} style={stili.centrato} /> : null}
      {secondaria ? <Pulsante etichetta={secondaria.etichetta} livello="terziario" onPress={secondaria.onPress} style={stili.centrato} /> : null}
    </View>
  );
}

function Titolo({ titolo, centrato = false }: { titolo: TitoloAccentato; centrato?: boolean }) {
  return <TitoloAccento prima={titolo.prima} accento={titolo.accento} dopo={titolo.dopo} allineamento={centrato ? 'centro' : 'sinistra'} />;
}

/** Testo Body con una parte in Etichetta (SemiBold). */
function TestoConEvidenza({ prima, evidenza, dopo, centrato = false }: { prima: string; evidenza: string; dopo: string; centrato?: boolean }) {
  return (
    <Testo stile="body" style={centrato ? stili.testoCentrato : stili.testoPieno}>
      {prima}
      <Text style={testi.etichetta} maxFontSizeMultiplier={LIMITE_INGRANDIMENTO_TESTO}>
        {evidenza}
      </Text>
      {dopo}
    </Testo>
  );
}

// ── Prenota · 2 · Introduzione (1040:8767) ───────────────────────────────────────────────────────────────────────

const FOTO_INTRO = [
  require('../../../assets/prenota/intro-nutrizionista-1.png'),
  require('../../../assets/prenota/intro-nutrizionista-2.png'),
  require('../../../assets/prenota/intro-nutrizionista-3.png'),
  require('../../../assets/prenota/intro-nutrizionista-4.png'),
];
const FOTO = 24;
const SOVRAPPOSIZIONE_FOTO = 10;

function Introduzione({ fase, azioni, sovrapposti }: { fase: Extract<FasePrenota, { tipo: 'introduzione' }>; azioni: AzioniPrenota; sovrapposti?: ReactNode }) {
  return (
    <Pagina
      sovrapposti={sovrapposti}
      piede={
        <View style={stili.azioni}>
          {fase.errore ? <Messaggio tipo="errore" testo={TESTI_INTRO.errore} /> : null}
          <Pulsante etichetta={TESTI_INTRO.inizia} stato={fase.avvio ? 'caricamento' : 'normale'} onPress={azioni.onInizia} />
          <Pulsante etichetta={TESTI_INTRO.accedi} livello="terziario" onPress={azioni.onEsci} style={stili.centrato} />
        </View>
      }
    >
      <View style={stili.intestazione}>
        <Intestazione mostraTitolo={false} contesto="accesso" onIndietro={azioni.onEsci} />
      </View>
      <View style={[stili.corpo, { gap: spazio[24] }]}>
        <View style={stili.gruppoIntro}>
          <TitoloAccento prima={TESTI_INTRO.titolo.prima} accento={TESTI_INTRO.titolo.accento} contesto="accesso" allineamento="centro" />
          <Testo stile="body" style={stili.testoCentrato}>
            {TESTI_INTRO.sottotitolo}
          </Testo>
        </View>
        <View style={stili.cardIntro}>
          {TESTI_INTRO.card.map((card) => (
            <View key={card.titolo} style={[stili.card, stili.cardStretta]}>
              <View style={stili.testaCard}>
                <Testo stile="etichetta" accessibilityRole="header">
                  {card.titolo}
                </Testo>
                {card.immagine === 'percorso' ? (
                  <IconaPercorso />
                ) : card.immagine === 'calendario' ? (
                  <Icona misura={20} nome="Calendario" colore={colori.azione.primaria} />
                ) : (
                  <View style={stili.fotoIntro} accessible={false} importantForAccessibility="no-hide-descendants">
                    {FOTO_INTRO.map((foto, i) => (
                      <Image key={i} source={foto} style={[stili.fotoTonda, i > 0 && stili.fotoSovrapposta]} contentFit="cover" />
                    ))}
                  </View>
                )}
              </View>
              <Testo stile="body">{card.testo}</Testo>
            </View>
          ))}
        </View>
      </View>
    </Pagina>
  );
}

// ── Prenota · 3, 4, 6 · Domande (1040:8832, 1040:8888, 1040:8994) ────────────────────────────────────────────────

/** Domande e intermezzo nella stessa struttura: la barra resta montata e scorre al nuovo valore; il corpo cambia senza animazione, come nel funnel. */
function Questionario({ fase, stato, azioni, sovrapposti }: { fase: Extract<FasePrenota, { tipo: 'domanda' | 'intermezzo' }>; stato: StatoPrenota; azioni: AzioniPrenota; sovrapposti?: ReactNode }) {
  const a = avanzamento(fase.passo, stato.risposte);
  const testata = a && <AvanzamentoQuestionario valore={a.valore} totale={a.totale} />;
  if (fase.tipo === 'intermezzo') {
    // Prenota · 5 · Intermezzo (1040:8948)
    return (
      <Struttura azioni={azioni} sovrapposti={sovrapposti} testata={testata} centrato chiaveCorpo="intermezzo" piede={<Azioni principale={{ etichetta: TESTI_INTERMEZZO.continua, onPress: azioni.onContinua }} indietro={azioni.onIndietro} />}>
        <Titolo titolo={TESTI_INTERMEZZO.titolo} centrato />
        <Recensione />
        <TestoConEvidenza {...TESTI_INTERMEZZO.testo} centrato />
      </Struttura>
    );
  }
  const domanda = domandaPerId(fase.passo);
  const valida = selezioneValida(domanda, fase.selezione);
  return (
    <Struttura
      azioni={azioni}
      sovrapposti={sovrapposti}
      testata={testata}
      chiaveCorpo={fase.passo}
      piede={
        <Azioni
          sopra={fase.errore ? <Messaggio tipo="errore" testo={TESTI_DOMANDA.errore} /> : null}
          principale={{ etichetta: domanda.etichettaAvanti ?? TESTI_DOMANDA.avanti, stato: fase.salvataggio ? 'caricamento' : valida ? 'normale' : 'disabilitato', onPress: azioni.onAvanti }}
          indietro={azioni.onIndietro}
        />
      }
    >
      <View style={stili.domanda}>
        <Testo stile="heading" accessibilityRole="header">
          {domanda.titolo}
        </Testo>
        {domanda.sottotitolo ? (
          <Testo stile="bodyDetails" colore={colori.testo.secondario}>
            {domanda.sottotitolo}
          </Testo>
        ) : null}
      </View>
      <View style={stili.opzioni} accessibilityRole={domanda.tipo === 'singola' ? 'radiogroup' : undefined}>
        {opzioniVisibili(domanda, stato.risposte).map((opzione) => (
          <Risposta key={opzione.chiave} etichetta={opzione.etichetta} multipla={domanda.tipo === 'multipla'} selezionata={fase.selezione.includes(opzione.chiave)} disabilitata={rispostaOltreIlMassimo(domanda, fase.selezione, opzione.chiave)} onPress={() => azioni.onTocca(opzione.chiave)} />
        ))}
      </View>
    </Struttura>
  );
}

// ── Prenota · 7 · Attesa dell'anteprima (1041:8908) ──────────────────────────────────────────────────────────────

/** Frasi a rotazione con dissolvenza e riga fissa che dopo 12 s diventa "Ci siamo quasi..", con i tempi del funnel. */
function AttesaAnteprima({ azioni, ferma, sovrapposti }: { azioni: AzioniPrenota; ferma?: SchermataPrenotaProps['attesaFerma']; sovrapposti?: ReactNode }) {
  const riduci = useContext(Riduci);
  const [indice, setIndice] = useState(ferma?.frase ?? 0);
  const [quasi, setQuasi] = useState(ferma?.quasi ?? false);
  const [opacitaFrase] = useState(() => new Animated.Value(1));
  const [opacitaRiga] = useState(() => new Animated.Value(1));
  const fermo = ferma !== undefined;
  useEffect(() => {
    if (fermo) return undefined;
    const durata = riduci ? 0 : ATTESA_ANTEPRIMA.dissolvenzaMs;
    const cambia = (opacita: Animated.Value, aggiorna: () => void) =>
      Animated.timing(opacita, { toValue: 0, duration: durata, useNativeDriver: true }).start(() => {
        aggiorna();
        Animated.timing(opacita, { toValue: 1, duration: durata, useNativeDriver: true }).start();
      });
    const rotazione = setInterval(() => cambia(opacitaFrase, () => setIndice((i) => (i + 1) % ATTESA_ANTEPRIMA.frasi.length)), ATTESA_ANTEPRIMA.rotazioneMs);
    const quasiTimer = setTimeout(() => cambia(opacitaRiga, () => setQuasi(true)), ATTESA_ANTEPRIMA.quasiDopoMs);
    return () => {
      clearInterval(rotazione);
      clearTimeout(quasiTimer);
    };
  }, [fermo, riduci, opacitaFrase, opacitaRiga]);
  const frase = ATTESA_ANTEPRIMA.frasi[indice] ?? ATTESA_ANTEPRIMA.frasi[0]!;
  return (
    <Struttura azioni={azioni} sovrapposti={sovrapposti} scorrevole={false}>
      <View style={stili.attesa} accessibilityRole="progressbar" accessibilityLiveRegion="polite">
        <Animated.View style={[stili.fraseAttesa, { opacity: opacitaFrase }]}>
          <Titolo titolo={frase} centrato />
        </Animated.View>
        <View style={stili.barraTempo}>
          <BarraTempo stimaMs={ATTESA_ANTEPRIMA.stimaMs} ferma={ferma?.barra} />
        </View>
      </View>
      <Animated.View style={[stili.rigaFissa, { opacity: opacitaRiga }]}>
        <TestoConEvidenza {...(quasi ? ATTESA_ANTEPRIMA.rigaQuasi : ATTESA_ANTEPRIMA.rigaFissa)} centrato />
      </Animated.View>
    </Struttura>
  );
}

// ── Prenota · 8 · Anteprima (1041:8945) ──────────────────────────────────────────────────────────────────────────

function ElencoAnteprima({ titolo, frasi }: { titolo: string; frasi: string[] }) {
  return (
    <View style={stili.sezioneAnteprima}>
      <Testo stile="heading" accessibilityRole="header">
        {titolo}
      </Testo>
      <View style={[stili.card, stili.puntiElenco]}>
        {frasi.map((frase) => (
          <View key={frase} style={stili.rigaIcona}>
            <Icona misura={20} nome="Punto elenco" />
            <Testo stile="body" style={stili.cresce}>
              {frase}
            </Testo>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── Prenota · 10 · La tua nutrizionista (1041:9053) ──────────────────────────────────────────────────────────────

const FOTO_NUTRIZIONISTA = { larghezza: 132, altezza: 164 };

function PaginaNutrizionista({ fase, stato, azioni }: { fase: Extract<FasePrenota, { tipo: 'nutrizionista' }>; stato: StatoPrenota; azioni: AzioniPrenota }) {
  const profilo = profiloMostrato(fase.nutrizionista, stato.risposte);
  return (
    <CorpoEAzioni spazioSotto={spazio[40]} piede={<Azioni principale={{ etichetta: TESTI_NUTRIZIONISTA.azione, onPress: azioni.onScegliDataEOra }} indietro={azioni.onIndietro} />}>
      <Titolo titolo={TESTI_NUTRIZIONISTA.titolo} />
      <View style={stili.testataProfilo}>
        <View style={stili.fotoProfilo}>{profilo.foto ? <Image source={{ uri: profilo.foto }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={profilo.foto} accessible={false} /> : null}</View>
        <View style={stili.identita}>
          <View style={stili.nomeEQualifica}>
            <Testo stile="heading">{profilo.nome}</Testo>
            <Testo stile="bodyDetails">{profilo.qualifica}</Testo>
          </View>
          {profilo.numeroAlbo ? (
            <View style={stili.albo}>
              <Testo stile="bodyDetails">{profilo.numeroAlbo}</Testo>
              <Testo stile="caption">{TESTI_NUTRIZIONISTA.notaAlbo}</Testo>
            </View>
          ) : null}
        </View>
      </View>
      <View style={stili.cardProfilo}>
        {profilo.badge.length > 0 ? (
          <View style={[stili.card, stili.cardLarga]}>
            <View style={stili.domanda}>
              <Testo stile="heading" accessibilityRole="header">
                {TESTI_NUTRIZIONISTA.competenze}
              </Testo>
              <Testo stile="bodyDetailsCorsivo">{TESTI_NUTRIZIONISTA.percheAdatta}</Testo>
            </View>
            <View style={stili.badge}>
              {profilo.badge.map((etichetta) => (
                <Opzione key={etichetta} etichetta={etichetta} selezionata={false} fondo="campo" allineamento="sinistra" disabilitato />
              ))}
            </View>
          </View>
        ) : null}
        <View style={[stili.card, stili.cardLarga]}>
          <Testo stile="heading" accessibilityRole="header">
            {TESTI_NUTRIZIONISTA.chiSono}
          </Testo>
          <Testo stile="body">{profilo.chiSono}</Testo>
        </View>
        <View style={[stili.card, stili.cardLarga]}>
          <Testo stile="heading" accessibilityRole="header">
            {TESTI_NUTRIZIONISTA.certificazioni}
          </Testo>
          <View style={stili.testoPieno}>
            {profilo.certificazioni.map((certificazione, i) => (
              <View key={certificazione} style={stili.testoPieno}>
                {i > 0 ? <Separatore /> : null}
                <View style={stili.certificazione}>
                  <Icona misura={20} nome="Certificazione" />
                  <Testo stile="body" style={stili.cresce}>
                    {certificazione}
                  </Testo>
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    </CorpoEAzioni>
  );
}

// ── Prenota · 11 · Data e ora (1041:9162) ────────────────────────────────────────────────────────────────────────

function PaginaDataOra({ fase, azioni }: { fase: Extract<FasePrenota, { tipo: 'dataOra' }>; azioni: AzioniPrenota }) {
  const nessunOrario = fase.orari.tipo === 'pronto' && fase.orari.orari.length === 0;
  const errore = fase.errore === 'nonDisponibile' ? TESTI_DATA_ORA.nonDisponibile : fase.errore === 'generico' ? TESTI_DATA_ORA.errore : null;
  return (
    <CorpoEAzioni
      piede={
        <Azioni
          sopra={errore ? <Messaggio tipo="errore" testo={errore} /> : null}
          principale={{ etichetta: TESTI_DATA_ORA.continua, stato: fase.invio ? 'caricamento' : fase.scelta && fase.orari.tipo === 'pronto' ? 'normale' : 'disabilitato', onPress: azioni.onConfermaOrario }}
          indietro={azioni.onIndietro}
        />
      }
    >
      <View style={stili.gruppoTitolo}>
        <Titolo titolo={TESTI_DATA_ORA.titolo} />
        <Testo stile="body" style={stili.sottotitoloDataOra}>
          {TESTI_DATA_ORA.sottotitolo.prima}
          <Text style={testi.citazione} maxFontSizeMultiplier={LIMITE_INGRANDIMENTO_TESTO}>
            {TESTI_DATA_ORA.sottotitolo.corsivo}
          </Text>
        </Testo>
      </View>
      <View style={[stili.card, stili.dettagli]}>
        <Testo stile="heading" accessibilityRole="header">
          {TESTI_DATA_ORA.dettagli}
        </Testo>
        {TESTI_DATA_ORA.righe.map((riga) => (
          <View key={riga.testo} style={[stili.rigaIcona, stili.rigaDettaglio]}>
            <Icona misura={20} nome={riga.icona} />
            <Testo stile="body" style={stili.cresce}>
              {riga.testo}
            </Testo>
          </View>
        ))}
      </View>
      {nessunOrario ? (
        <Messaggio tipo="info" testo={TESTI_NESSUN_ORARIO.avviso} />
      ) : (
        <SelettoreOrari orari={fase.orari} scheda={fase.scheda} scelta={fase.scelta} onScheda={azioni.onScheda} onOrario={azioni.onOrario} onRiprova={azioni.onRiprovaOrari} testoErrore={TESTI_DATA_ORA.erroreOrari} />
      )}
      <NotaAnticipo />
    </CorpoEAzioni>
  );
}

const stili = StyleSheet.create({
  cresce: { flex: 1 },
  centrato: { alignSelf: 'center' },
  testoPieno: { alignSelf: 'stretch' },
  testoCentrato: { alignSelf: 'stretch', textAlign: 'center' },
  aiuto: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: margine.pagina, paddingVertical: spazio[8] },
  avanzamento: { paddingTop: spazio[16], paddingHorizontal: margine.pagina },
  // Passi (1047:9882): 8 sopra e 8 sotto le tre tacche.
  passi: { paddingVertical: spazio[8], alignItems: 'center' },
  strati: { flex: 1, overflow: 'hidden' },
  intestazione: { paddingTop: spazio[12], paddingHorizontal: margine.pagina },
  corpo: { flexGrow: 1, paddingTop: spazio[24], paddingBottom: spazio[24], paddingHorizontal: margine.pagina, alignItems: 'flex-start' },
  corpoCentrato: { alignItems: 'center' },
  azioni: { alignItems: 'center', gap: spazio[4], paddingTop: spazio[12], paddingBottom: spazio[8], paddingHorizontal: margine.pagina },
  // Introduzione
  gruppoIntro: { alignSelf: 'stretch', gap: spazio[8] },
  cardIntro: { alignSelf: 'stretch', gap: spazio[12] },
  card: { alignSelf: 'stretch', backgroundColor: colori.sfondo.card, borderRadius: raggio.card, padding: spazio[20] },
  cardStretta: { gap: spazio[8] },
  testaCard: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fotoIntro: { flexDirection: 'row' },
  fotoTonda: { width: FOTO, height: FOTO, borderRadius: FOTO / 2 },
  fotoSovrapposta: { marginLeft: -SOVRAPPOSIZIONE_FOTO },
  // Domande
  domanda: { alignSelf: 'stretch', gap: spazio[4] },
  opzioni: { alignSelf: 'stretch', gap: spazio[8] },
  // Attese
  attesa: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spazio[16], paddingTop: spazio[24], paddingHorizontal: margine.pagina },
  // Due righe di H1 sempre riservate, testo in basso: la barra sotto non si sposta quando la frase cambia lunghezza.
  fraseAttesa: { alignSelf: 'stretch', minHeight: testi.h1.lineHeight * 2, justifyContent: 'flex-end' },
  barraTempo: { alignSelf: 'stretch', paddingTop: spazio[8] },
  rigaFissa: { paddingBottom: spazio[24], paddingHorizontal: margine.pagina },
  // Anteprima
  sezioneAnteprima: { alignSelf: 'stretch', gap: spazio[12] },
  puntiElenco: { gap: spazio[16] },
  rigaIcona: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spazio[12] },
  // La tua nutrizionista
  testataProfilo: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'stretch', gap: spazio[16] },
  fotoProfilo: { width: FOTO_NUTRIZIONISTA.larghezza, height: FOTO_NUTRIZIONISTA.altezza, borderRadius: raggio.foto, overflow: 'hidden', backgroundColor: colori.sfondo.campo },
  identita: { flex: 1, justifyContent: 'space-between' },
  nomeEQualifica: { gap: spazio[4] },
  albo: { gap: spazio[4], paddingTop: spazio[16] },
  cardProfilo: { alignSelf: 'stretch', gap: spazio[12] },
  cardLarga: { padding: spazio[32], gap: spazio[12] },
  badge: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: spazio[8] },
  certificazione: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spazio[10], paddingVertical: spazio[14] },
  // Account e Controlla la tua email
  azioniAccount: { gap: spazio[8] },
  campi: { alignSelf: 'stretch', gap: spazio[16] },
  campoConNota: { alignSelf: 'stretch', gap: spazio[4] },
  // Intestazione vuota di Prenota · 14.2 (1113:10345): 36, come lo spazio della freccia nelle schermate di Racconta.
  intestazioneVuota: { height: spazio[36] },
  problemi: { paddingTop: spazio[12], paddingBottom: spazio[16], paddingHorizontal: margine.pagina },
  cardEmail: { alignSelf: 'stretch', gap: spazio[12] },
  cardPromemoria: { padding: spazio[24], gap: spazio[24] },
  rigaPromemoria: { alignSelf: 'stretch', gap: spazio[8] },
  cardReinvio: { padding: spazio[24], gap: spazio[16] },
  // Data e ora
  gruppoTitolo: { alignSelf: 'stretch', gap: spazio[8] },
  // In Figma (1047:9906) la seconda riga del sottotitolo è tutta in corsivo e prende la sua interlinea (20,8): il
  // paragrafo è alto 43. Qui ogni riga prende l'interlinea del Body (22,4): il margine negativo toglie la differenza,
  // così la card e ciò che segue stanno dove li mette il disegno.
  sottotitoloDataOra: { marginBottom: Math.round(testi.body.lineHeight + testi.citazione.lineHeight) - 2 * testi.body.lineHeight },
  // Righe della card alte 22 come in Figma (1047:9908): il Body ha interlinea 22,4, che il disegno arrotonda.
  rigaDettaglio: { marginBottom: Math.round(testi.body.lineHeight) - testi.body.lineHeight },
  dettagli: { gap: spazio[12] },
});

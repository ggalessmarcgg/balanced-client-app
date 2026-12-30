import { useMemo, useState, type ReactNode } from 'react';
import { PanResponder, PixelRatio, StyleSheet, View } from 'react-native';

import type { AndamentoSettimana } from '@/core/diario/andamento';
import type { DiarioLocale } from '@/core/diario/bozza';
import { etichettaData } from '@/core/diario/data';
import { BLOCCHI, haContenuto, TITOLI_BLOCCHI, type Blocco, type Diario, type Pasto } from '@/core/diario/modello';
import type { GiornoSettimana } from '@/core/diario/settimana';
import { messaggioCard, type Percorso } from '@/core/percorso/percorso';
import { TESTO_TUTORIAL_DIARIO, type TutorialOggi } from '@/core/diario/tutorialOggi';
import type { StatoPannello } from '@/servizi/usePannelloGiornata';
import { AvvisoConnessione } from '@/ui/AvvisoConnessione';
import { BarraSuperiore } from '@/ui/BarraSuperiore';
import type { VoceNavigazione } from '@/ui/BarraNavigazione';
import { BloccoCommento, BloccoPasti, BloccoSport, BloccoValori } from '@/ui/diario/Blocchi';
import { SezioneAndamento } from '@/ui/diario/CardAndamento';
import { CardDiario, ComandiDiario, SalutoDiario } from '@/ui/diario/CardDiario';
import { CardSettimana } from '@/ui/diario/CardSettimana';
import { IndicatoreAvanzamento } from '@/ui/diario/IndicatoreAvanzamento';
import { LegendaGiornate, spazioSottoPerLegenda } from '@/ui/diario/LegendaGiornate';
import { PannelloGiornata } from '@/ui/diario/PannelloGiornata';
import { PannelloRipresa, type PannelloRipresaProps } from '@/ui/diario/PannelloRipresa';
import { PromemoriaConsulenza, type PromemoriaConsulenzaProps } from '@/ui/diario/PromemoriaConsulenza';
import { PulsanteTondo } from '@/ui/diario/PulsanteTondo';
import { TransizioneBlocco } from '@/ui/diario/TransizioneBlocco';
import { Icona } from '@/ui/icone';
import type { NotificaBreveProps } from '@/ui/NotificaBreve';
import { NotificaInBasso } from '@/ui/schermate/NotificaInBasso';
import { Pagina } from '@/ui/schermate/Pagina';
import { BarraNavigazioneFissa, INGOMBRO_BARRA_NAVIGAZIONE } from '@/ui/schermate/SchermateTrasversali';
import { LIMITE_INGRANDIMENTO_TESTO } from '@/ui/Testo';
import { colori, margine, raggio, spazio } from '@/ui/theme';
import { Tutorial, useRiquadroTutorial } from '@/ui/Tutorial';

/** Azioni del pannello della giornata (tutte opzionali: senza, i giorni della settimana non si aprono). */
export type AzioniPannelloGiornata = {
  pannello: StatoPannello | null;
  onApriGiorno: (data: string) => void;
  onChiudiPannello: () => void;
  onRiprovaPannello: () => void;
  onModifica: () => void;
  onChiudiModifica: () => void;
  onAvantiModifica: () => void;
  onIndietroModifica: () => void;
  onVaiAModifica: (blocco: Blocco) => void;
  onAggiornaGiornata: (diario: Diario) => void;
  /** Solo per la pagina di sviluppo. */
  schermoPieno?: boolean;
  pastoApertoIniziale?: Pasto | null;
};

export type SchermataOggiProps = {
  nome: string;
  locale: DiarioLocale;
  giorni: GiornoSettimana[];
  /** Andamento della settimana (lotto 4): tre grafici sotto la Card settimana, o le card "Pochi dati". */
  andamento: AndamentoSettimana;
  /** Blocco aperto; null = card chiusa (da iniziare / in bozza) o condivisa. */
  blocco: Blocco | null;
  inviando: boolean;
  onScrivi: () => void;
  onRacconta: () => void;
  onChiudi: () => void;
  onAvanti: () => void;
  onIndietro: () => void;
  /** Tacchetta dell'indicatore: va a quel blocco, avanti o indietro. */
  onVaiA: (blocco: Blocco) => void;
  onAggiorna: (diario: Diario) => void;
  onCondividi: () => void;
  onNavigazione?: (voce: VoceNavigazione) => void;
  /** Pallino rosso sulla voce Revisioni della barra (almeno una revisione Nuova). */
  revisioneNuova?: boolean;
  /** Icona Calendario della Card settimana: apre lo storico delle giornate. */
  onApriStorico?: () => void;
  onNotifiche?: () => void;
  onMenu?: () => void;
  /** Pallino rosso sulla campanella (notifiche non ancora viste). */
  notificheNuove?: boolean;
  /** Senza rete: Avviso connessione in cima, sopra i dati salvati (Trasversali, Figma 563:4517). */
  senzaRete?: boolean;
  /** Pasto aperto all'avvio (pagina di sviluppo). */
  pastoApertoIniziale?: Pasto | null;
  /** Nota del Commento a fuoco all'avvio (pagina di sviluppo: verifica della tastiera). */
  commentoAFuoco?: boolean;
  /** Notifica breve: sopra la barra di navigazione, o dentro il pannello se è aperto. */
  notifica?: NotificaBreveProps & { chiave?: string };
  /** Altri elementi sopra la pagina. */
  sovrapposti?: ReactNode;
  giornata?: AzioniPannelloGiornata;
  /**
   * Promemoria della consulenza in cima, prima della Card diario (Journey · 1, Figma 1043:9191): solo per chi ha la
   * consulenza in programma e non è abbonato.
   */
  promemoria?: PromemoriaConsulenzaProps | null;
  /**
   * Tutorial di Oggi da mostrare, uno solo: "diario" sotto la Card diario (Tutorial · 8, 1073:9810), "legenda" sotto la
   * Card settimana (Tutorial · 7, 1071:9778). Compare con la card del diario chiusa e nessun pannello aperto.
   */
  tutorial?: { tipo: TutorialOggi; onHoCapito: () => void } | null;
  /**
   * Stato del percorso deciso dal database (esperimenti "Partire bene" e "Non fermarsi"): con il diario di oggi né
   * condiviso né in bozza la card chiusa mostra il suo titolo e, al posto della data, il suo sottotitolo. null = come prima.
   */
  percorso?: Percorso | null;
  /** Pannello "Bello rivederti" (Figma 1198:10842); finché è aperto i tutorial di Oggi non compaiono. */
  ripresa?: Omit<PannelloRipresaProps, 'nome'> | null;
  /** Pagina di sviluppo: parte scorsa in fondo (screenshot dell'andamento). */
  scorriInFondoAllAvvio?: boolean;
};

/**
 * Oggi (Figma 444:1103 … 446:3777): barra superiore completa, Card diario (chiusa, aperta su un passaggio, in bozza o
 * condivisa), Card settimana, andamento della settimana, barra di navigazione con Oggi attiva. Contenuto: 16 sopra,
 * margini 20, gap 12. Dal lotto 2 i giorni condivisi della Card settimana aprono il pannello della giornata.
 */
export function SchermataOggi({
  nome,
  locale,
  giorni,
  andamento,
  blocco,
  inviando,
  onScrivi,
  onRacconta,
  onChiudi,
  onAvanti,
  onIndietro,
  onVaiA,
  onAggiorna,
  onCondividi,
  onNavigazione,
  revisioneNuova = false,
  onApriStorico,
  onNotifiche,
  onMenu,
  senzaRete = false,
  notificheNuove = false,
  pastoApertoIniziale = null,
  commentoAFuoco = false,
  notifica,
  sovrapposti,
  giornata,
  promemoria = null,
  tutorial = null,
  percorso = null,
  ripresa = null,
  scorriInFondoAllAvvio = false,
}: SchermataOggiProps) {
  const [pastoAperto, setPastoAperto] = useState<Pasto | null>(pastoApertoIniziale);
  // Cambiando blocco si richiude l'eventuale pasto aperto (stato derivato in render dal cambio di `blocco`).
  const [bloccoPrecedente, setBloccoPrecedente] = useState(blocco);
  if (blocco !== bloccoPrecedente) {
    setBloccoPrecedente(blocco);
    if (blocco !== 'pasti') setPastoAperto(null);
  }

  // Scorrimento orizzontale del contenuto della card: verso sinistra il blocco successivo, verso destra il precedente.
  // Si attiva solo con un movimento chiaramente orizzontale; il cursore della sazietà non lo cede (termination request).
  const scorrimento = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > SOGLIA_INIZIO && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -SOGLIA_CAMBIO || g.vx < -VELOCITA_CAMBIO) onAvanti();
          else if (g.dx > SOGLIA_CAMBIO || g.vx > VELOCITA_CAMBIO) onIndietro();
        },
      }),
    [onAvanti, onIndietro],
  );

  const data = etichettaData(locale.data);
  const condiviso = locale.riga.tipo === 'condiviso';
  // In bozza (Figma 451:758): c'è una riga draft o un contenuto locale non ancora salvato → "Continua" in verde.
  const inBozza = locale.riga.tipo === 'bozza' || haContenuto(locale.diario);
  const pannelloAperto = giornata?.pannello !== null && giornata?.pannello !== undefined;
  const { chiave: chiaveNotifica, ...propsNotifica } = notifica ?? { chiave: undefined, testo: '', tipo: 'conferma' as const };
  // Con il pannello aperto la notifica sta sopra il pannello (strato successivo) e non deve evitare la barra di navigazione.
  const elementoNotifica = notifica ? <NotificaInBasso key={chiaveNotifica ?? notifica.testo} {...propsNotifica} sopra={pannelloAperto ? 0 : INGOMBRO_BARRA_NAVIGAZIONE} /> : null;

  // Tutorial di Oggi: l'elemento evidenziato è la card del diario chiusa oppure la Card settimana; il fumetto sta sotto,
  // quindi la pagina scorre prima di quanto serve per farcelo stare (useRiquadroTutorial con spazioSotto).
  const tutorialAttivo = tutorial !== null && blocco === null && !pannelloAperto && !ripresa?.aperto && (tutorial.tipo === 'legenda' || !condiviso) ? tutorial : null;
  const misura = useRiquadroTutorial(tutorialAttivo !== null, { spazioSotto: tutorialAttivo?.tipo === 'legenda' ? spazioSottoPerLegenda() : spazioSottoPerDiario() });
  // Card degli esperimenti: titolo e sottotitolo restano fino alla condivisione, anche con una bozza e a card aperta;
  // pulsanti, blocchi e tutto il resto non cambiano. La stessa card è ricopiata sopra il velo del tutorial.
  const messaggio = messaggioCard(percorso, { nome, condiviso });
  const saluto = messaggio ? (
    <SalutoDiario {...messaggio.titolo} dataEtichetta={data} sottotitolo={messaggio.sottotitolo} />
  ) : (
    <SalutoDiario prima="Ciao " accento={`${nome}, `} dopo="come è andata oggi?" dataEtichetta={data} />
  );
  const cardChiusa = (
    <CardDiario>
      {saluto}
      <View style={stili.scelta}>
        {inBozza ? (
          <PulsanteTondo etichetta="Continua" colore={colori.azione.primaria} icona={<Icona misura={32} nome="Matita" colore={colori.azione.primaria} />} onPress={onScrivi} accessibilityHint="Riprende la bozza del diario" />
        ) : (
          <PulsanteTondo etichetta="Scrivi" icona={<Icona misura={32} nome="Matita" />} onPress={onScrivi} accessibilityHint="Compila il diario a blocchi" />
        )}
        <PulsanteTondo etichetta="Racconta" icona={<Icona misura={24} nome="Microfono" dimensione={32} />} onPress={onRacconta} accessibilityHint="Racconta la giornata a voce" />
      </View>
    </CardDiario>
  );
  const cardSettimana = <CardSettimana giorni={giorni} onApriGiorno={giornata?.onApriGiorno} onApriStorico={onApriStorico} />;
  const elementoTutorial = tutorialAttivo ? (
    <Tutorial
      riquadro={misura.riquadro}
      // Sopra il velo: fondo della pagina con il raggio della card ("Evidenza" nel disegno) e la copia della card.
      elemento={<View style={stili.evidenza}>{tutorialAttivo.tipo === 'legenda' ? cardSettimana : cardChiusa}</View>}
      testo={tutorialAttivo.tipo === 'diario' ? TESTO_TUTORIAL_DIARIO : undefined}
      contenuto={tutorialAttivo.tipo === 'legenda' ? <LegendaGiornate /> : undefined}
      onHoCapito={tutorialAttivo.onHoCapito}
      disposizione="sottoASinistra"
      distanzaSotto={DISTANZA_FUMETTO}
      adatta={misura.adatta}
    />
  ) : null;

  return (
    <Pagina
      scorriInFondoAllAvvio={scorriInFondoAllAvvio}
      collegaMisura={misura.collegaMisura}
      collegaScorrimento={misura.collegaScorrimento}
      sovrapposti={
        <>
          <BarraNavigazioneFissa attiva="oggi" revisioneNuova={revisioneNuova} onSeleziona={onNavigazione} />
          {giornata && (
            <PannelloGiornata
              pannello={giornata.pannello}
              onChiudi={giornata.onChiudiPannello}
              onRiprova={giornata.onRiprovaPannello}
              onModifica={giornata.onModifica}
              onChiudiModifica={giornata.onChiudiModifica}
              onAvanti={giornata.onAvantiModifica}
              onIndietro={giornata.onIndietroModifica}
              onVaiA={giornata.onVaiAModifica}
              onAggiorna={giornata.onAggiornaGiornata}
              schermoPieno={giornata.schermoPieno}
              pastoApertoIniziale={giornata.pastoApertoIniziale}
            />
          )}
          {elementoNotifica}
          {sovrapposti}
          {ripresa && <PannelloRipresa nome={nome} {...ripresa} />}
          {elementoTutorial}
        </>
      }
    >
      <BarraSuperiore notifiche={notificheNuove ? 'conNuove' : 'campanella'} onNotifiche={onNotifiche} onAzione={onMenu} />
      <View style={stili.contenuto}>
        {senzaRete && <AvvisoConnessione posizione="nelContenuto" />}
        {promemoria && <PromemoriaConsulenza {...promemoria} />}
        {condiviso ? (
          <CardDiario>
            <SalutoDiario prima="Hai " accento="condiviso " dopo="la giornata!" dataEtichetta={data} />
          </CardDiario>
        ) : blocco === null ? (
          <View ref={tutorialAttivo?.tipo === 'diario' ? misura.ref : undefined} onLayout={tutorialAttivo?.tipo === 'diario' ? misura.onLayout : undefined} collapsable={false}>
            {cardChiusa}
          </View>
        ) : (
          <View {...scorrimento.panHandlers}>
            <CardDiario aperta>
              {saluto}
              <IndicatoreAvanzamento
                attivo={BLOCCHI.indexOf(blocco)}
                passi={BLOCCHI.length}
                etichette={BLOCCHI.map((b) => TITOLI_BLOCCHI[b])}
                onSeleziona={(i) => {
                  const scelto = BLOCCHI[i];
                  if (scelto) onVaiA(scelto);
                }}
              />
              <TransizioneBlocco indice={BLOCCHI.indexOf(blocco)}>
                {blocco === 'pasti' && <BloccoPasti diario={locale.diario} onChange={onAggiorna} pastoAperto={pastoAperto} onApri={setPastoAperto} />}
                {blocco === 'valori' && <BloccoValori diario={locale.diario} onChange={onAggiorna} />}
                {blocco === 'sport' && <BloccoSport diario={locale.diario} onChange={onAggiorna} />}
                {blocco === 'commento' && <BloccoCommento diario={locale.diario} onChange={onAggiorna} onCondividi={onCondividi} inviando={inviando} aFuoco={commentoAFuoco} />}
              </TransizioneBlocco>
              <ComandiDiario onChiudi={onChiudi} onAvanti={blocco === 'commento' ? undefined : onAvanti} />
            </CardDiario>
          </View>
        )}
        <View ref={tutorialAttivo?.tipo === 'legenda' ? misura.ref : undefined} onLayout={tutorialAttivo?.tipo === 'legenda' ? misura.onLayout : undefined} collapsable={false}>
          {cardSettimana}
        </View>
        <SezioneAndamento andamento={andamento} />
      </View>
    </Pagina>
  );
}

/** Distanza tra l'evidenza e il fumetto dei tutorial di Oggi (Figma 1073:9962 e 1071:9950: 6 sotto la card). */
const DISTANZA_FUMETTO = spazio[6];
/** Fumetto del Tutorial · 8 nel disegno (150, punta compresa), più la distanza e un margine dal bordo. */
const ALTEZZA_SUGGERIMENTO_DIARIO = 150;
function spazioSottoPerDiario(): number {
  return Math.ceil(ALTEZZA_SUGGERIMENTO_DIARIO * Math.min(PixelRatio.getFontScale(), LIMITE_INGRANDIMENTO_TESTO)) + spazio[12];
}

// Scorrimento: parte oltre 16 pt in orizzontale; cambia blocco oltre 60 pt o con un gesto veloce.
const SOGLIA_INIZIO = 16;
const SOGLIA_CAMBIO = 60;
const VELOCITA_CAMBIO = 0.5;

const stili = StyleSheet.create({
  contenuto: {
    paddingTop: spazio[16],
    paddingHorizontal: margine.pagina,
    paddingBottom: INGOMBRO_BARRA_NAVIGAZIONE + spazio[16],
    gap: spazio[12],
  },
  scelta: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'center', gap: spazio[4] },
  evidenza: { flex: 1, backgroundColor: colori.sfondo.pagina, borderRadius: raggio.card },
});

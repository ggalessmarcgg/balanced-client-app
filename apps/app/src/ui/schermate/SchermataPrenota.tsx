import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';

import { domandaPerId } from '@/core/prenota/domande';
import { profiloMostrato } from '@/core/prenota/competenze';
import type { FasePrenota, StatoPrenota } from '@/core/prenota/flusso';
import { selezioneValida } from '@/core/prenota/selezione';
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
  type TitoloAccentato,
} from '@/core/prenota/testi';
import { TESTI_NESSUN_ORARIO } from '@/core/prenotazione/conferma';
import type { OrarioDisponibile } from '@/core/prenotazione/orari';
import { Icona } from '@/ui/icone';
import { IconaPercorso } from '@/ui/icone/svg/IconaPercorso';
import { Intestazione } from '@/ui/Intestazione';
import { Messaggio } from '@/ui/Messaggio';
import { Opzione } from '@/ui/Opzione';
import { AvanzamentoQuestionario, BarraTempo, IndicatorePassi } from '@/ui/prenota/Avanzamento';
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
 * prenotazione" 1040:8735: Prenota · 2 … 11, 15, 16). Una schermata per ogni fase del flusso
 * (src/core/prenota/flusso.ts), sola presentazione. Struttura comune: fondo sfondo/pagina, "Serve aiuto?" in alto a
 * destra (px 20, py 8), sotto la barra di avanzamento (pt 16) o le tre tacche (pt 8) fisse, corpo scorrevole (pt 24,
 * px 20, gap 24) e "Azioni" fisse in fondo (pt 12, pb 8, px 20, gap 4) con il pulsante principale e "Indietro" sotto.
 */
export function SchermataPrenota({ stato, azioni, attesaFerma, sovrapposti }: SchermataPrenotaProps) {
  const { fase, risposte } = stato;
  switch (fase.tipo) {
    case 'introduzione':
      return <Introduzione fase={fase} azioni={azioni} sovrapposti={sovrapposti} />;
    case 'domanda':
      return <DomandaQuestionario fase={fase} stato={stato} azioni={azioni} sovrapposti={sovrapposti} />;
    case 'intermezzo': {
      const a = avanzamento(fase.passo, risposte);
      return (
        <Struttura
          azioni={azioni}
          sovrapposti={sovrapposti}
          testata={a && <AvanzamentoQuestionario valore={a.valore} totale={a.totale} />}
          centrato
          piede={<Azioni principale={{ etichetta: TESTI_INTERMEZZO.continua, onPress: azioni.onContinua }} indietro={azioni.onIndietro} />}
        >
          <Titolo titolo={TESTI_INTERMEZZO.titolo} centrato />
          <Recensione />
          <TestoConEvidenza {...TESTI_INTERMEZZO.testo} centrato />
        </Struttura>
      );
    }
    case 'attesaAnteprima':
      return <AttesaAnteprima azioni={azioni} ferma={attesaFerma} sovrapposti={sovrapposti} />;
    case 'attesaAssegnazione':
      return (
        <Struttura azioni={azioni} sovrapposti={sovrapposti} scorrevole={false}>
          <View style={stili.attesa} accessibilityRole="progressbar" accessibilityLiveRegion="polite">
            <Titolo titolo={ATTESA_ASSEGNAZIONE.frase} centrato />
            <View style={stili.barraTempo}>
              <BarraTempo stimaMs={ATTESA_ASSEGNAZIONE.stimaMs} ferma={attesaFerma?.barra} />
            </View>
          </View>
        </Struttura>
      );
    case 'anteprima':
      return (
        <Struttura azioni={azioni} sovrapposti={sovrapposti} spaziatura={spazio[12]} piede={<Azioni principale={{ etichetta: TESTI_ANTEPRIMA.azione, onPress: azioni.onScopriNutrizionista }} />}>
          <ElencoAnteprima titolo={TESTI_ANTEPRIMA.titoloSupporto} frasi={fase.supporto} />
          <ElencoAnteprima titolo={TESTI_ANTEPRIMA.titoloPiano} frasi={fase.piano} />
          <View style={[stili.card, stili.rigaIcona]}>
            <Icona misura={20} nome="Obiettivi" />
            <Testo stile="etichetta" style={stili.cresce}>
              {TESTI_ANTEPRIMA.obiettivi}
            </Testo>
          </View>
        </Struttura>
      );
    case 'nutrizionista':
      return <PaginaNutrizionista fase={fase} stato={stato} azioni={azioni} sovrapposti={sovrapposti} />;
    case 'dataOra':
      return <PaginaDataOra fase={fase} azioni={azioni} sovrapposti={sovrapposti} />;
    case 'account':
      // Segnaposto del lotto B (account e conferma): solo per chiudere il percorso in sviluppo, nessun disegno.
      return (
        <Struttura azioni={azioni} sovrapposti={sovrapposti} testata={<IndicatorePassi passo={3} />} testataCentrata piede={<Azioni indietro={azioni.onIndietro} />}>
          <Titolo titolo={{ prima: 'Crea il tuo ', accento: 'account' }} />
          <Messaggio tipo="info" testo="Segnaposto: la creazione dell'account e la conferma arrivano con il lotto B. L'orario scelto è stato registrato sul lead." />
        </Struttura>
      );
    case 'nessunaDisponibilita':
      return (
        <Struttura azioni={azioni} sovrapposti={sovrapposti} piede={<Azioni principale={{ etichetta: TESTI_NESSUNA_DISPONIBILITA.azione, onPress: azioni.onWhatsApp }} />}>
          <Titolo titolo={TESTI_NESSUNA_DISPONIBILITA.titolo} />
          <TestoConEvidenza {...TESTI_NESSUNA_DISPONIBILITA.testo} />
        </Struttura>
      );
    case 'scaduto':
      return (
        <Struttura azioni={azioni} sovrapposti={sovrapposti} piede={<Azioni principale={{ etichetta: TESTI_SCADUTO.azione, onPress: azioni.onRicomincia }} />}>
          <Titolo titolo={TESTI_SCADUTO.titolo} />
          <TestoConEvidenza {...TESTI_SCADUTO.testo} />
        </Struttura>
      );
  }
}

// ── Struttura comune ─────────────────────────────────────────────────────────────────────────────────────────────

type StrutturaProps = {
  azioni: AzioniPrenota;
  children: ReactNode;
  /** Barra di avanzamento o tacche, fisse sotto "Serve aiuto?". */
  testata?: ReactNode;
  /** Tacche centrate con 8 sopra (Passi, 1047:9882); altrimenti barra a tutta larghezza con 16 sopra (Avanzamento, 1040:8925). */
  testataCentrata?: boolean;
  piede?: ReactNode;
  /** Corpo con gli elementi centrati (intermezzo). */
  centrato?: boolean;
  spaziatura?: number;
  /** Spazio in fondo al corpo scorrevole (24; 40 nella pagina della nutrizionista, 1041:9057). */
  spazioSotto?: number;
  scorrevole?: boolean;
  sovrapposti?: ReactNode;
};

function Struttura({ azioni, children, testata, testataCentrata = false, piede, centrato = false, spaziatura = spazio[24], spazioSotto = spazio[24], scorrevole = true, sovrapposti }: StrutturaProps) {
  return (
    <Pagina scorrevole={false} piede={piede} sovrapposti={sovrapposti}>
      <View style={stili.aiuto}>
        <ServeAiuto onPress={azioni.onWhatsApp} />
      </View>
      {testata ? <View style={testataCentrata ? stili.passi : stili.avanzamento}>{testata}</View> : null}
      {scorrevole ? (
        <ScrollView {...PROPRIETA_SCORRIMENTO} style={stili.cresce} contentContainerStyle={[stili.corpo, { gap: spaziatura, paddingBottom: spazioSotto }, centrato && stili.corpoCentrato]}>
          {children}
        </ScrollView>
      ) : (
        <View style={stili.cresce}>{children}</View>
      )}
    </Pagina>
  );
}

function Azioni({ principale, indietro, sopra }: { principale?: { etichetta: string; onPress: () => void; stato?: 'normale' | 'disabilitato' | 'caricamento' }; indietro?: () => void; sopra?: ReactNode }) {
  return (
    <View style={stili.azioni}>
      {sopra}
      {principale ? <Pulsante etichetta={principale.etichetta} stato={principale.stato ?? 'normale'} onPress={principale.onPress} /> : null}
      {indietro ? <Pulsante etichetta={TESTI_DOMANDA.indietro} livello="terziario" onPress={indietro} style={stili.centrato} /> : null}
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
                  <Icona misura={20} nome="Calendario" />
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

function DomandaQuestionario({ fase, stato, azioni, sovrapposti }: { fase: Extract<FasePrenota, { tipo: 'domanda' }>; stato: StatoPrenota; azioni: AzioniPrenota; sovrapposti?: ReactNode }) {
  const domanda = domandaPerId(fase.passo);
  const a = avanzamento(fase.passo, stato.risposte);
  const valida = selezioneValida(domanda, fase.selezione);
  return (
    <Struttura
      azioni={azioni}
      sovrapposti={sovrapposti}
      testata={a && <AvanzamentoQuestionario valore={a.valore} totale={a.totale} />}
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
          <Risposta key={opzione.chiave} etichetta={opzione.etichetta} multipla={domanda.tipo === 'multipla'} selezionata={fase.selezione.includes(opzione.chiave)} onPress={() => azioni.onTocca(opzione.chiave)} />
        ))}
      </View>
    </Struttura>
  );
}

// ── Prenota · 7 · Attesa dell'anteprima (1041:8908) ──────────────────────────────────────────────────────────────

/** Frasi a rotazione con dissolvenza e riga fissa che dopo 12 s diventa "Ci siamo quasi..", con i tempi del funnel. */
function AttesaAnteprima({ azioni, ferma, sovrapposti }: { azioni: AzioniPrenota; ferma?: SchermataPrenotaProps['attesaFerma']; sovrapposti?: ReactNode }) {
  const riduci = useRiduciMovimento();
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
        <Animated.View style={[stili.testoPieno, { opacity: opacitaFrase }]}>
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

function PaginaNutrizionista({ fase, stato, azioni, sovrapposti }: { fase: Extract<FasePrenota, { tipo: 'nutrizionista' }>; stato: StatoPrenota; azioni: AzioniPrenota; sovrapposti?: ReactNode }) {
  const profilo = profiloMostrato(fase.nutrizionista, stato.risposte);
  return (
    <Struttura
      azioni={azioni}
      sovrapposti={sovrapposti}
      testata={<IndicatorePassi passo={1} />}
      testataCentrata
      spazioSotto={spazio[40]}
      piede={<Azioni principale={{ etichetta: TESTI_NUTRIZIONISTA.azione, onPress: azioni.onScegliDataEOra }} indietro={azioni.onIndietro} />}
    >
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
    </Struttura>
  );
}

// ── Prenota · 11 · Data e ora (1041:9162) ────────────────────────────────────────────────────────────────────────

function PaginaDataOra({ fase, azioni, sovrapposti }: { fase: Extract<FasePrenota, { tipo: 'dataOra' }>; azioni: AzioniPrenota; sovrapposti?: ReactNode }) {
  const nessunOrario = fase.orari.tipo === 'pronto' && fase.orari.orari.length === 0;
  const errore = fase.errore === 'nonDisponibile' ? TESTI_DATA_ORA.nonDisponibile : fase.errore === 'generico' ? TESTI_DATA_ORA.errore : null;
  return (
    <Struttura
      azioni={azioni}
      sovrapposti={sovrapposti}
      testata={<IndicatorePassi passo={2} />}
      testataCentrata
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
        <Testo stile="body">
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
          <View key={riga.testo} style={stili.rigaIcona}>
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
    </Struttura>
  );
}

const stili = StyleSheet.create({
  cresce: { flex: 1 },
  centrato: { alignSelf: 'center' },
  testoPieno: { alignSelf: 'stretch' },
  testoCentrato: { alignSelf: 'stretch', textAlign: 'center' },
  aiuto: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: margine.pagina, paddingVertical: spazio[8] },
  avanzamento: { paddingTop: spazio[16], paddingHorizontal: margine.pagina },
  passi: { paddingTop: spazio[8], alignItems: 'center' },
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
  // Data e ora
  gruppoTitolo: { alignSelf: 'stretch', gap: spazio[8] },
  dettagli: { gap: spazio[12] },
});

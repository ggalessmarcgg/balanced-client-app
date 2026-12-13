import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DURATA_VISITA_MINUTI, fasciaOraria } from '@/core/appuntamenti/appuntamenti';
import { etichettaData } from '@/core/diario/data';
import { TESTI_RIPRENOTA, type CardInAttesa, type MessaggioRiprenota } from '@/core/prenotazione/pagamento';
import { FotoProfilo } from '@/ui/FotoProfilo';
import { Icona } from '@/ui/icone';
import { Messaggio } from '@/ui/Messaggio';
import { ServeAiuto } from '@/ui/prenota/ServeAiuto';
import { Pulsante } from '@/ui/Pulsante';
import { Pagina } from '@/ui/schermate/Pagina';
import { TitoloAccento } from '@/ui/schermate/TitoloAccento';
import { LIMITE_INGRANDIMENTO_TESTO, Testo } from '@/ui/Testo';
import { colori, margine, raggio, spazio, testi } from '@/ui/theme';

export type SchermataInAttesaConfermaProps = {
  card: CardInAttesa;
  /** "Invia di nuovo l'email" in caricamento. */
  reinvio?: boolean;
  /** Esito del reinvio, sotto la domanda nella card (come Prenota · 14.1). */
  esitoReinvio?: string | null;
  /** Messaggio nella zona dei pulsanti (non idoneo, nutrizionista non disponibile). */
  messaggio?: MessaggioRiprenota | null;
  onReinvia?: () => void;
  onAltroOrario?: () => void;
  onEsci?: () => void;
  onWhatsApp?: () => void;
  /** Altezza della zona in fondo, per tenere una Notifica breve sopra di essa. */
  onAltezzaPiede?: (altezza: number) => void;
  sovrapposti?: ReactNode;
};

const FOTO_NUTRIZIONISTA = 20;

/**
 * Journey · 11 · Riprenotazione · in attesa di conferma (Figma 1062:10102): "Serve aiuto?", titolo "Controlla la tua
 * email", card "In attesa di conferma" con giorno, ora e nutrizionista dell'orario scelto (salvata sul telefono), card
 * del reinvio e in fondo "Problemi con l'email? Scrivici su WhatsApp". "Scegli un altro orario" ed "Esci" non sono nel
 * disegno: servono a cambiare orario (nuova richiesta) e a non restare bloccati per i sette giorni della card.
 */
export function SchermataInAttesaConferma({ card, reinvio = false, esitoReinvio = null, messaggio = null, onReinvia, onAltroOrario, onEsci, onWhatsApp, onAltezzaPiede, sovrapposti }: SchermataInAttesaConfermaProps) {
  const t = TESTI_RIPRENOTA;
  return (
    <Pagina
      sovrapposti={sovrapposti}
      piede={
        <View style={stili.azioni} onLayout={onAltezzaPiede ? (e) => onAltezzaPiede(e.nativeEvent.layout.height) : undefined}>
          {messaggio ? <Messaggio tipo={messaggio.tipo} testo={messaggio.testo} /> : null}
          <Pulsante etichetta={t.altroOrario} livello="terziario" onPress={reinvio ? undefined : onAltroOrario} style={stili.centrato} />
          <Pulsante etichetta="Esci" livello="terziario" onPress={onEsci} style={stili.centrato} />
          <Pressable onPress={onWhatsApp} accessibilityRole="link" style={stili.problemi}>
            <Testo stile="bodyDetails" style={stili.testoCentrato}>
              {t.problemi.prima}
              <Text style={testi.etichettaPiccola} maxFontSizeMultiplier={LIMITE_INGRANDIMENTO_TESTO}>
                {t.problemi.evidenza}
              </Text>
            </Testo>
          </Pressable>
        </View>
      }
    >
      <View style={stili.aiuto}>
        <ServeAiuto onPress={onWhatsApp} />
      </View>
      <View style={stili.corpo}>
        <TitoloAccento prima={t.titolo.prima} accento={t.titolo.accento} />
        <Testo stile="body" style={stili.pieno}>
          {t.inviata}
        </Testo>
        <View style={stili.gruppo}>
          <View style={stili.cardAppuntamento}>
            <Testo stile="heading" accessibilityRole="header">
              {t.inAttesa}
            </Testo>
            <View style={stili.quando}>
              <Testo stile="h2">{etichettaData(card.data)}</Testo>
              <Testo stile="bodyLarge" colore={colori.testo.corpoAttenuato}>
                {fasciaOraria(card.ora, DURATA_VISITA_MINUTI.prima)}
              </Testo>
            </View>
            <View style={stili.dettaglio}>
              <Icona misura={20} nome="Videochiamata" />
              <Testo stile="body" style={stili.cresce}>
                {`Videochiamata, ${DURATA_VISITA_MINUTI.prima} minuti`}
              </Testo>
            </View>
            {card.nutrizionista ? (
              <View style={stili.dettaglio} accessible accessibilityLabel={card.nutrizionista.nome}>
                <FotoProfilo misura={FOTO_NUTRIZIONISTA} foto={card.nutrizionista.foto} iniziali={undefined} />
                <Testo stile="body" numberOfLines={1} style={stili.cresce}>
                  {card.nutrizionista.nome}
                </Testo>
              </View>
            ) : null}
          </View>
          <View style={stili.cardReinvio}>
            <Testo stile="etichetta">{t.domandaReinvio}</Testo>
            {esitoReinvio ? <Testo stile="body">{esitoReinvio}</Testo> : null}
            <Pulsante etichetta={t.reinvia} livello="secondario" stato={reinvio ? 'caricamento' : 'normale'} onPress={onReinvia} />
          </View>
        </View>
      </View>
    </Pagina>
  );
}

// Misure da Figma 1062:10102: Aiuto px 20 / py 8; Corpo pt 24 / px 20, gap 24; card gap 12; Card appuntamento padding
// 32, gap 12 ("Quando" gap 2, righe dettaglio gap 8); Card reinvio padding 24, gap 16; Azioni pt 12 / pb 16 / px 20.
const stili = StyleSheet.create({
  aiuto: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: margine.pagina, paddingVertical: spazio[8] },
  corpo: { flex: 1, paddingTop: spazio[24], paddingBottom: spazio[24], paddingHorizontal: margine.pagina, gap: spazio[24] },
  pieno: { alignSelf: 'stretch' },
  gruppo: { alignSelf: 'stretch', gap: spazio[12] },
  cardAppuntamento: { alignSelf: 'stretch', padding: spazio[32], gap: spazio[12], backgroundColor: colori.sfondo.card, borderRadius: raggio.card },
  quando: { alignSelf: 'stretch', gap: spazio[2] },
  dettaglio: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spazio[8] },
  cresce: { flex: 1 },
  cardReinvio: { alignSelf: 'stretch', padding: spazio[24], gap: spazio[16], backgroundColor: colori.sfondo.card, borderRadius: raggio.card },
  azioni: { paddingTop: spazio[12], paddingHorizontal: margine.pagina, gap: spazio[4], alignItems: 'stretch' },
  centrato: { alignSelf: 'center' },
  problemi: { paddingBottom: spazio[16] },
  testoCentrato: { alignSelf: 'stretch', textAlign: 'center' },
});

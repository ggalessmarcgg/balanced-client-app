import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Nutrizionista } from '@/core/stato/stato';
import { BarraSuperiore } from '@/ui/BarraSuperiore';
import { CardAccount } from '@/ui/CardAccount';
import { CardNutrizionista } from '@/ui/CardNutrizionista';
import { Messaggio } from '@/ui/Messaggio';
import { Pulsante } from '@/ui/Pulsante';
import { ElencoSupporto } from '@/ui/schermate/ElencoSupporto';
import { Pagina } from '@/ui/schermate/Pagina';
import { Testo } from '@/ui/Testo';
import { colori, margine, spazio } from '@/ui/theme';

export type SchermataStatoSupportoProps = {
  /** Titolo (TitoloAccento per i saluti, Testo h2 per "Non troviamo il tuo percorso"). */
  titolo: ReactNode;
  testo: string;
  nutrizionista?: Nutrizionista | null;
  /** Card "Il tuo account" (Figma 1043:9411; assente in Stati 11): nome e iniziali del cliente. */
  account?: { nomeCompleto: string; iniziali: string } | null;
  /** Tocco della card "Il tuo account" (assente in Stati 11). */
  onAccount?: () => void;
  onEsci: () => void;
  /** Azione primaria sopra "Esci" (Journey · 8, 1043:9695: "Scegli un nuovo orario"). */
  azione?: { etichetta: string; onPress?: () => void } | null;
  /** Messaggio nella zona dei pulsanti, sopra l'azione primaria (esiti della riprenotazione dagli stati I e K). */
  messaggio?: { tipo: 'errore' | 'info'; testo: string } | null;
  onEmailSupporto?: () => void;
  onTelefonoSupporto?: () => void;
  onNutrizionista?: () => void;
  /** Elementi sopra la pagina (Notifica breve dopo la copia di un contatto). */
  sovrapposti?: ReactNode;
};

/**
 * Schermate di stato con il blocco Supporto (Figma Journey 4, 5, 6, 8 e Stati 11): barra superiore con le icone
 * nascoste, saluto, Supporto (righe che copiano il contatto), card della nutrizionista, card "Il tuo account" (dal
 * 31/10/2026: l'Account è raggiungibile anche prima dell'abbonamento); in fondo "Esci" (Figma 1043:9418), preceduto
 * dall'azione primaria dove il disegno la prevede (Journey · 5, · 6 e · 8).
 */
export function SchermataStatoSupporto({ titolo, testo, nutrizionista, account, onAccount, onEsci, azione, messaggio, onEmailSupporto, onTelefonoSupporto, onNutrizionista, sovrapposti }: SchermataStatoSupportoProps) {
  return (
    <Pagina
      sovrapposti={sovrapposti}
      piede={
        <View style={stili.comandi}>
          {messaggio ? <Messaggio tipo={messaggio.tipo} testo={messaggio.testo} /> : null}
          {azione ? <Pulsante etichetta={azione.etichetta} onPress={azione.onPress} /> : null}
          <Pulsante etichetta="Esci" livello="terziario" onPress={onEsci} style={stili.centrato} />
        </View>
      }
    >
      <BarraSuperiore notifiche="nascosta" azione="nascosta" />
      <View style={stili.contenuto}>
        <View style={stili.saluto}>
          {titolo}
          <Testo stile="body" colore={colori.testo.corpoAttenuato}>
            {testo}
          </Testo>
        </View>
        <View style={stili.gruppo}>
          <ElencoSupporto onEmail={onEmailSupporto} onTelefono={onTelefonoSupporto} />
          {nutrizionista && <CardNutrizionista nome={nutrizionista.nome} foto={nutrizionista.foto} onPress={onNutrizionista} />}
          {account && <CardAccount nomeCompleto={account.nomeCompleto} iniziali={account.iniziali} onPress={onAccount} />}
        </View>
      </View>
    </Pagina>
  );
}

// Misure da Figma 1043:9396: Contenuto pt 16 / px 20, gap 24; Saluto gap 8; gruppo gap 12; Comandi pt 12 / pb 8 / px 20, gap 4.
const stili = StyleSheet.create({
  contenuto: { flex: 1, paddingTop: spazio[16], paddingHorizontal: margine.pagina, gap: spazio[24] },
  saluto: { gap: spazio[8] },
  gruppo: { gap: spazio[12] },
  centrato: { alignSelf: 'center' },
  comandi: { paddingTop: spazio[12], paddingBottom: spazio[8], paddingHorizontal: margine.pagina, gap: spazio[4], alignItems: 'stretch' },
});

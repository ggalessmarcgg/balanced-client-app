import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CODICE_PER_SITUAZIONE, NOMI_STATI } from '@/core/stato/stato';
import { SITUAZIONI_FORZABILI, type SituazioneForzata } from '@/core/stato/sviluppo';
import { rottaPerStato } from '@/servizi/rotte';
import { forzaSituazione, leggiStato, situazioneForzata, statoCorrente } from '@/servizi/statoCliente';
import { azzeraTutorialOggi } from '@/servizi/tutorialOggi';
import { Pulsante } from '@/ui/Pulsante';
import { Testo } from '@/ui/Testo';
import { colori, margine, spazio } from '@/ui/theme';

function etichetta(situazione: SituazioneForzata): string {
  const codice = situazione === 'riga_assente' ? 'L' : situazione === 'sconosciuta_app_completa' ? 'N' : situazione === 'sconosciuta_bloccata' ? 'O' : CODICE_PER_SITUAZIONE[situazione];
  return `${situazione} → ${codice}`;
}

/**
 * Solo in sviluppo (nuova journey, lotto 1): forza la situazione dell'account in sessione al posto di quella letta dal
 * database, per vedere ogni stato sul simulatore senza scrivere dati. La lettura resta quella vera (stessa richiesta,
 * stessa riga): cambia solo `stato_accesso`. La forzatura vale anche per le riletture al ritorno in primo piano e
 * sparisce al riavvio dell'app. "Azzera i tutorial di Oggi" cancella dal portachiavi il "già visto" del cliente in
 * sessione (tutorial del diario prima del percorso e legenda dei colori).
 */
export default function SituazioneDiSviluppo() {
  const router = useRouter();
  const [esito, setEsito] = useState('');
  const stato = statoCorrente();
  const forzata = situazioneForzata();

  const applica = useCallback(
    (situazione: SituazioneForzata | null) => {
      forzaSituazione(situazione);
      void leggiStato({ forza: true }).then((letto) => {
        if (letto.tipo !== 'ok') return setEsito(`lettura non riuscita: ${letto.tipo}`);
        router.replace(rottaPerStato(letto.stato.codice));
      });
    },
    [router],
  );

  return (
    <SafeAreaView style={stili.pagina} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={stili.elenco}>
        <Testo stile="accentoSerif">Situazione forzata</Testo>
        <Testo stile="caption" colore={colori.testo.secondario}>
          {`stato in memoria: ${stato ? `${stato.codice} · ${NOMI_STATI[stato.codice]}` : 'nessuno'}\nforzatura: ${forzata ?? 'nessuna'}${esito ? `\n${esito}` : ''}`}
        </Testo>
        {SITUAZIONI_FORZABILI.map((s) => (
          <Pulsante key={s} etichetta={etichetta(s)} livello="secondario" onPress={() => applica(s)} />
        ))}
        <Pulsante etichetta="Togli la forzatura (stato vero)" livello="terziario" onPress={() => applica(null)} />
        <Pulsante
          etichetta="Azzera i tutorial di Oggi"
          livello="terziario"
          stato={stato && 'profilo' in stato ? 'normale' : 'disabilitato'}
          onPress={() => {
            if (stato && 'profilo' in stato) void azzeraTutorialOggi(stato.profilo.clientId).then(() => setEsito('tutorial di Oggi azzerati: ricompaiono alla prossima apertura di Oggi'));
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const stili = StyleSheet.create({
  pagina: { flex: 1, backgroundColor: colori.sfondo.pagina },
  elenco: { paddingHorizontal: margine.pagina, paddingVertical: spazio[16], gap: spazio[12] },
});

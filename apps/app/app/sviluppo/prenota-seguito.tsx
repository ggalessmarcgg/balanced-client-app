import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';

import { dataOggiRoma } from '@/core/diario/data';
import { orariFinti } from '@/core/prenota/clientFinto';
import { PAGINA, riduci, vaiAPagina, type EventoCarosello } from '@/core/primoAccesso/carosello';
import { autoreRevisione } from '@/core/revisioni/autore';
import type { Appuntamento } from '@/core/stato/stato';
import { seguitoFintoCorrente, type SeguitoFinto } from '@/servizi/prenota';
import { usePrenotazione, type ServiziPrenotazione, type StatoPrenotazione } from '@/servizi/usePrenotazione';
import { PannelloSceltaOrario } from '@/ui/prenotazione/PannelloSceltaOrario';
import { SchermataPrimoAccesso } from '@/ui/primoAccesso/SchermataPrimoAccesso';
import { SchermataConsulenzaConfermata } from '@/ui/schermate/SchermataConsulenzaConfermata';
import { SchermataPrenotazione } from '@/ui/schermate/SchermataPrenotazione';
import { SchermataSviluppo } from '@/ui/sviluppo/PaginaStati';

// Solo in sviluppo, solo con il client finto della prenotazione in app (nuova journey, Fase 3, lotto B): dopo "email
// confermata" il percorso prosegue qui con le schermate e gli hook veri ma con servizi finti (nessuna lettura, nessuna
// conferma, nessun consenso o permesso reale), come il flusso finto dell'eliminazione dell'account. Stesso ordine del
// codice vero: Stati 1 (conferma della consulenza) → Stati 5 ("Continua") → carosello del primo accesso → Oggi con la
// consulenza in programma. Con il client vero questo tratto è lo smistamento di sempre (`/`).

const nulla = () => {};
const attesa = (ms: number) => new Promise<void>((risolvi) => setTimeout(risolvi, ms));
const istante = (data: string, ora: string) => new Date(`${data}T${ora}:00+01:00`);

type StatoDaConfermare = Extract<StatoPrenotazione, { codice: 'C' }>;

function statoFinto(seguito: SeguitoFinto): StatoDaConfermare {
  const orario = seguito.orario ?? orariFinti(dataOggiRoma(new Date()))[0] ?? { date: dataOggiRoma(new Date()), time: '09:00' };
  const nomeCompleto = seguito.nome || 'Maria Rossi';
  return {
    codice: 'C',
    profilo: {
      clientId: 'cliente-finto',
      nome: nomeCompleto.split(/\s+/)[0] ?? nomeCompleto,
      nomeCompleto,
      genere: 'female',
      telefono: seguito.telefono || null,
      nutrizionista: seguito.nutrizionista ? { id: 'nutrizionista-finta', nome: seguito.nutrizionista.nome, foto: seguito.nutrizionista.foto, specializzazione: seguito.nutrizionista.qualifica, numeroAlbo: seguito.nutrizionista.numeroAlbo } : null,
      account: { email: seguito.email || 'maria.rossi@email.it', giornateCondivise: 0, promemoria: { diario: true, weekend: true }, conStripe: false },
    },
    slot: { data: orario.date, ora: orario.time, istante: istante(orario.date, orario.time) },
  };
}

type Tappa = 'conferma' | 'confermata' | 'carosello' | 'oggi';

export default function SeguitoFintoDellaPrenotazione() {
  const seguito = seguitoFintoCorrente();
  if (!seguito) return <Redirect href="/sviluppo/prenota" />;
  return <Seguito seguito={seguito} />;
}

function Seguito({ seguito }: { seguito: SeguitoFinto }) {
  const [tappa, setTappa] = useState<Tappa>('conferma');
  const stato = useMemo(() => statoFinto(seguito), [seguito]);
  if (tappa === 'conferma') return <Conferma stato={stato} onConfermata={() => setTappa('confermata')} />;
  if (tappa === 'confermata') return <SchermataConsulenzaConfermata onContinua={() => setTappa('carosello')} />;
  if (tappa === 'carosello') return <Carosello stato={stato} onFine={() => setTappa('oggi')} />;
  return <SchermataSviluppo chiave="journey-1-oggi" />;
}

function Conferma({ stato, onConfermata }: { stato: StatoDaConfermare; onConfermata: () => void }) {
  const servizi = useMemo<ServiziPrenotazione>(
    () => ({
      leggiOrari: async () => {
        await attesa(400);
        return { tipo: 'ok', orari: orariFinti(dataOggiRoma(new Date())) };
      },
      confermaConsulenza: async (_clientId, scelta) => {
        await attesa(700);
        const data = scelta?.date ?? stato.slot?.data ?? dataOggiRoma(new Date());
        const ora = scelta?.time ?? stato.slot?.ora ?? '09:00';
        const appuntamento: Appuntamento = { id: 'appuntamento-finto', data, ora, istante: istante(data, ora), fine: null, stato: 'scheduled', linkVideochiamata: null };
        return { tipo: 'confermata', appuntamento };
      },
      dopoConferma: onConfermata,
      statoCambiato: nulla,
    }),
    [stato, onConfermata],
  );
  const p = usePrenotazione(stato, servizi);
  return (
    <SchermataPrenotazione
      variante={p.variante}
      profilo={stato.profilo}
      slot={p.slot}
      confermando={p.confermando}
      onConferma={p.onConferma}
      onModifica={p.onModifica}
      onScegliNuovo={p.onScegliNuovo}
      onMenu={nulla}
      onAccount={nulla}
      sovrapposti={
        <PannelloSceltaOrario
          aperto={p.pannello.aperto}
          motivo={p.pannello.motivo}
          orari={p.orari}
          scheda={p.scheda}
          scelta={p.scelta}
          onScheda={p.onScheda}
          onOrario={p.onOrario}
          onConferma={p.onConfermaOrario}
          onAnnulla={p.onChiudiPannello}
          onRiprova={p.onRiprovaOrari}
        />
      }
    />
  );
}

function Carosello({ stato, onFine }: { stato: StatoPrenotazione; onFine: () => void }) {
  const [pagina, setPagina] = useState<number>(PAGINA.benvenuto);
  // Come la rotta vera, senza scritture: "Accetto" e "Attiva le notifiche" non registrano nulla.
  const applica = (evento: EventoCarosello) => {
    const t = riduci(pagina, evento);
    setPagina(t.pagina);
    if (t.effetti.includes('fine')) onFine();
  };
  return (
    <SchermataPrimoAccesso
      pagina={pagina}
      nutrizionista={autoreRevisione(null, stato.profilo.nutrizionista)}
      onAvanti={() => applica('avanti')}
      onSalta={() => applica('salta')}
      onAccetto={() => applica('accetto')}
      onNonOra={() => applica('nonOra')}
      onInformativa={nulla}
      onAttiva={() => applica('attiva')}
      onPiuTardi={() => applica('piuTardi')}
      onVai={(destinazione) => setPagina((attuale) => vaiAPagina(attuale, destinazione).pagina)}
    />
  );
}

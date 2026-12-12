import { useMemo, useRef, useState } from 'react';

import { dataOggiRoma } from '@/core/diario/data';
import { orariFinti } from '@/core/prenota/clientFinto';
import { interpretaRispostaRiprenotazione, oraPerFunzione } from '@/core/prenotazione/conferma';
import type { Profilo } from '@/core/stato/stato';
import { usePrenotazione, type ServiziPrenotazione, type StatoPrenotazione } from '@/servizi/usePrenotazione';
import { FlussoRiprenotazione } from '@/ui/prenotazione/FlussoRiprenotazione';
import { SchermataConsulenzaConfermata } from '@/ui/schermate/SchermataConsulenzaConfermata';
import { OggiSviluppo } from '@/ui/sviluppo/OggiSviluppo';

// Solo in sviluppo (nuova journey, Fase 4a): la riprenotazione gratuita della situazione M con le schermate e l'hook veri
// e servizi finti. Nessuna lettura degli orari e nessuna chiamata a rebook_free_appointment: le risposte finte hanno la
// forma di quelle vere e passano dallo stesso interprete dei codici. Journey 8 → pannello → riepilogo → Stati 5 → Oggi.

export type ScenarioRiprenotazione = 'base' | 'orarioPreso' | 'giornoPieno' | 'nonPiuLibero' | 'orarioPassato' | 'nessunOrario' | 'senzaNutrizionista' | 'nonIdonea' | 'errore' | 'giaInProgramma';

/** Codice con cui risponde la prima "Conferma la consulenza" (dalla seconda in poi: confirmed). */
const PRIMO_CODICE: Record<ScenarioRiprenotazione, string> = {
  base: 'confirmed',
  orarioPreso: 'slot_taken',
  giornoPieno: 'day_full',
  nonPiuLibero: 'slot_unavailable',
  orarioPassato: 'slot_in_past',
  nessunOrario: 'confirmed',
  senzaNutrizionista: 'no_nutritionist',
  nonIdonea: 'not_eligible',
  errore: 'not_authorized',
  giaInProgramma: 'already_confirmed',
};

const PROFILO: Profilo = {
  clientId: 'finto',
  nome: 'Giulia',
  nomeCompleto: 'Giulia Rossi',
  genere: 'female',
  telefono: '333 1234567',
  nutrizionista: { id: 'finta', nome: 'Dott.ssa Margherita Chiadò', foto: null, specializzazione: 'Biologa Nutrizionista', numeroAlbo: 'AA_000000' },
  account: { email: 'giulia.rossi@email.it', giornateCondivise: 0, promemoria: { diario: true, weekend: true }, conStripe: false },
};
const STATO: StatoPrenotazione = { codice: 'M', profilo: PROFILO };

const nulla = () => {};
const attesa = (ms: number) => new Promise<void>((risolvi) => setTimeout(risolvi, ms));

type Tappa = 'riprenotazione' | 'confermata' | 'oggi' | 'smistamento';

export function RiprenotazioneSviluppo({ scenario }: { scenario: ScenarioRiprenotazione }) {
  const [tappa, setTappa] = useState<Tappa>('riprenotazione');
  if (tappa === 'riprenotazione') return <Riprenotazione scenario={scenario} onTappa={setTappa} />;
  if (tappa === 'confermata') return <SchermataConsulenzaConfermata onContinua={() => setTappa('oggi')} />;
  // "Non idonea": con i servizi veri si rilegge lo stato e si smista; qui si mostra l'app della consulenza in programma.
  return <OggiSviluppo scenario="journey1" />;
}

function Riprenotazione({ scenario, onTappa }: { scenario: ScenarioRiprenotazione; onTappa: (tappa: Tappa) => void }) {
  const conferme = useRef(0);
  const servizi = useMemo<ServiziPrenotazione>(
    () => ({
      leggiOrari: async () => {
        await attesa(400);
        return { tipo: 'ok', orari: scenario === 'nessunOrario' ? [] : orariFinti(dataOggiRoma(new Date())) };
      },
      confermaConsulenza: async (_clientId, scelta) => {
        await attesa(700);
        conferme.current += 1;
        const codice = conferme.current === 1 ? PRIMO_CODICE[scenario] : 'confirmed';
        const riuscita = codice === 'confirmed' || codice === 'already_confirmed';
        const appointment = scelta ? { id: 'appuntamento-finto', date: scelta.date, start_time: oraPerFunzione(scelta.time), end_time: null } : null;
        return interpretaRispostaRiprenotazione(riuscita ? { success: true, code: codice, appointment } : { success: false, code: codice });
      },
      dopoConferma: () => onTappa('confermata'),
      statoCambiato: () => onTappa('smistamento'),
    }),
    [scenario, onTappa],
  );
  const prenotazione = usePrenotazione(STATO, servizi);
  return <FlussoRiprenotazione profilo={PROFILO} prenotazione={prenotazione} onEsci={nulla} onAccount={nulla} onNutrizionista={nulla} onMenu={nulla} />;
}

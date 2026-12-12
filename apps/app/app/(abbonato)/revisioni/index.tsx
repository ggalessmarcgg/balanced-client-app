import { Redirect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { iniziali } from '@/core/diario/commento';
import { haAppCompleta, primaDelPercorso, type Profilo } from '@/core/stato/stato';
import { useNotificheNuove } from '@/servizi/notifiche';
import { statoCorrente } from '@/servizi/statoCliente';
import { useSenzaRete } from '@/servizi/connessione';
import { useRevisioni } from '@/servizi/useRevisioni';
import { SchermataRevisioni } from '@/ui/schermate/SchermataRevisioni';
import { SchermataCaricamento, SchermataErroreCaricamento, SchermataSenzaConnessione } from '@/ui/schermate/SchermateTrasversali';

/**
 * Sezione Revisioni (step 7): card di avanzamento, revisioni Nuove ed elenco delle passate. Con la consulenza in
 * programma (prima del percorso) nessuna lettura: "Le revisioni partono con il percorso".
 */
export default function RottaRevisioni() {
  const stato = statoCorrente();
  if (!haAppCompleta(stato)) return <Redirect href="/" />;
  if (primaDelPercorso(stato)) return <RevisioniPrimaDelPercorso profilo={stato.profilo} />;
  return <Revisioni profilo={stato.profilo} />;
}

const NESSUNA_REVISIONE = { attive: [], nuove: {}, passate: [], nuovaPresente: false } as const;

function RevisioniPrimaDelPercorso({ profilo }: { profilo: Profilo }) {
  const router = useRouter();
  const onMenu = useCallback(() => router.push('/menu'), [router]);
  const onNotifiche = useCallback(() => router.push('/notifiche'), [router]);
  const notificheNuove = useNotificheNuove();
  const senzaRete = useSenzaRete();
  const n = profilo.nutrizionista;
  return (
    <SchermataRevisioni
      attive={[...NESSUNA_REVISIONE.attive]}
      nuove={NESSUNA_REVISIONE.nuove}
      passate={[...NESSUNA_REVISIONE.passate]}
      nuovaPresente={false}
      onApri={nulla}
      onMenu={onMenu}
      onNotifiche={onNotifiche}
      notificheNuove={notificheNuove}
      senzaRete={senzaRete}
      primaDelPercorso={{ nutrizionista: n ? { foto: n.foto, iniziali: iniziali(n.nome) } : null }}
    />
  );
}
const nulla = () => {};

const STRUTTURA = { barraSuperiore: 'completa', barraNavigazione: 'revisioni' } as const;

function Revisioni({ profilo }: { profilo: Profilo }) {
  const router = useRouter();
  const revisioni = useRevisioni(profilo.clientId, profilo.nutrizionista);
  const senzaRete = useSenzaRete();
  const onApri = useCallback((id: string) => router.push({ pathname: '/revisione/[id]', params: { id } }), [router]);
  const onMenu = useCallback(() => router.push('/menu'), [router]);
  const onNotifiche = useCallback(() => router.push('/notifiche'), [router]);
  const notificheNuove = useNotificheNuove();

  if (revisioni.fase.tipo === 'rete') return <SchermataSenzaConnessione onRiprova={revisioni.carica} {...STRUTTURA} revisioneNuova={revisioni.nuovaPresente} notificheNuove={notificheNuove} />;
  if (revisioni.fase.tipo === 'errore') return <SchermataErroreCaricamento onRiprova={revisioni.carica} titolo="Revisioni" descrizione="Non riusciamo a caricare le tue revisioni. Riprova tra poco." {...STRUTTURA} notificheNuove={notificheNuove} />;
  if (revisioni.fase.tipo === 'caricamento') return <SchermataCaricamento {...STRUTTURA} notificheNuove={notificheNuove} />;

  return <SchermataRevisioni attive={revisioni.attive} nuove={revisioni.nuove} passate={revisioni.passate} nuovaPresente={revisioni.nuovaPresente} onApri={onApri} onMenu={onMenu} onNotifiche={onNotifiche} notificheNuove={notificheNuove} senzaRete={senzaRete} />;
}

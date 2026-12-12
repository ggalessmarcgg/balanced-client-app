import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ScenarioFinto } from '@/core/prenota/clientFinto';
import type { Risposte } from '@/core/prenota/tipi';
import { impostaProvaPrenota, impostaSeguitoFinto, svuotaPrenota } from '@/servizi/prenota';
import { Pulsante } from '@/ui/Pulsante';
import { Testo } from '@/ui/Testo';
import { colori, margine, spazio } from '@/ui/theme';

/** Risposte finte del percorso base fino a q5 (da qui si scelgono a mano i rami di q6 e q6_3). */
const FINO_A_Q5: Risposte = { age_range: '25-34', gender: 'female', goal_step: ['lose-weight', 'gain-muscle-improve-training'], diet_preference: 'omnivore', health_conditions: ['none'] };
const COMPLETE: Risposte = {
  ...FINO_A_Q5,
  medical_path: 'no',
  dca_status: 'no',
  diet_experience_step: 'nutritionist',
  experience_details_step: { type: 'past_experience', experiences: ['relapse-old-habits'] },
  adherence_challenges: ['evening-hunger'],
  reaction_to_setbacks: 'compensate-next-days',
  plan_preferences: ['quick-preparations'],
};

type Prova = { nome: string; descrizione: string; scenario?: ScenarioFinto; risposte?: Risposte; assegnata?: boolean; orarioScelto?: boolean };

// Percorsi di prova del questionario in app, tutti con il client finto (nessuna rete, nessuna scrittura) e con la
// copia delle risposte tenuta in memoria (il portachiavi non viene toccato). Ogni prova apre l'introduzione: "Inizia"
// riprende dal punto indicato, come farebbe una ripresa vera.
const PROVE: Prova[] = [
  { nome: 'Percorso base', descrizione: 'Dall\'inizio: lead finto creato su "Inizia", 12 domande, intermezzo, anteprima, nutrizionista, data e ora.' },
  { nome: 'Percorso base · dalle ultime domande', descrizione: 'Risposte finte fino a q9: resta q10, poi attesa e anteprima.', risposte: { ...COMPLETE, plan_preferences: undefined } },
  { nome: 'Ramo GLP-1', descrizione: 'Risposte finte fino a q6 con i farmaci GLP-1: si riprende da q6_1 e q6_2 (14 domande).', risposte: { ...FINO_A_Q5, medical_path: 'glp1-current' } },
  { nome: 'Ramo DCA', descrizione: 'Risposte finte fino a q6_3 con DCA: si riprende da q6_4 e q6_5, poi l\'intermezzo; badge "Rapporto con il cibo e DCA".', risposte: { ...FINO_A_Q5, medical_path: 'no', dca_status: 'yes' } },
  { nome: 'Anteprima di riserva', descrizione: 'Questionario completo; la generazione fallisce (generation_failed): frasi di riserva senza alcun segnale.', risposte: COMPLETE, scenario: { errori: { anteprima: 'generation_failed' } } },
  { nome: 'Anteprima lenta', descrizione: 'Questionario completo; la generazione dura 15 secondi: frasi a rotazione e "Ci siamo quasi.." dopo 12.', risposte: COMPLETE, scenario: { ritardoMs: { tutte: 250, anteprima: 15_000 } } },
  { nome: 'Nessuna disponibilità', descrizione: 'Questionario completo; l\'assegnazione risponde 503 no_nutritionist_available.', risposte: COMPLETE, scenario: { errori: { assegnazione: 'no_nutritionist_available' } } },
  { nome: 'Percorso scaduto', descrizione: 'Risposte fino a q5; al primo "Avanti" il lead risulta scaduto (lead_expired): schermata con "Ricomincia".', risposte: FINO_A_Q5, scenario: { errori: { risposta: 'lead_expired' } } },
  { nome: 'Ripresa · già assegnata', descrizione: 'Livello 2: attesa e pagina della nutrizionista; da lì data e ora.', risposte: COMPLETE, assegnata: true },
  { nome: 'Account creato', descrizione: 'Si apre "Crea il tuo account" (orario già scelto): compila, accetta, crea → "Controlla la tua email"; al ritorno in primo piano l\'email risulta confermata e si prosegue con conferma, Stati 5, carosello e Oggi (servizi finti).', risposte: COMPLETE, assegnata: true, orarioScelto: true },
  { nome: 'Email già registrata', descrizione: 'Alla creazione la funzione risponde email_exists: campo in errore e "Accedi alla tua area personale", che porta al login con l\'email compilata.', risposte: COMPLETE, assegnata: true, orarioScelto: true, scenario: { errori: { registrazione: 'email_exists' } } },
  { nome: 'Errore alla creazione', descrizione: 'La funzione risponde internal_error (come il doppio tentativo entro 60 secondi): messaggio "riprova tra poco" sopra il pulsante.', risposte: COMPLETE, assegnata: true, orarioScelto: true, scenario: { errori: { registrazione: 'internal_error' }, volte: { registrazione: 1 } } },
  { nome: 'Percorso scaduto alla creazione', descrizione: 'La funzione risponde lead_converted: "Percorso scaduto".', risposte: COMPLETE, assegnata: true, orarioScelto: true, scenario: { errori: { registrazione: 'lead_converted' } } },
  { nome: 'Email non confermata al rientro', descrizione: 'Account creato; a ogni ritorno in primo piano l\'email risulta non confermata: si resta su "Controlla la tua email".', risposte: COMPLETE, assegnata: true, orarioScelto: true, scenario: { emailConfermataAlTentativo: 0 } },
  { nome: 'Email confermata al secondo rientro', descrizione: 'Account creato; al primo ritorno in primo piano non confermata, al secondo confermata.', risposte: COMPLETE, assegnata: true, orarioScelto: true, scenario: { emailConfermataAlTentativo: 2 } },
  { nome: 'Reinvio con troppi invii', descrizione: 'Account creato; "Invia di nuovo l\'email" (dopo 60 secondi) risponde con il limite di invii.', risposte: COMPLETE, assegnata: true, orarioScelto: true, scenario: { reinvio: 'limiteInvio' } },
  { nome: 'Orario non più disponibile', descrizione: 'Già assegnata; "Continua" su data e ora risponde slot_in_past una volta: messaggio e orari riletti.', risposte: COMPLETE, assegnata: true, scenario: { errori: { orario: 'slot_in_past' }, volte: { orario: 1 } } },
  { nome: 'Orari non leggibili', descrizione: 'Già assegnata; la lettura degli orari fallisce due volte: errore con "Riprova", che poi riesce.', risposte: COMPLETE, assegnata: true, scenario: { errori: { orari: 'internal_error' }, volte: { orari: 2 } } },
  { nome: 'Nessun orario', descrizione: 'Già assegnata; la nutrizionista non ha orari nei prossimi 14 giorni.', risposte: COMPLETE, assegnata: true, scenario: { orari: [] } },
];

/** Solo in sviluppo: percorsi di prova della prenotazione in app (nuova journey, Fase 3, lotto A). */
export default function PrenotaDiSviluppo() {
  const router = useRouter();
  const apri = (prova: Prova | null) => {
    impostaProvaPrenota(prova ? { scenario: prova.scenario ?? {}, copia: prova.risposte ? { risposte: JSON.parse(JSON.stringify(prova.risposte)) as Risposte, assegnata: prova.assegnata ?? false, orarioScelto: prova.orarioScelto ?? false } : null } : null);
    router.push('/prenota');
  };
  return (
    <SafeAreaView style={stili.pagina} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={stili.elenco}>
        <Testo stile="accentoSerif">Prenotazione in app</Testo>
        <Testo stile="caption" colore={colori.testo.secondario}>
          Client finto: nessuna rete, nessuna scrittura. Ogni prova apre l&apos;introduzione; tocca &quot;Inizia&quot;.
        </Testo>
        {PROVE.map((prova) => (
          <Pulsante key={prova.nome} etichetta={prova.nome} livello="secondario" accessibilityHint={prova.descrizione} onPress={() => apri(prova)} />
        ))}
        <Pulsante
          etichetta="Conferma della consulenza (seguito finto)"
          livello="secondario"
          onPress={() => {
            impostaSeguitoFinto({ nome: 'Maria Rossi', email: 'maria.rossi@email.it', telefono: '333 1234567', nutrizionista: { nome: 'Dott.ssa Ludovica Damiani', foto: null, qualifica: 'Biologa Nutrizionista', numeroAlbo: 'AA_088614' }, orario: null });
            router.push('/sviluppo/prenota-seguito');
          }}
        />
        <Pulsante etichetta="Come dal login (copia nel portachiavi)" livello="terziario" onPress={() => apri(null)} />
        <Pulsante etichetta="Cancella la copia dal portachiavi" livello="terziario" onPress={() => void svuotaPrenota()} />
        {PROVE.map((prova) => (
          <Testo key={prova.nome} stile="caption" colore={colori.testo.secondario}>
            {`${prova.nome}: ${prova.descrizione}`}
          </Testo>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const stili = StyleSheet.create({
  pagina: { flex: 1, backgroundColor: colori.sfondo.pagina },
  elenco: { paddingHorizontal: margine.pagina, paddingVertical: spazio[16], gap: spazio[12] },
});

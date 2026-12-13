import { TESTI_CONFERMA } from '@/core/prenotazione/conferma';
import { TESTI_RIPRENOTA, type MessaggioRiprenota } from '@/core/prenotazione/pagamento';
import { inizialiNome } from '@/core/account/account';
import type { Genere, Profilo } from '@/core/stato/stato';
import { SchermataStatoSupporto, type SchermataStatoSupportoProps } from '@/ui/schermate/SchermataStatoSupporto';
import { TitoloAccento } from '@/ui/schermate/TitoloAccento';
import { Testo } from '@/ui/Testo';

type Azioni = Pick<SchermataStatoSupportoProps, 'onAccount' | 'onEsci' | 'onEmailSupporto' | 'onTelefonoSupporto' | 'onNutrizionista' | 'sovrapposti'>;
export type SchermataStatoProps = Azioni & { profilo: Profilo };

/** Saluto declinato per genere (clients.gender: female | male | other | null). */
function bentornata(genere: Genere | null): string {
  if (genere === 'female') return 'Bentornata ';
  if (genere === 'male') return 'Bentornato ';
  return 'Ciao ';
}
/** Card "Il tuo account" dal profilo (nome completo e iniziali). */
function account(profilo: Profilo): { nomeCompleto: string; iniziali: string } {
  return { nomeCompleto: profilo.nomeCompleto, iniziali: inizialiNome(profilo.nomeCompleto) };
}

// Schermate bloccate della nuova journey (Figma, sezione "13 · Nuova journey · Stati e riprenotazione"). "Scegli un
// nuovo orario" (Journey 8) c'è dalla Fase 4a; "Riprenota la consulenza" (Journey 5 e 6) dalla Fase 4b: apre il pannello
// degli orari e chiede il link per email. Regola degli store: in questi stati nessun riferimento al pagamento.

/** "Riprenota la consulenza" e il messaggio dell'ultimo esito, nella zona dei pulsanti (Journey · 5 e · 6). */
type Riprenota = { onRiprenota?: () => void; messaggio?: MessaggioRiprenota | null };

/** Journey · 4 · Consulenza svolta, percorso da attivare (Figma 1043:9396) — stato H. */
export function SchermataPercorsoNonAttivo({ profilo, ...azioni }: SchermataStatoProps) {
  return (
    <SchermataStatoSupporto
      titolo={<TitoloAccento prima="Ciao " accento={`${profilo.nome},`} />}
      testo="la consulenza è conclusa, ti abbiamo inviato un'email con i prossimi step."
      nutrizionista={profilo.nutrizionista}
      account={account(profilo)}
      {...azioni}
    />
  );
}

/** Journey · 6 · Consulenza non svolta o annullata con meno di 24 ore (Figma 1043:9532) — stato I. */
export function SchermataConsulenzaNonSvolta({ profilo, onRiprenota, messaggio, ...azioni }: SchermataStatoProps & Riprenota) {
  return (
    <SchermataStatoSupporto
      titolo={<TitoloAccento prima="Ciao " accento={`${profilo.nome},`} />}
      testo="sembra che la tua consulenza non si sia svolta. Puoi prenotarne una nuova con la tua nutrizionista."
      azione={{ etichetta: TESTI_RIPRENOTA.riprenota, onPress: onRiprenota }}
      messaggio={messaggio}
      nutrizionista={profilo.nutrizionista}
      account={account(profilo)}
      {...azioni}
    />
  );
}

/**
 * Journey · 8 · Consulenza annullata con preavviso (Figma 1043:9668) — stato M. "Scegli un nuovo orario" apre il
 * pannello della riprenotazione gratuita (Journey · 9, Fase 4a).
 */
export function SchermataConsulenzaAnnullata({ profilo, onScegliOrario, ...azioni }: SchermataStatoProps & { onScegliOrario?: () => void }) {
  return (
    <SchermataStatoSupporto
      titolo={<TitoloAccento prima="Ciao " accento={`${profilo.nome},`} />}
      testo="la consulenza è stata annullata. Scegli un nuovo orario con la tua nutrizionista."
      azione={{ etichetta: TESTI_CONFERMA.scegliNuovo, onPress: onScegliOrario }}
      nutrizionista={profilo.nutrizionista}
      account={account(profilo)}
      {...azioni}
    />
  );
}

/**
 * Journey · 12 · Situazione non riconosciuta (Figma 1076:9957) — stato O: il database dichiara una situazione che questa
 * versione dell'app non conosce e non dà l'app completa. Stesso impianto delle altre schermate bloccate.
 */
export function SchermataSituazioneNonRiconosciuta({ profilo, ...azioni }: SchermataStatoProps) {
  return (
    <SchermataStatoSupporto
      titolo={<TitoloAccento prima="Ciao " accento={`${profilo.nome},`} />}
      testo="per qualsiasi informazione sul tuo percorso scrivici, ti rispondiamo noi."
      nutrizionista={profilo.nutrizionista}
      account={account(profilo)}
      {...azioni}
    />
  );
}

/** Journey · 5 · Percorso concluso (Figma 1043:9464) — stato K. */
export function SchermataPercorsoConcluso({ profilo, onRiprenota, messaggio, ...azioni }: SchermataStatoProps & Riprenota) {
  return (
    <SchermataStatoSupporto
      titolo={<TitoloAccento prima={bentornata(profilo.genere)} accento={`${profilo.nome},`} />}
      testo="il tuo percorso si è concluso. Se vuoi ripartire, prenota una nuova consulenza con la tua nutrizionista."
      azione={{ etichetta: TESTI_RIPRENOTA.riprenota, onPress: onRiprenota }}
      messaggio={messaggio}
      nutrizionista={profilo.nutrizionista}
      account={account(profilo)}
      {...azioni}
    />
  );
}

/** Stati · 11 · Account non collegato (Figma 558:4316) — stato L: nessun profilo, solo "Esci". */
export function SchermataAccountNonCollegato(azioni: Omit<Azioni, 'onAccount' | 'onNutrizionista'>) {
  return (
    <SchermataStatoSupporto
      titolo={
        <Testo stile="h2" accessibilityRole="header">
          Non troviamo il tuo percorso
        </Testo>
      }
      testo="Il tuo account esiste, ma non è collegato a un percorso Balanced. Scrivici e lo sistemiamo subito."
      {...azioni}
    />
  );
}

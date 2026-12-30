// Aggiornamenti senza store (EAS Update, versione 1.2.0): unico punto dell'app che importa `expo-updates`.
//
// L'app non pilota nulla: non chiede aggiornamenti, non mostra messaggi, non si riavvia da sola. Fa tutto il modulo
// nativo con la configurazione di app.json (`updates`): all'avvio parte subito con il codice che ha già sul telefono
// (`fallbackToCacheTimeout: 0`, l'avvio non aspetta mai la rete), in secondo piano controlla il canale della build e
// scarica l'eventuale aggiornamento, che vale dal riavvio successivo. Nelle build di sviluppo è spento.
//
// Qui si leggono soltanto le costanti del modulo: il canale della build (per la proprietà `ambiente` degli eventi di
// analisi) e, per la pagina di sviluppo del monitoraggio, quale codice sta girando.
import * as Updates from 'expo-updates';

/**
 * Canale di aggiornamento della build (`production` o `preview`, dal profilo di eas.json); null nelle build di sviluppo
 * e nelle build di rilascio fatte in locale. È scritto nella parte nativa: resta giusto anche dopo un aggiornamento,
 * quando `extra.profiloBuild` è quello di chi ha pubblicato l'aggiornamento e non quello della build.
 */
export function canaleAggiornamenti(): string | null {
  return typeof Updates.channel === 'string' && Updates.channel.length > 0 ? Updates.channel : null;
}

/** Per la pagina di sviluppo: che codice sta girando (quello della build o un aggiornamento scaricato). */
export function infoAggiornamenti(): string {
  return [
    `attivi: ${Updates.isEnabled ? 'sì' : 'no'}`,
    `canale: ${canaleAggiornamenti() ?? '—'}`,
    `versione di runtime: ${Updates.runtimeVersion ?? '—'}`,
    `codice: ${Updates.isEmbeddedLaunch ? 'quello della build' : 'aggiornamento scaricato'}`,
    `id: ${Updates.updateId ?? '—'}`,
    `avvio di emergenza: ${Updates.isEmergencyLaunch ? 'sì' : 'no'}`,
  ].join('\n');
}

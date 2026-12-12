// Flusso del questionario della prima prenotazione in app (nuova journey, Fase 3, lotto A): l'orchestrazione che nel
// funnel vive nel componente ~/Desktop/onboarding-v2/src/ui/pages/Questionnaire.tsx, qui in TypeScript puro con client,
// archivio, attese e orologio iniettati (così i test lo percorrono senza rete né timer veri). Stessi comportamenti:
// - lead creato al tocco su "Inizia" (utm_source = "app"), un `update` a ogni "Avanti" con la copia locale aggiornata
//   solo dopo un salvataggio riuscito;
// - errori temporanei (network_error, internal_error): due ripetizioni silenziose a 300 e 900 ms, poi si procede
//   comunque senza aggiornare la copia; errori di ciclo di vita (lead_not_found, lead_not_open, lead_expired): a metà
//   percorso "Percorso scaduto", alla ripresa iniziale ritorno silenzioso all'introduzione con la copia cancellata;
// - intermezzo tra il gruppo q6 e q7, solo andando avanti e tornando indietro da q7 (mai alla ripresa);
// - anteprima: una sola chiamata, attesa minima 2,5 s, qualunque altro errore (tempo massimo compreso) → frasi di riserva;
// - assegnazione solo dal tocco su "Scopri la nutrizionista e prenota" (o alla ripresa di chi era già assegnato): attesa
//   minima 1,5 s, una ripetizione dopo 300 ms, poi "Nessuna disponibilità";
// - orario: letto all'apertura di "Data e ora" (una ripetizione dopo 300 ms), salvato sul lead su "Continua".
// Lotto B: account con client-signup-v3 (un solo tentativo per tocco, mai ripetizioni), poi "Controlla la tua email" con
// il reinvio e il rientro automatico. Per il rientro email e password restano SOLO in memoria, dentro questo flusso:
// al ritorno in primo piano si prova ad accedere; se l'email è confermata la fase diventa `entrato` (chi usa il flusso
// porta allo smistamento, cioè alla conferma della consulenza), altrimenti si resta dove si è. Alla creazione
// dell'account la copia del percorso sul telefono si cancella; chiudendo la schermata o l'app le credenziali si perdono.
import { alternaScelta, sceltaAncoraValida, type OrarioDisponibile, type StatoOrari } from '../prenotazione/orari.ts';
import { ATTESA_REINVIO_ACCOUNT_SECONDI, CAMPI_VUOTI, datiRegistrazione, esitoRegistrazione, TESTI_ACCOUNT, validaAccount, type CampiAccount, type CampoAccount, type EsitoRegistrazione } from './account.ts';
import type { EsitoPrenota } from '../analisi/eventi.ts';
import { UTM_APP, type AccessoPrenota, type ClientPrenota } from './client.ts';
import { domandaPerId, type IdDomanda } from './domande.ts';
import { leggiCopia, puntoDiRipresa, serializzaCopia, type CopiaPrenota } from './ripresa.ts';
import { alternaRisposta, selezioneSalvata, selezioneValida, valorePerServer } from './selezione.ts';
import { passoPrecedente, passoSuccessivo, potaRisposteDipendenti, PRIMO_PASSO_DOPO_INTERMEZZO } from './sequenza.ts';
import { ANTEPRIMA_DI_RISERVA } from './testi.ts';
import type { EsitoApi, NutrizionistaAssegnata, Risposte } from './tipi.ts';

/** Temporanei: si riprova in silenzio, poi si procede comunque (mai perdere ciò che la persona ha scelto). */
export const CODICI_TEMPORANEI: readonly string[] = ['network_error', 'internal_error'];
/** Ciclo di vita del lead: token e copia non valgono più. */
export const CODICI_CICLO_DI_VITA: readonly string[] = ['lead_not_found', 'lead_not_open', 'lead_expired'];
export const RITARDI_RIPETIZIONE_MS: readonly number[] = [300, 900];
/** Durata minima dell'attesa dell'anteprima, anche a risposta immediata (anteprima già salvata sul server). */
export const ATTESA_MINIMA_ANTEPRIMA_MS = 2500;
/** Durata minima dell'attesa dell'assegnazione: niente lampo quando il server risponde subito. */
export const ATTESA_MINIMA_ASSEGNAZIONE_MS = 1500;

export type ErroreOrario = 'nonDisponibile' | 'generico';

export type FasePrenota =
  | { tipo: 'introduzione'; avvio: boolean; errore: boolean }
  | { tipo: 'domanda'; passo: IdDomanda; selezione: string[]; salvataggio: boolean; errore: boolean }
  /** `passo` resta l'ultima domanda del gruppo q6: la barra non avanza. */
  | { tipo: 'intermezzo'; passo: IdDomanda }
  | { tipo: 'attesaAnteprima' }
  | { tipo: 'anteprima'; supporto: string[]; piano: string[]; riserva: boolean }
  | { tipo: 'attesaAssegnazione' }
  | { tipo: 'nutrizionista'; nutrizionista: NutrizionistaAssegnata }
  | { tipo: 'dataOra'; nutrizionista: NutrizionistaAssegnata; orari: StatoOrari; scheda: number; scelta: OrarioDisponibile | null; invio: boolean; errore: ErroreOrario | null }
  /**
   * "Crea il tuo account". `nutrizionista` è null solo dopo la ripresa dalla copia (nessuna chiamata all'apertura).
   * Come nel funnel: `errori` (validazioni per campo) compaiono solo al tocco su "Crea account e prenota" e ognuno
   * sparisce quando si modifica il suo campo; `avviso` (messaggio nella zona del pulsante) compare dopo un tentativo non
   * riuscito e resta finché non si tocca di nuovo il pulsante; `richiamo` chiede di portare in vista il primo campo in
   * errore; `emailEsistente` è la variante con "Accedi alla tua area personale".
   */
  | { tipo: 'account'; nutrizionista: NutrizionistaAssegnata | null; campi: CampiAccount; consenso: boolean; errori: Partial<Record<CampoAccount, string>>; avviso: string | null; invio: boolean; emailEsistente: boolean; richiamo: { campo: CampoAccount; volta: number } | null }
  /** "Controlla la tua email": `reinvioDalle` è l'istante da cui si può reinviare; `verifica` = accesso di rientro in corso. */
  | { tipo: 'controllaEmail'; email: string; reinvioDalle: number; reinvio: boolean; esitoReinvio: 'inviata' | 'troppi' | 'errore' | null; verifica: boolean }
  /** Email confermata e accesso riuscito: si esce dal flusso verso lo smistamento (conferma della consulenza). */
  | { tipo: 'entrato' }
  | { tipo: 'nessunaDisponibilita' }
  | { tipo: 'scaduto' };

export type StatoPrenota = { fase: FasePrenota; risposte: Risposte };

/** Dove stanno token e copia delle risposte (nell'app: il portachiavi). */
export type ArchivioPrenota = { leggi(): Promise<string | null>; scrivi(valore: string): Promise<void>; rimuovi(): Promise<void> };

export type DipendenzeFlusso = {
  client: ClientPrenota;
  /** Accesso e reinvio di Auth per il rientro automatico. */
  accesso: AccessoPrenota;
  archivio: ArchivioPrenota;
  attendi?: (ms: number) => Promise<void>;
  adesso?: () => number;
  /** Segnalazione di un esito inatteso: solo il punto e il codice del server, mai un contenuto. */
  registra?: (punto: string, codice: string) => void;
  /** Esito da misurare (evento `prenota_esito` del piano di traccia): solo il nome, mai un dato. */
  esito?: (esito: EsitoPrenota) => void;
};

export type FlussoPrenota = {
  stato(): StatoPrenota;
  ascolta(ascoltatore: () => void): () => void;
  /** "Inizia": riprende il percorso salvato sul telefono, altrimenti crea il lead. */
  inizia(): Promise<void>;
  /** Tocco su una risposta della domanda corrente. */
  tocca(chiave: string): void;
  /** "Avanti" (o "Completa e vedi anteprima"): salva la risposta e passa oltre. */
  avanti(): Promise<void>;
  /** "Continua" dell'intermezzo. */
  continua(): void;
  /** "Indietro" (pulsante o tasto di sistema). Falso se da qui si esce dal flusso (lo decide chi chiama). */
  indietro(): boolean;
  /** "Scopri la nutrizionista e prenota". */
  scopriNutrizionista(): Promise<void>;
  /** "Scegli data e ora". */
  scegliDataEOra(): void;
  scheda(indice: number): void;
  orario(orario: OrarioDisponibile): void;
  riprovaOrari(): void;
  /** "Continua" di data e ora: registra l'orario desiderato sul lead. */
  confermaOrario(): Promise<void>;
  /** Modifica di un campo del modulo dell'account. */
  campo(nome: CampoAccount, valore: string): void;
  /** Casella "Accetto i Termini e l'Informativa privacy". */
  consenso(accettato: boolean): void;
  /** "Crea account e prenota": un solo tentativo per tocco. */
  creaAccount(): Promise<void>;
  /** "Invia di nuovo l'email". */
  reinvia(): Promise<void>;
  /** L'app è tornata in primo piano: su "Controlla la tua email" prova ad accedere con le credenziali in memoria. */
  ritornoInPrimoPiano(): Promise<void>;
  /** "Ricomincia" del percorso scaduto: cancella token e copia e torna all'introduzione. */
  ricomincia(): Promise<void>;
  /** Uscita dalla schermata: le risposte ancora in viaggio non cambiano più lo stato. */
  chiudi(): void;
};

/** Ordine dei campi del modulo (il primo in errore viene portato in vista, come nel funnel). */
const ORDINE_CAMPI: readonly CampoAccount[] = ['nome', 'email', 'telefono', 'password'];
/** Esito della creazione dell'account → esito misurato; il percorso scaduto si vede dal passo `percorso_scaduto`. */
const ESITO_MISURATO: Record<EsitoRegistrazione, EsitoPrenota | null> = {
  creato: 'account_creato',
  emailEsistente: 'email_gia_registrata',
  datiNonValidi: 'dati_non_validi',
  consensoMancante: 'dati_non_validi',
  incompleto: 'errore_account',
  riprova: 'errore_account',
  scaduto: null,
};
const INTRODUZIONE: FasePrenota = { tipo: 'introduzione', avvio: false, errore: false };
const pausa = (ms: number) => new Promise<void>((risolvi) => setTimeout(risolvi, ms));

function treFrasi(valore: unknown): valore is string[] {
  return Array.isArray(valore) && valore.length > 0 && valore.every((f) => typeof f === 'string' && f.trim() !== '');
}

export function creaFlussoPrenota({ client, accesso, archivio, attendi = pausa, adesso = Date.now, registra = () => {}, esito: misuraEsito = () => {} }: DipendenzeFlusso): FlussoPrenota {
  let stato: StatoPrenota = { fase: INTRODUZIONE, risposte: {} };
  let token: string | null = null;
  let segni = { assegnata: false, orarioScelto: false };
  /** Esito dell'anteprima, solo in memoria: la fonte è il server, sul telefono non si salva mai. */
  let anteprima: Extract<FasePrenota, { tipo: 'anteprima' }> | null = null;
  /** Email e password appena inserite, per il rientro automatico: solo qui, in memoria, mai altrove. */
  let credenziali: { email: string; password: string } | null = null;
  let inVolo = false;
  /** Cambia a ogni ripartenza o chiusura: una risposta arrivata dopo si ignora. */
  let generazione = 0;
  const ascoltatori = new Set<() => void>();

  const imposta = (fase: FasePrenota, risposte: Risposte = stato.risposte) => {
    stato = { fase, risposte };
    for (const ascoltatore of ascoltatori) ascoltatore();
  };
  const modificaFase = <T extends FasePrenota['tipo']>(tipo: T, modifica: (fase: Extract<FasePrenota, { tipo: T }>) => FasePrenota) => {
    if (stato.fase.tipo === tipo) imposta(modifica(stato.fase as Extract<FasePrenota, { tipo: T }>));
  };

  async function salvaCopia(risposte: Risposte): Promise<void> {
    if (!token) return;
    const copia: CopiaPrenota = { token, risposte, ...segni, salvatoIl: adesso() };
    await archivio.scrivi(serializzaCopia(copia)).catch(() => registra('copia', 'scrittura_fallita'));
  }

  async function azzera(): Promise<void> {
    generazione += 1;
    token = null;
    segni = { assegnata: false, orarioScelto: false };
    anteprima = null;
    credenziali = null;
    inVolo = false;
    await archivio.rimuovi().catch(() => registra('copia', 'rimozione_fallita'));
    imposta(INTRODUZIONE, {});
  }

  /** Chiamata con le ripetizioni silenziose sugli errori temporanei. */
  async function conRipetizioni<T>(chiama: () => Promise<EsitoApi<T>>, ritardi: readonly number[]): Promise<EsitoApi<T>> {
    let esito = await chiama();
    for (const ritardo of ritardi) {
      if (esito.ok || !CODICI_TEMPORANEI.includes(esito.code)) break;
      await attendi(ritardo);
      esito = await chiama();
    }
    return esito;
  }

  const apriDomanda = (passo: IdDomanda, risposte: Risposte = stato.risposte) =>
    imposta({ tipo: 'domanda', passo, selezione: selezioneSalvata(domandaPerId(passo), risposte), salvataggio: false, errore: false }, risposte);

  /** Errore di ciclo di vita: a metà percorso la schermata "Percorso scaduto", alla ripresa iniziale il ritorno silenzioso. */
  async function cicloDiVita(punto: string, codice: string, ripresa: boolean): Promise<void> {
    registra(punto, codice);
    if (ripresa) await azzera();
    else imposta({ tipo: 'scaduto' });
  }

  async function avviaAnteprima(ripresa: boolean): Promise<void> {
    if (anteprima) return imposta(anteprima);
    if (!token || inVolo) return;
    const g = generazione;
    inVolo = true;
    imposta({ tipo: 'attesaAnteprima' });
    try {
      const inizio = adesso();
      const esito = await client.generaAnteprima(token);
      const resto = ATTESA_MINIMA_ANTEPRIMA_MS - (adesso() - inizio);
      if (resto > 0) await attendi(resto);
      if (g !== generazione) return;
      if (esito.ok && treFrasi(esito.data?.preview?.support_bullets) && treFrasi(esito.data.preview.diet_bullets)) {
        anteprima = { tipo: 'anteprima', supporto: esito.data.preview.support_bullets, piano: esito.data.preview.diet_bullets, riserva: false };
      } else if (!esito.ok && CODICI_CICLO_DI_VITA.includes(esito.code)) {
        inVolo = false;
        return await cicloDiVita('anteprima', esito.code, ripresa);
      } else {
        // generation_failed, tempo massimo, rete, risposta fuori formato: frasi di riserva, senza alcun segnale a schermo.
        registra('anteprima', esito.ok ? 'risposta_non_valida' : esito.code);
        anteprima = { tipo: 'anteprima', supporto: [...ANTEPRIMA_DI_RISERVA.supporto], piano: [...ANTEPRIMA_DI_RISERVA.piano], riserva: true };
      }
      imposta(anteprima);
    } finally {
      if (g === generazione) inVolo = false;
    }
  }

  async function avviaAssegnazione(ripresa: boolean): Promise<void> {
    if (!token || inVolo) return;
    const g = generazione;
    const gettone = token;
    inVolo = true;
    imposta({ tipo: 'attesaAssegnazione' });
    try {
      const inizio = adesso();
      const esito = await conRipetizioni(() => client.assegnaNutrizionista(gettone), RITARDI_RIPETIZIONE_MS.slice(0, 1));
      const resto = ATTESA_MINIMA_ASSEGNAZIONE_MS - (adesso() - inizio);
      if (resto > 0) await attendi(resto);
      if (g !== generazione) return;
      if (esito.ok && esito.data?.nutritionist?.id) {
        segni = { ...segni, assegnata: true };
        await salvaCopia(stato.risposte);
        imposta({ tipo: 'nutrizionista', nutrizionista: esito.data.nutritionist });
      } else if (!esito.ok && CODICI_CICLO_DI_VITA.includes(esito.code)) {
        inVolo = false;
        await cicloDiVita('assegnazione', esito.code, ripresa);
      } else {
        // 503 no_nutritionist_available oppure temporanei esauriti: per la persona effetto e azione sono gli stessi.
        registra('assegnazione', esito.ok ? 'risposta_non_valida' : esito.code);
        imposta({ tipo: 'nessunaDisponibilita' });
      }
    } finally {
      if (g === generazione) inVolo = false;
    }
  }

  async function caricaOrari(): Promise<void> {
    if (stato.fase.tipo !== 'dataOra') return;
    const g = generazione;
    const id = stato.fase.nutrizionista.id;
    modificaFase('dataOra', (fase) => ({ ...fase, orari: { tipo: 'caricamento' } }));
    // La lettura degli orari si ripete una volta dopo 300 ms su qualunque errore, come il selettore del funnel.
    let esito = await client.orari(id);
    if (!esito.ok) {
      await attendi(RITARDI_RIPETIZIONE_MS[0] ?? 0);
      esito = await client.orari(id);
    }
    if (g !== generazione) return;
    modificaFase('dataOra', (fase) => (esito.ok ? { ...fase, orari: { tipo: 'pronto', orari: esito.data }, scelta: sceltaAncoraValida(fase.scelta, esito.data) } : { ...fase, orari: { tipo: 'errore' } }));
    if (!esito.ok) registra('orari', esito.code);
  }

  const apriAccount = (nutrizionista: NutrizionistaAssegnata | null, risposte: Risposte = stato.risposte) =>
    imposta({ tipo: 'account', nutrizionista, campi: CAMPI_VUOTI, consenso: false, errori: {}, avviso: null, invio: false, emailEsistente: false, richiamo: null }, risposte);

  const apriDataOra = (nutrizionista: NutrizionistaAssegnata) => {
    imposta({ tipo: 'dataOra', nutrizionista, orari: { tipo: 'caricamento' }, scheda: 0, scelta: null, invio: false, errore: null });
    void caricaOrari();
  };

  /** "Indietro" dal segnaposto dell'account: il profilo, se manca (ripresa dalla copia), si recupera con l'assegnazione idempotente. */
  async function tornaADataOra(nutrizionista: NutrizionistaAssegnata | null): Promise<void> {
    if (nutrizionista) return apriDataOra(nutrizionista);
    if (!token || inVolo) return;
    const g = generazione;
    const gettone = token;
    inVolo = true;
    try {
      const esito = await conRipetizioni(() => client.assegnaNutrizionista(gettone), RITARDI_RIPETIZIONE_MS.slice(0, 1));
      if (g !== generazione) return;
      if (esito.ok && esito.data?.nutritionist?.id) apriDataOra(esito.data.nutritionist);
      else if (!esito.ok && CODICI_CICLO_DI_VITA.includes(esito.code)) await cicloDiVita('profilo', esito.code, false);
      else registra('profilo', esito.ok ? 'risposta_non_valida' : esito.code);
    } finally {
      if (g === generazione) inVolo = false;
    }
  }

  return {
    stato: () => stato,
    ascolta(ascoltatore) {
      ascoltatori.add(ascoltatore);
      return () => ascoltatori.delete(ascoltatore);
    },

    async inizia() {
      if (stato.fase.tipo !== 'introduzione' || stato.fase.avvio) return;
      const g = generazione;
      imposta({ tipo: 'introduzione', avvio: true, errore: false });
      const copia = leggiCopia(await archivio.leggi().catch(() => null), adesso());
      if (g !== generazione) return;
      if (copia) {
        misuraEsito('percorso_ripreso');
        token = copia.token;
        segni = { assegnata: copia.assegnata, orarioScelto: copia.orarioScelto };
        const punto = puntoDiRipresa(copia);
        if (punto.tipo === 'domanda') apriDomanda(punto.passo, copia.risposte);
        else if (punto.tipo === 'account') apriAccount(null, copia.risposte);
        else {
          stato = { fase: stato.fase, risposte: copia.risposte };
          await (punto.tipo === 'assegnazione' ? avviaAssegnazione(true) : avviaAnteprima(true));
        }
        return;
      }
      // Nessun percorso valido sul telefono (assente, malformato o scaduto): si cancella e si crea un lead nuovo.
      await archivio.rimuovi().catch(() => {});
      const esito = await client.crea({ utm: UTM_APP });
      if (g !== generazione) return;
      if (!esito.ok || typeof esito.data?.session_token !== 'string' || esito.data.session_token === '') {
        registra('crea', esito.ok ? 'risposta_non_valida' : esito.code);
        return imposta({ tipo: 'introduzione', avvio: false, errore: true });
      }
      token = esito.data.session_token;
      segni = { assegnata: false, orarioScelto: false };
      await salvaCopia({});
      apriDomanda('q1', {});
    },

    tocca(chiave) {
      modificaFase('domanda', (fase) => (fase.salvataggio ? fase : { ...fase, selezione: alternaRisposta(domandaPerId(fase.passo), fase.selezione, chiave), errore: false }));
    },

    async avanti() {
      const fase = stato.fase;
      if (fase.tipo !== 'domanda' || fase.salvataggio || inVolo || !token) return;
      const domanda = domandaPerId(fase.passo);
      if (!selezioneValida(domanda, fase.selezione)) return;
      const g = generazione;
      const gettone = token;
      const valore = valorePerServer(domanda, fase.selezione);
      inVolo = true;
      imposta({ ...fase, salvataggio: true, errore: false });
      try {
        const esito = await conRipetizioni(() => client.salvaRisposta(gettone, domanda.campo, valore), RITARDI_RIPETIZIONE_MS);
        if (g !== generazione) return;
        if (!esito.ok && CODICI_CICLO_DI_VITA.includes(esito.code)) return await cicloDiVita('risposta', esito.code, false);
        if (!esito.ok && !CODICI_TEMPORANEI.includes(esito.code)) {
          // invalid_field, invalid_input o codici ignoti: con i vocabolari allineati non deve accadere. Non si avanza.
          registra('risposta', esito.code);
          return imposta({ ...fase, salvataggio: false, errore: true });
        }
        const risposte = potaRisposteDipendenti({ ...stato.risposte, [domanda.campo]: valore });
        // Temporaneo dopo le ripetizioni: si procede senza aggiornare la copia (alla ripresa la domanda sarà da rifare).
        if (esito.ok) await salvaCopia(risposte);
        else registra('risposta', esito.code);
        const successivo = passoSuccessivo(fase.passo, risposte);
        inVolo = false;
        if (successivo === PRIMO_PASSO_DOPO_INTERMEZZO) imposta({ tipo: 'intermezzo', passo: fase.passo }, risposte);
        else if (successivo === 'fine') {
          stato = { fase: stato.fase, risposte };
          await avviaAnteprima(false);
        } else if (successivo !== 'intro') apriDomanda(successivo, risposte);
      } finally {
        if (g === generazione) inVolo = false;
      }
    },

    continua() {
      if (stato.fase.tipo !== 'intermezzo') return;
      const successivo = passoSuccessivo(stato.fase.passo, stato.risposte);
      if (successivo !== 'intro' && successivo !== 'fine') apriDomanda(successivo);
    },

    indietro() {
      const fase = stato.fase;
      switch (fase.tipo) {
        case 'introduzione':
          return fase.avvio;
        case 'domanda': {
          if (fase.salvataggio) return true;
          const precedente = passoPrecedente(fase.passo, stato.risposte);
          if (precedente === 'intro' || precedente === 'fine') imposta(INTRODUZIONE);
          // Da q7 si ripresenta l'intermezzo, non l'ultima domanda del gruppo q6.
          else if (fase.passo === PRIMO_PASSO_DOPO_INTERMEZZO) imposta({ tipo: 'intermezzo', passo: precedente });
          else apriDomanda(precedente);
          return true;
        }
        case 'intermezzo':
          apriDomanda(fase.passo);
          return true;
        case 'nutrizionista':
          // Se l'anteprima è già in memoria nessuna chiamata; dopo una ripresa si legge quella salvata sul server.
          void avviaAnteprima(false);
          return true;
        case 'dataOra':
          if (!fase.invio) imposta({ tipo: 'nutrizionista', nutrizionista: fase.nutrizionista });
          return true;
        case 'account':
          if (!fase.invio) void tornaADataOra(fase.nutrizionista);
          return true;
        // "Controlla la tua email" non ha "Indietro": l'account esiste già, si esce solo entrando o chiudendo l'app.
        case 'controllaEmail':
        case 'entrato':
          return true;
        case 'attesaAnteprima':
        case 'attesaAssegnazione':
          return true;
        // Anteprima, nessuna disponibilità e percorso scaduto non hanno "Indietro" (come nel funnel): il tasto di
        // sistema di Android esce dal flusso, il percorso resta salvato.
        case 'anteprima':
        case 'nessunaDisponibilita':
        case 'scaduto':
          return false;
      }
    },

    async scopriNutrizionista() {
      if (stato.fase.tipo === 'anteprima') await avviaAssegnazione(false);
    },

    scegliDataEOra() {
      if (stato.fase.tipo === 'nutrizionista') apriDataOra(stato.fase.nutrizionista);
    },

    scheda(indice) {
      modificaFase('dataOra', (fase) => ({ ...fase, scheda: indice }));
    },

    orario(orario) {
      modificaFase('dataOra', (fase) => (fase.invio ? fase : { ...fase, scelta: alternaScelta(fase.scelta, orario), errore: null }));
    },

    riprovaOrari() {
      void caricaOrari();
    },

    async confermaOrario() {
      const fase = stato.fase;
      if (fase.tipo !== 'dataOra' || fase.invio || inVolo || !fase.scelta || !token) return;
      const g = generazione;
      const gettone = token;
      const scelta = fase.scelta;
      inVolo = true;
      imposta({ ...fase, invio: true, errore: null });
      try {
        const esito = await conRipetizioni(() => client.impostaOrario(gettone, scelta.date, scelta.time), RITARDI_RIPETIZIONE_MS);
        if (g !== generazione) return;
        if (esito.ok) {
          segni = { ...segni, orarioScelto: true };
          await salvaCopia(stato.risposte);
          return apriAccount(fase.nutrizionista);
        }
        if (CODICI_CICLO_DI_VITA.includes(esito.code)) return await cicloDiVita('orario', esito.code, false);
        registra('orario', esito.code);
        if (esito.code === 'slot_in_past' || esito.code === 'invalid_slot_format') {
          // Orario non più valido: messaggio sopra il pulsante e rilettura degli orari (la scelta cade se è sparita).
          modificaFase('dataOra', (f) => ({ ...f, invio: false, errore: 'nonDisponibile' }));
          return void caricaOrari();
        }
        // Non deve accadere (si arriva qui solo dalla pagina della nutrizionista): si torna lì.
        if (esito.code === 'nutritionist_not_assigned') return imposta({ tipo: 'nutrizionista', nutrizionista: fase.nutrizionista });
        modificaFase('dataOra', (f) => ({ ...f, invio: false, errore: 'generico' }));
      } finally {
        if (g === generazione) inVolo = false;
      }
    },

    campo(nome, valore) {
      modificaFase('account', (fase) => {
        if (fase.invio) return fase;
        const { [nome]: _tolto, ...errori } = fase.errori;
        // Modificando l'email la variante "già registrata" sparisce, come nel funnel.
        return { ...fase, campi: { ...fase.campi, [nome]: valore }, errori, emailEsistente: nome === 'email' ? false : fase.emailEsistente };
      });
    },

    consenso(accettato) {
      modificaFase('account', (fase) => (fase.invio ? fase : { ...fase, consenso: accettato }));
    },

    async creaAccount() {
      const fase = stato.fase;
      if (fase.tipo !== 'account' || fase.invio || inVolo || !fase.consenso || fase.emailEsistente || !token) return;
      const errori = validaAccount(fase.campi);
      // Con errori di validazione nessuna chiamata parte: messaggi sotto i campi e primo campo in errore portato in vista.
      const primo = ORDINE_CAMPI.find((campo) => errori[campo]);
      if (primo) {
        misuraEsito('dati_non_validi');
        return imposta({ ...fase, errori, avviso: null, richiamo: { campo: primo, volta: (fase.richiamo?.volta ?? 0) + 1 } });
      }
      const g = generazione;
      const dati = datiRegistrazione(fase.campi);
      inVolo = true;
      imposta({ ...fase, errori: {}, avviso: null, invio: true });
      try {
        // Un solo tentativo: la creazione dell'account non è idempotente (mai le ripetizioni delle altre chiamate).
        const esito = esitoRegistrazione(await client.registra(token, dati));
        if (g !== generazione) return;
        if (esito !== 'creato') registra('account', esito);
        const misurato = ESITO_MISURATO[esito];
        if (misurato) misuraEsito(misurato);
        switch (esito) {
          case 'creato':
            // L'account esiste: il percorso sul telefono non serve più e il lead è convertito. Le credenziali restano
            // in memoria per il rientro automatico.
            token = null;
            segni = { assegnata: false, orarioScelto: false };
            await archivio.rimuovi().catch(() => registra('copia', 'rimozione_fallita'));
            credenziali = { email: dati.email, password: dati.password };
            return imposta({ tipo: 'controllaEmail', email: dati.email, reinvioDalle: adesso() + ATTESA_REINVIO_ACCOUNT_SECONDI * 1000, reinvio: false, esitoReinvio: null, verifica: false });
          case 'emailEsistente':
            return imposta({ ...fase, invio: false, avviso: null, errori: { email: TESTI_ACCOUNT.emailEsistente }, emailEsistente: true, richiamo: { campo: 'email', volta: (fase.richiamo?.volta ?? 0) + 1 } });
          case 'scaduto':
            return imposta({ tipo: 'scaduto' });
          case 'incompleto':
            // Manca nutrizionista o orario sul lead (non deve accadere): si torna a "Data e ora".
            inVolo = false;
            return await tornaADataOra(fase.nutrizionista);
          case 'datiNonValidi':
            return imposta({ ...fase, invio: false, avviso: TESTI_ACCOUNT.datiNonValidi });
          case 'consensoMancante':
            return imposta({ ...fase, invio: false, avviso: TESTI_ACCOUNT.consensoMancante });
          case 'riprova':
            return imposta({ ...fase, invio: false, avviso: TESTI_ACCOUNT.riprova });
        }
      } finally {
        if (g === generazione) inVolo = false;
      }
    },

    async reinvia() {
      const fase = stato.fase;
      if (fase.tipo !== 'controllaEmail' || fase.reinvio || adesso() < fase.reinvioDalle) return;
      const g = generazione;
      imposta({ ...fase, reinvio: true, esitoReinvio: null });
      const esito = await accesso.reinvia(fase.email);
      if (g !== generazione) return;
      const prossimo = adesso() + ATTESA_REINVIO_ACCOUNT_SECONDI * 1000;
      // Inviata o limite raggiunto: riparte l'attesa; altro errore: si può riprovare subito.
      modificaFase('controllaEmail', (f) =>
        esito.ok ? { ...f, reinvio: false, esitoReinvio: 'inviata', reinvioDalle: prossimo } : esito.errore === 'limiteInvio' ? { ...f, reinvio: false, esitoReinvio: 'troppi', reinvioDalle: prossimo } : { ...f, reinvio: false, esitoReinvio: 'errore' },
      );
      if (!esito.ok) registra('reinvio', esito.errore);
    },

    async ritornoInPrimoPiano() {
      const fase = stato.fase;
      if (fase.tipo !== 'controllaEmail' || fase.verifica || !credenziali) return;
      const g = generazione;
      const { email, password } = credenziali;
      imposta({ ...fase, verifica: true });
      const esito = await accesso.accedi(email, password);
      if (g !== generazione) return;
      if (esito.ok) {
        credenziali = null;
        misuraEsito('rientro_automatico');
        return imposta({ tipo: 'entrato' });
      }
      // Email non ancora confermata (o rete assente): si resta su "Controlla la tua email", senza messaggi.
      if (esito.errore !== 'emailNonConfermata') registra('rientro', esito.errore);
      modificaFase('controllaEmail', (f) => ({ ...f, verifica: false }));
    },

    async ricomincia() {
      misuraEsito('percorso_ricominciato');
      await azzera();
    },

    chiudi() {
      generazione += 1;
      credenziali = null;
      inVolo = false;
    },
  };
}

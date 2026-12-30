// Esperimenti "Partire bene" e "Non fermarsi" (30/12/2026): la card di Oggi con un messaggio diverso e il pannello
// "Bello rivederti" alla ripresa dopo una pausa. Giorni, soglie e regole stanno nel database (campo calcolato
// `stato_percorso` di clients, migrazione 20261230194524_percorso_diario): qui si traduce soltanto ciò che arriva.
// Nessun conteggio di giorni, nessuna data confrontata con oggi, nessuna eccezione per cliente.
// Testi e chiavi stanno tutti in questo file.

/** Campo calcolato `stato_percorso` di clients, così come arriva (può essere null o avere una forma che non conosciamo). */
export type StatoPercorsoRiga = { percorso?: unknown; giorno?: unknown; card?: unknown; ripresa_il?: unknown };

/** Valori di `stato_percorso.card` che questa versione conosce. Un valore nuovo nel database vale "card di oggi". */
export const CHIAVI_CARD = ['inizia_piano', 'riparti', 'non_perfetti', 'progressi'] as const;
export type ChiaveCard = (typeof CHIAVI_CARD)[number];

/** Ciò che l'app usa dello stato del percorso: il messaggio della card e il giorno della ripresa (`YYYY-MM-DD`). */
export type Percorso = { card: ChiaveCard | null; ripresaIl: string | null };

const DATA = /^\d{4}-\d{2}-\d{2}$/;

function chiaveCard(valore: unknown): ChiaveCard | null {
  return typeof valore === 'string' && (CHIAVI_CARD as readonly string[]).includes(valore) ? (valore as ChiaveCard) : null;
}

function giorno(valore: unknown): string | null {
  return typeof valore === 'string' && DATA.test(valore) ? valore : null;
}

/**
 * `stato_percorso` nel modello dell'app. null quando il campo è null, assente (copie salvate dalla 1.1.0), fuori formato
 * o non porta nulla che questa versione sappia usare: in tutti questi casi l'app si comporta come prima degli esperimenti.
 */
export function percorsoDaRiga(riga: unknown): Percorso | null {
  if (!riga || typeof riga !== 'object' || Array.isArray(riga)) return null;
  const { card, ripresa_il } = riga as StatoPercorsoRiga;
  const percorso: Percorso = { card: chiaveCard(card), ripresaIl: giorno(ripresa_il) };
  return percorso.card === null && percorso.ripresaIl === null ? null : percorso;
}

/** Titolo con la parola in corsivo serif (le tre parti di `TitoloAccento`). */
export type TitoloPercorso = { prima: string; accento: string; dopo?: string };
export type MessaggioCard = { titolo: TitoloPercorso; sottotitolo: string };

const SOTTOTITOLO_CONDIVIDI = 'Condividi la giornata con la tua nutrizionista.';

/**
 * Titolo e sottotitolo della card per chiave (Figma "🧪 App iOS Android · Esperimenti": 1208:461, 1198:10641,
 * 1198:10708, 1198:10775). Con il nome, in corsivo c'è il nome; senza nome l'ultima parola.
 */
export const CARD_PERCORSO: Record<ChiaveCard, { titolo: (nome: string) => TitoloPercorso; sottotitolo: string }> = {
  inizia_piano: {
    titolo: (nome) => (nome ? { prima: 'Inizia il tuo piano, ', accento: `${nome}!` } : { prima: 'Inizia il tuo ', accento: 'piano!' }),
    sottotitolo: SOTTOTITOLO_CONDIVIDI,
  },
  riparti: {
    titolo: (nome) => (nome ? { prima: 'Riparti da oggi, ', accento: `${nome}!` } : { prima: 'Riparti da ', accento: 'oggi!' }),
    sottotitolo: SOTTOTITOLO_CONDIVIDI,
  },
  non_perfetti: {
    titolo: () => ({ prima: 'Non serve essere ', accento: 'perfetti!' }),
    sottotitolo: 'Riprendi a condividere, un po’ alla volta.',
  },
  progressi: {
    titolo: () => ({ prima: 'Una pausa non cancella i tuoi ', accento: 'progressi.' }),
    sottotitolo: 'Riprendi da oggi, ritroviamo insieme il ritmo.',
  },
};

/**
 * Messaggio della card di Oggi, oppure null = card di oggi invariata ("Ciao Giulia, come è andata oggi?" e la data).
 * Il messaggio vale solo quando il diario di oggi non è condiviso e non c'è una bozza, né sul server né sul telefono
 * (`inBozza` è la stessa regola della card: riga in bozza oppure un contenuto locale qualunque).
 */
export function messaggioCard(percorso: Percorso | null | undefined, giornata: { nome: string; condiviso: boolean; inBozza: boolean }): MessaggioCard | null {
  if (!percorso?.card || giornata.condiviso || giornata.inBozza) return null;
  const voce = CARD_PERCORSO[percorso.card];
  return { titolo: voce.titolo(giornata.nome.trim()), sottotitolo: voce.sottotitolo };
}

/** Pannello "Bello rivederti" (Figma 1198:10842): titolo, messaggio a nome della nutrizionista, azione. */
export const TESTI_RIPRESA = {
  titolo: (nome: string): TitoloPercorso => (nome.trim() ? { prima: 'Bello ', accento: 'rivederti, ', dopo: `${nome.trim()}!` } : { prima: 'Bello ', accento: 'rivederti!' }),
  messaggio: '“Hai ripreso a condividere la tua giornata, continua così, un passo alla volta.”',
  chiudi: 'Chiudi',
} as const;

/** Chiave nel portachiavi (per cliente, come i tutorial: resta dopo "Esci"): il giorno dell'ultima ripresa già mostrata. */
export function chiaveRipresa(clientId: string): string {
  return `balanced.oggi.ripresa.${clientId}`;
}

/** Valore salvato → giorno dell'ultima ripresa mostrata; assente o illeggibile = nessuna. */
export function ultimaRipresaDa(testo: string | null | undefined): string | null {
  return giorno(testo?.trim());
}

/**
 * Il giorno della ripresa da mostrare con il pannello, oppure null. Spetta quando lo stato appena letto dal server (mai
 * la copia salvata) porta una ripresa con una data diversa dall'ultima già mostrata a questo cliente: così il pannello
 * torna a ogni nuova ripresa, una volta sola.
 */
export function ripresaDaMostrare(c: { ripresaIl: string | null | undefined; ultimaMostrata: string | null; daServer: boolean }): string | null {
  if (!c.daServer || !c.ripresaIl || !DATA.test(c.ripresaIl)) return null;
  return c.ripresaIl === c.ultimaMostrata ? null : c.ripresaIl;
}

/** Attesa massima della rilettura dello stato dopo una condivisione: oltre, compare la Notifica breve di conferma. */
export const ATTESA_RILETTURA_MS = 2000;

/** Com'è andata la rilettura dello stato dopo la condivisione. */
export type RiletturaDopoCondivisione = { tipo: 'riuscita'; ripresaIl: string | null } | { tipo: 'fallita' } | { tipo: 'scaduta' };
/** Dopo una condivisione riuscita: il pannello "Bello rivederti" oppure la Notifica breve di conferma, mai insieme. */
export type SeguitoCondivisione = { tipo: 'pannello'; ripresa: string } | { tipo: 'notifica' };

/**
 * Cosa mostrare dopo una condivisione riuscita. Rilettura fallita (rete, copia salvata) o oltre il tempo massimo → la
 * Notifica breve; il pannello comparirà al rientro successivo in Oggi, se ancora spetta.
 */
export function seguitoCondivisione(rilettura: RiletturaDopoCondivisione, ultimaMostrata: string | null): SeguitoCondivisione {
  if (rilettura.tipo !== 'riuscita') return { tipo: 'notifica' };
  const ripresa = ripresaDaMostrare({ ripresaIl: rilettura.ripresaIl, ultimaMostrata, daServer: true });
  return ripresa ? { tipo: 'pannello', ripresa } : { tipo: 'notifica' };
}

/**
 * Il pannello si apre solo quando Oggi è la pagina in vista (dopo Racconta: al ritorno), con la card del diario chiusa,
 * senza il pannello di una giornata e senza una Notifica breve a schermo. Finché una ripresa aspetta, i tutorial di Oggi
 * non compaiono (`tutorialConRipresa`): prima il pannello, poi il tutorial.
 */
export function pannelloRipresaAperto(c: { ripresa: string | null; oggiInVista: boolean; cardAperta: boolean; pannelloGiornata: boolean; notifica: boolean }): boolean {
  return c.ripresa !== null && c.oggiInVista && !c.cardAperta && !c.pannelloGiornata && !c.notifica;
}

/** Il tutorial di Oggi da mostrare tenendo conto del pannello della ripresa: mai sopra o insieme. */
export function tutorialConRipresa<T>(tutorial: T | null, ripresa: string | null): T | null {
  return ripresa !== null ? null : tutorial;
}

// Colori di marchi esterni usati nella prenotazione in app. Non sono token del design system (in Figma sono scritti
// nei componenti "Serve aiuto" 1052:456 e "Recensione" 1046:483 come colori del marchio): stanno qui perché fuori da
// src/ui/theme nessun colore si scrive a mano.
export const coloriMarchi = {
  /** Verde di WhatsApp nell'intestazione del funnel e in "Serve aiuto?". */
  whatsapp: '#79D48D',
  /** Verde di Trustpilot (stelle e logo della Recensione). */
  trustpilot: '#00B67A',
} as const;

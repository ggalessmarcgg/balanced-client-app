import Svg, { Path } from 'react-native-svg';

import { colori } from '@/ui/theme';

// Icona / 20 / Punto elenco (Figma 1046:457): stella a quattro punte dei punti elenco del questionario, la stessa del
// funnel web (non Lucide). Tratto 1,67 in azione/primaria (verde, come le icone dell'introduzione e dell'anteprima).
const TRACCIATO =
  'M10.8195 17.655C10.7838 17.8462 10.6824 18.0188 10.5328 18.1431C10.3832 18.2673 10.1948 18.3353 10.0004 18.3353C9.8059 18.3353 9.61755 18.2673 9.46795 18.1431C9.31835 18.0188 9.21691 17.8462 9.1812 17.655C8.89384 15.9463 8.08102 14.3697 6.85583 13.1445C5.63065 11.9194 4.05404 11.1065 2.34537 10.8192C2.1542 10.7835 1.98155 10.682 1.8573 10.5324C1.73305 10.3828 1.66504 10.1945 1.66504 10C1.66504 9.80553 1.73305 9.61719 1.8573 9.46758C1.98155 9.31798 2.1542 9.21654 2.34537 9.18084C4.05404 8.89347 5.63065 8.08065 6.85583 6.85547C8.08102 5.63029 8.89384 4.05367 9.1812 2.345C9.21691 2.15384 9.31835 1.98118 9.46795 1.85693C9.61755 1.73269 9.8059 1.66467 10.0004 1.66467C10.1948 1.66467 10.3832 1.73269 10.5328 1.85693C10.6824 1.98118 10.7838 2.15384 10.8195 2.345C11.1069 4.05367 11.9197 5.63029 13.1449 6.85547C14.3701 8.08065 15.9467 8.89347 17.6554 9.18084C17.8465 9.21654 18.0192 9.31798 18.1434 9.46758C18.2677 9.61719 18.3357 9.80553 18.3357 10C18.3357 10.1945 18.2677 10.3828 18.1434 10.5324C18.0192 10.682 17.8465 10.7835 17.6554 10.8192C15.9467 11.1065 14.3701 11.9194 13.1449 13.1445C11.9197 14.3697 11.1069 15.9463 10.8195 17.655Z';

type Props = { misura: number; colore?: string; tratto?: number; etichetta?: string };

export function IconaPuntoElenco({ misura, colore = colori.azione.primaria, tratto = 1.67, etichetta }: Props) {
  return (
    <Svg width={misura} height={misura} viewBox="0 0 20 20" fill="none" accessible={Boolean(etichetta)} accessibilityLabel={etichetta} accessibilityRole={etichetta ? 'image' : undefined} importantForAccessibility={etichetta ? 'yes' : 'no-hide-descendants'}>
      <Path d={TRACCIATO} stroke={colore} strokeWidth={(tratto * 20) / misura} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

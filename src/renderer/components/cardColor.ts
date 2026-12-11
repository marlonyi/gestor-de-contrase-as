/** Color con el que se pinta cada tarjeta: el elegido o el de su banco. */
import { matchBrandIcon } from './BrandMark';

// Bancos cuyo color no viene en la librería de logos, o que allí no es el de la tarjeta
const BANK_COLORS: Array<[RegExp, string]> = [
  [/bancolombia/i, '#FDDA24'],
  [/nequi/i, '#2F0E3F'],
  [/daviplata|davivienda/i, '#D8121D'],
  [/bbva/i, '#004481'],
  [/santander/i, '#EC0000'],
  [/banco de bogot[aá]/i, '#0A2F6B'],
  [/occidente/i, '#0072BC'],
  [/av ?villas/i, '#D50032'],
  [/banco popular/i, '#00854A'],
  [/falabella/i, '#007A37'],
  [/colpatria|scotiabank/i, '#EC111A'],
  [/ita[uú]/i, '#EC7000'],
  [/caja social/i, '#00549F'],
];

export const CARD_PRESETS: Array<[string, string]> = [
  ['Morado', '#820AD1'],
  ['Negro', '#17171C'],
  ['Amarillo', '#FDDA24'],
  ['Rojo', '#D8121D'],
  ['Azul', '#0A4DA2'],
  ['Verde', '#00854A'],
  ['Naranja', '#EC7000'],
  ['Rosado', '#DA0081'],
  ['Plata', '#C9CDD4'],
];

export function cardColor(title: string, url?: string, chosen?: string): string | undefined {
  if (chosen) return chosen;
  const bank = BANK_COLORS.find(([pattern]) => pattern.test(`${title} ${url ?? ''}`));
  if (bank) return bank[1];
  const brand = matchBrandIcon(title, url);
  return brand ? `#${brand.icon.hex}` : undefined;
}

/** Fondo de la tarjeta y color de texto que se lee encima. */
export function cardPaint(hex: string): { face: string; ink: string } {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const light = 0.299 * r + 0.587 * g + 0.114 * b > 150;
  const shade = (amount: number) => `color-mix(in srgb, ${hex}, black ${amount}%)`;
  return {
    face: `linear-gradient(135deg, ${hex} 0%, ${shade(light ? 6 : 22)} 55%, ${shade(light ? 18 : 45)} 100%)`,
    ink: light ? '#17130A' : '#FFFFFF',
  };
}

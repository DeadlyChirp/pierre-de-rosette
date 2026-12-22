export type Lang = 'fr' | 'en';

const NARROW = '\u202f';
const HARD = '\u00a0';

/** Curved apostrophes, and in French the no-break spaces that punctuation asks for. */
export function typography(text: string, lang: Lang): string {
  const curved = text.replace(/(\p{L})'/gu, '$1’');
  if (lang !== 'fr') return curved;
  return curved
    .replace(/ ([?!;])/g, `${NARROW}$1`)
    .replace(/ (:)/g, `${HARD}$1`)
    .replace(/« /g, `«${HARD}`)
    .replace(/ »/g, `${HARD}»`)
    .replace(/(\d) (\d{3})(?!\d)/g, `$1${HARD}$2`)
    .replace(/(\d) (€|%|ms|ko)/g, `$1${HARD}$2`);
}

export function integer(value: number, lang: Lang): string {
  const grouped = String(Math.abs(value)).replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'fr' ? HARD : ',');
  return (value < 0 ? '−' : '') + grouped;
}

/** Cents to "1 850,07" or "1,850.07". */
export function amount(cents: number, lang: Lang): string {
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const rest = String(Math.round(absolute - whole * 100)).padStart(2, '0');
  return (cents < 0 ? '−' : '') + integer(whole, lang) + (lang === 'fr' ? ',' : '.') + rest;
}
export const euros = (cents: number, lang: Lang) => (lang === 'fr' ? `${amount(cents, lang)}${HARD}€` : `€${amount(cents, lang)}`);

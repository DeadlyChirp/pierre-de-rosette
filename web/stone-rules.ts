export interface Line {
  mark: string;
  text: string;
}
export interface Rule {
  id: string;
  /** How the COBOL statement begins; it runs to its full stop. */
  cobol: string[];
  /** The variables of the translation, or the first and last line of a block. */
  ts: string[];
  fr: string;
  en: string;
}

export const RULES: Rule[] = [
  { id: 'taux', cobol: ['DIVIDE SAL-BASE'], ts: ['const tauxHoraire'], fr: "Le taux horaire garde quatre décimales. La suite est perdue, pas arrondie.", en: 'The hourly rate keeps four decimals. The rest is lost, not rounded.' },
  { id: 'heures', cobol: ['COMPUTE MT-HEURES-SUP'], ts: ['const heuresSup'], fr: "Les heures supplémentaires, payées un quart de plus, sont arrondies au centime : c'est le mot ROUNDED.", en: 'Overtime, paid a quarter more, is rounded to the cent: that is the word ROUNDED.' },
  { id: 'brut', cobol: ['COMPUTE BRUT'], ts: ['const brut'], fr: "Le brut tient dans cinq chiffres et deux décimales. Au-delà de 99 999,99 €, le chiffre de tête disparaît sans bruit.", en: 'Gross pay fits in five digits and two decimals. Above €99,999.99 the leading digit silently disappears.' },
  { id: 'tranches', cobol: ['IF BRUT > PLAFOND'], ts: ['const plafond', 'const trancheB'], fr: "Au-dessus de 3 400 €, le salaire est partagé en deux : la part sous le plafond, et le reste.", en: 'Above €3,400 the salary is split in two: the part under the ceiling, and the rest.' },
  { id: 'retraite', cobol: ['COMPUTE COT-RETRAITE'], ts: ['const retraite'], fr: "La retraite est arrondie. Un demi-centime pile s'éloigne toujours de zéro.", en: 'The pension contribution is rounded. An exact half cent always moves away from zero.' },
  { id: 'complement', cobol: ['COMPUTE COT-COMPLEMENT'], ts: ['const complement'], fr: "La complémentaire n'est pas arrondie. Le mot ROUNDED manque, alors COBOL coupe après le centime.", en: 'The top-up pension is not rounded. The word ROUNDED is missing, so COBOL cuts after the cent.' },
  { id: 'solidarite', cobol: ['COMPUTE ASSIETTE', 'COMPUTE COT-SOLIDARITE'], ts: ['const assiette', 'const solidarite'], fr: "La solidarité se calcule en deux temps : l'assiette est coupée au centime, puis le résultat est arrondi. L'ordre compte.", en: 'Solidarity takes two steps: the base is cut to the cent, then the result is rounded. The order matters.' },
  { id: 'quotient', cobol: ['COMPUTE NET-IMPOSABLE', 'DIVIDE NET-IMPOSABLE'], ts: ['const imposable', 'const quotient'], fr: "Le net imposable est divisé par le nombre de parts. Le quotient est un nombre entier d'euros, sans signe : une dette y devient un revenu.", en: 'Taxable net is divided by the number of tax shares. The quotient is a whole number of euros, with no sign. A debt becomes an income.' },
  { id: 'impot', cobol: ['IF QUOTIENT NOT > SEUIL-1', 'COMPUTE IMPOT ='], ts: ['let impotPart', 'const impot'], fr: "L'impôt d'une part est arrondi. Multiplié par le nombre de parts, il est coupé.", en: 'The tax on one share is rounded. Multiplied by the number of shares, it is cut.' },
  { id: 'net', cobol: ['COMPUTE NET-A-PAYER'], ts: ['const net ='], fr: "Le net à payer est ce qui reste.", en: 'Net pay is what is left.' },
];

/** The COBOL statements that begin with these words, without the tracing lines (D in column 7). */
export function cobolLines(source: string, starts: string[]): Line[] {
  const lines = source.split('\n').filter((line) => line[6] === ' ');
  return starts.flatMap((start) => {
    const first = lines.findIndex((line) => line.slice(7).trim().startsWith(start));
    if (first < 0) throw new Error(`COBOL statement not found: ${start}`);
    const length = lines.slice(first).findIndex((line) => line.trimEnd().endsWith('.')) + 1;
    return dedent(lines.slice(first, first + length).map((line) => ({ mark: line.slice(0, 6), text: line.slice(7) })));
  });
}

/** The lines of the translation from the first declaration to the last one. */
export function translationLines(source: string, starts: string[]): Line[] {
  const lines = source.split('\n');
  const find = (start: string) => {
    const index = lines.findIndex((line) => line.trim().startsWith(start));
    if (index < 0) throw new Error(`TypeScript line not found: ${start}`);
    return index;
  };
  const from = find(starts[0]!);
  const to = find(starts.at(-1)!);
  return dedent(lines.slice(from, to + 1).map((text, i) => ({ mark: String(from + i + 1), text })));
}

function dedent(lines: Line[]): Line[] {
  const margin = Math.min(...lines.map((line) => line.text.search(/\S/)));
  return lines.map(({ mark, text }) => ({ mark, text: text.slice(margin).trimEnd() }));
}

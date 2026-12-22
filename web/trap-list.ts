import type { Employee, Payslip } from '../src/harness/record.ts';

export interface Trap {
  /** The planted mistake of src/harness/mutants.ts behind this trap. */
  mutant: string;
  fr: [title: string, text: string];
  en: [title: string, text: string];
  /** The input worth reading, when it is not simply the salary. */
  input?: (e: Employee, amount: (cents: number) => string) => [fr: string, en: string];
  /** The payslip line to compare. */
  line: 'heuresSup' | 'brut' | 'retraite' | 'complement' | 'solidarite' | 'impot';
}

export const LINE_NAMES: Record<Trap['line'] | 'imposable' | 'net', [fr: string, en: string]> = {
  heuresSup: ['Heures supplémentaires', 'Overtime'],
  brut: ['Salaire brut', 'Gross salary'],
  retraite: ['Retraite', 'Pension'],
  complement: ['Complémentaire', 'Top-up pension'],
  solidarite: ['Solidarité', 'Solidarity'],
  imposable: ['Net imposable', 'Taxable net'],
  impot: ['Impôt', 'Income tax'],
  net: ['Net à payer', 'Net pay'],
};

export const TRAPS: Trap[] = [
  {
    mutant: 'complement-rounded',
    line: 'complement',
    fr: ['Le mot qui manque', "Sans ROUNDED, COBOL coupe après le centime. Le réflexe d'aujourd'hui est d'arrondir."],
    en: ['The missing word', 'Without ROUNDED, COBOL cuts after the cent. Today the reflex is to round.'],
  },
  {
    mutant: 'assiette-not-stored',
    line: 'solidarite',
    fr: ['La coupe au milieu du calcul', "Chaque résultat intermédiaire est coupé à la taille de sa case avant de resservir. Enchaîner les deux multiplications d'un trait donne autre chose."],
    en: ['The cut in mid-calculation', 'Each intermediate result is cut to the size of its field before being used again. Chaining both multiplications gives something else.'],
  },
  {
    mutant: 'retraite-float',
    line: 'retraite',
    fr: ['Les nombres ordinaires', "1 630 € × 7,15 % font 116,545 € : un demi-centime pile, donc 116,55. JavaScript trouve 116,54499… et arrondit en dessous."],
    en: ['Ordinary numbers', '€1,630 × 7.15% is €116.545: exactly half a cent, so 116.55. JavaScript finds 116.54499… and rounds down.'],
  },
  {
    mutant: 'brut-wider',
    line: 'brut',
    fr: ['La case trop petite', "Le brut a cinq chiffres. À cent mille euros, COBOL garde les zéros et perd le un. C'est sans doute un bug d'origine : la traduction fidèle le reproduit, et le banc d'essai le montre."],
    en: ['The field that is too small', 'Gross pay has five digits. At a hundred thousand euros, COBOL keeps the zeros and loses the one. Probably an original bug: the faithful translation reproduces it, and the test bench shows it.'],
    input: (e, amount) => [`salaire ${amount(e.base)} + rappel ${amount(e.regul)}`, `salary ${amount(e.base)} + adjustment ${amount(e.regul)}`],
  },
  {
    mutant: 'quotient-signed',
    line: 'impot',
    fr: ['Le signe perdu', "La case du quotient n'a pas de signe. Un salarié qui doit de l'argent à l'entreprise est imposé comme s'il l'avait gagné."],
    en: ['The lost sign', 'The quotient field has no sign. An employee who owes the company money is taxed as if they had earned it.'],
    input: (e, amount) => [`trop-perçu à rendre : ${amount(e.regul)}`, `overpayment to return: ${amount(e.regul)}`],
  },
  {
    mutant: 'regul-as-text',
    line: 'brut',
    fr: ['Le signe caché dans une lettre', "Dans le fichier, le dernier chiffre et le signe partagent un caractère : A vaut +1, J vaut −1. Lu comme du texte, le rappel perd son dernier chiffre et son signe."],
    en: ['The sign hidden in a letter', 'In the file, the last digit and the sign share one character: A means +1, J means −1. Read as text, the adjustment loses its last digit and its sign.'],
    input: (e, amount) => [`rappel de ${amount(e.regul)}, écrit « 00000A »`, `adjustment of ${amount(e.regul)}, written “00000A”`],
  },
];

export interface MutationReport {
  id: string;
  /** Tries needed in the order of the page, comparing the printed lines. */
  foundOnPage: number | null;
  smallest: { employee: Employee; reference: Payslip; candidate: Payslip } | null;
}

/** One hand-made fault: a piece of the proved translation and what replaces it. */
export interface Mutant {
  id: string;
  find: string;
  replace: string;
  what: string;
}

/**
 * Fifteen mistakes a translator can make in PAIE. Three of them change nothing at all (the two
 * formulas meet at the threshold): a test cannot and should not see those.
 */
export const MUTANTS: Mutant[] = [
  { id: 'complement-rounded', find: "complement = truncated('S9(5)V99'", replace: "complement = rounded('S9(5)V99'", what: 'complementary contribution rounded instead of cut' },
  { id: 'retraite-cut', find: "retraite = rounded('S9(5)V99'", replace: "retraite = truncated('S9(5)V99'", what: 'pension contribution cut instead of rounded' },
  { id: 'assiette-not-stored', find: "assiette = truncated('S9(5)V99', times(brut, dec('0.9775')))", replace: "assiette = times(brut, dec('0.9775'))", what: 'solidarity base kept exact instead of being cut to the cent first' },
  { id: 'taux-rounded', find: "tauxHoraire = truncated('9(4)V9(4)'", replace: "tauxHoraire = rounded('9(4)V9(4)'", what: 'hourly rate rounded instead of cut' },
  { id: 'heures-cut', find: "heuresSup = rounded('9(5)V99'", replace: "heuresSup = truncated('9(5)V99'", what: 'overtime cut instead of rounded' },
  { id: 'impot-rounded', find: "impot = truncated('9(5)V99'", replace: "impot = rounded('9(5)V99'", what: 'tax rounded instead of cut' },
  { id: 'brut-wider', find: "brut = truncated('S9(5)V99'", replace: "brut = truncated('S9(7)V99'", what: 'gross pay stored in a wider field, so nothing overflows' },
  { id: 'quotient-signed', find: "quotient = truncated('9(5)'", replace: "quotient = truncated('S9(5)'", what: 'tax quotient keeps its sign' },
  { id: 'regul-as-text', find: "regul = field(ligne, 17, 'S9(4)V99')", replace: "regul = dec(String(Number.parseInt(ligne.slice(17, 23), 10) || 0), 2)", what: 'adjustment read as plain text, sign character ignored' },
  { id: 'retraite-float', find: "retraite = rounded('S9(5)V99', times(trancheA, dec('0.0715')))", replace: "retraite = dec((Math.round(toNumber(trancheA) * 0.0715 * 100) / 100).toFixed(2))", what: 'pension contribution computed with JavaScript numbers' },
  { id: 'rate-typo', find: "dec('0.08925')", replace: "dec('0.08952')", what: 'two digits swapped in the upper contribution rate' },
  { id: 'upper-share-lost', find: "plus(times(trancheA, dec('0.03865')), times(trancheB, dec('0.08925')))", replace: "times(trancheA, dec('0.03865'))", what: 'contribution on the part above the ceiling forgotten' },
  { id: 'ceiling-inclusive', find: 'isGreater(brut, plafond)', replace: '!isGreater(plafond, brut)', what: '>= instead of > at the ceiling (same result: the part above is zero)' },
  { id: 'bracket-1-inclusive', find: "isGreater(quotient, dec('1300'))", replace: "!isGreater(dec('1300'), quotient)", what: '>= instead of > at the first bracket (same result: the tax is zero)' },
  { id: 'bracket-2-inclusive', find: "isGreater(quotient, dec('2600'))", replace: "!isGreater(dec('2600'), quotient)", what: '>= instead of > at the second bracket (same result: both formulas give 143.00)' },
];

export function mutate(body: string, mutant: Mutant): string {
  if (body.split(mutant.find).length !== 2) throw new Error(`mutant ${mutant.id}: its target must appear exactly once`);
  return body.replace(mutant.find, () => mutant.replace);
}

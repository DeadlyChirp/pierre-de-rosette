import { dec, divide, field, isGreater, minus, plus, rounded, times, truncated, type Decimal } from '../decimal/decimal.ts';

export interface PayslipDecimals {
  tauxHoraire: Decimal;
  heuresSup: Decimal;
  brut: Decimal;
  retraite: Decimal;
  complement: Decimal;
  assiette: Decimal;
  solidarite: Decimal;
  imposable: Decimal;
  quotient: Decimal;
  impot: Decimal;
  net: Decimal;
}

/**
 * PAIE, paragraph by paragraph. Every stored value goes through the PICTURE of its COBOL field:
 * `truncated` where the original says COMPUTE, `rounded` where it says COMPUTE ... ROUNDED.
 * The body carries no type annotation, so the page can run an edited copy as plain JavaScript.
 */
export function paie(ligne: string): PayslipDecimals {
  const base = field(ligne, 5, '9(5)V99');
  const heures = field(ligne, 12, '9(3)V99');
  const regul = field(ligne, 17, 'S9(4)V99');
  const parts = field(ligne, 23, '9V9');

  // 200-BRUT
  const tauxHoraire = truncated('9(4)V9(4)', divide(base, dec('151.67')));
  const heuresSup = rounded('9(5)V99', times(heures, tauxHoraire, dec('1.25')));
  const brut = truncated('S9(5)V99', plus(base, heuresSup, regul));

  // 300-COTISATIONS
  const plafond = dec('3400.00');
  const depasse = isGreater(brut, plafond);
  const trancheA = depasse ? plafond : brut;
  const trancheB = depasse ? truncated('S9(5)V99', minus(brut, plafond)) : dec('0');
  const retraite = rounded('S9(5)V99', times(trancheA, dec('0.0715')));
  const complement = truncated('S9(5)V99', plus(times(trancheA, dec('0.03865')), times(trancheB, dec('0.08925'))));
  const assiette = truncated('S9(5)V99', times(brut, dec('0.9775')));
  const solidarite = rounded('S9(5)V99', times(assiette, dec('0.0935')));

  // 400-IMPOT
  const imposable = truncated('S9(5)V99', minus(brut, retraite, complement, solidarite));
  const quotient = truncated('9(5)', divide(imposable, parts));
  let impotPart = dec('0');
  if (isGreater(quotient, dec('2600'))) {
    impotPart = rounded('9(5)V99', plus(times(dec('1300'), dec('0.11')), times(minus(quotient, dec('2600')), dec('0.28'))));
  } else if (isGreater(quotient, dec('1300'))) {
    impotPart = rounded('9(5)V99', times(minus(quotient, dec('1300')), dec('0.11')));
  }
  const impot = truncated('9(5)V99', times(impotPart, parts));

  // 500-NET
  const net = truncated('S9(5)V99', minus(imposable, impot));

  return { tauxHoraire, heuresSup, brut, retraite, complement, assiette, solidarite, imposable, quotient, impot, net };
}

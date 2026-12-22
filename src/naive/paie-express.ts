/**
 * The rewrite a competent person produces in five minutes from the rules of the payslip: plain
 * numbers, and every amount rounded to the cent. Written in one go, before the first comparison
 * with COBOL, and not changed since. Nothing here is a planted bug.
 */
export interface EmployeeNumbers {
  base: number;
  heuresSup: number;
  regul: number;
  parts: number;
}
export interface PayslipNumbers {
  heuresSup: number;
  brut: number;
  retraite: number;
  complement: number;
  solidarite: number;
  imposable: number;
  impot: number;
  net: number;
}

const round2 = (x: number) => Math.round(x * 100) / 100;

export function paieExpress(sal: EmployeeNumbers): PayslipNumbers {
  const tauxHoraire = sal.base / 151.67;
  const heuresSup = round2(sal.heuresSup * tauxHoraire * 1.25);
  const brut = round2(sal.base + heuresSup + sal.regul);

  const trancheA = Math.min(brut, 3400);
  const trancheB = Math.max(brut - 3400, 0);
  const retraite = round2(trancheA * 0.0715);
  const complement = round2(trancheA * 0.03865 + trancheB * 0.08925);
  const solidarite = round2(brut * 0.9775 * 0.0935);

  const imposable = round2(brut - retraite - complement - solidarite);
  const quotient = Math.floor(imposable / sal.parts);
  let impotPart = 0;
  if (quotient > 2600) impotPart = 1300 * 0.11 + (quotient - 2600) * 0.28;
  else if (quotient > 1300) impotPart = (quotient - 1300) * 0.11;
  const impot = round2(impotPart * sal.parts);

  return { heuresSup, brut, retraite, complement, solidarite, imposable, impot, net: round2(imposable - impot) };
}

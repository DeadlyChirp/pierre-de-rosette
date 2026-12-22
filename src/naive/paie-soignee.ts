import type { EmployeeNumbers, PayslipNumbers } from './paie-express.ts';

/**
 * The second attempt: its author read the COBOL and respects every rule of it (cut where there is
 * no ROUNDED, four decimals for the hourly rate) but still computes with plain numbers.
 */
const round = (x: number, decimals: number) => Math.round(x * 10 ** decimals) / 10 ** decimals;
const cut = (x: number, decimals: number) => Math.trunc(x * 10 ** decimals) / 10 ** decimals;

export function paieSoignee(sal: EmployeeNumbers): PayslipNumbers {
  const tauxHoraire = cut(sal.base / 151.67, 4);
  const heuresSup = round(sal.heuresSup * tauxHoraire * 1.25, 2);
  const brut = round(sal.base + heuresSup + sal.regul, 2);

  const trancheA = Math.min(brut, 3400);
  const trancheB = Math.max(brut - 3400, 0);
  const retraite = round(trancheA * 0.0715, 2);
  const complement = cut(trancheA * 0.03865 + trancheB * 0.08925, 2);
  const assiette = cut(brut * 0.9775, 2);
  const solidarite = round(assiette * 0.0935, 2);

  const imposable = round(brut - retraite - complement - solidarite, 2);
  const quotient = Math.trunc(imposable / sal.parts);
  let impotPart = 0;
  if (quotient > 2600) impotPart = round(1300 * 0.11 + (quotient - 2600) * 0.28, 2);
  else if (quotient > 1300) impotPart = round((quotient - 1300) * 0.11, 2);
  const impot = cut(impotPart * sal.parts, 2);

  return { heuresSup, brut, retraite, complement, solidarite, imposable, impot, net: round(imposable - impot, 2) };
}

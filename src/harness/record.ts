import type { Decimal } from '../decimal/decimal.ts';
import type { PayslipDecimals } from '../translated/paie.ts';
import type { EmployeeNumbers, PayslipNumbers } from '../naive/paie-express.ts';

/** One employee, every field in its smallest unit: cents, hundredths of an hour, tenths of a share. */
export interface Employee {
  matricule: number;
  base: number;
  heuresSup: number;
  regul: number;
  parts: number;
}

/** The computed fields in the order COBOL computes them, with their number of decimals. */
export const FIELDS = {
  tauxHoraire: 4,
  heuresSup: 2,
  brut: 2,
  retraite: 2,
  complement: 2,
  assiette: 2,
  solidarite: 2,
  imposable: 2,
  quotient: 0,
  impot: 2,
  net: 2,
} as const;
export type FieldName = keyof typeof FIELDS;
export const FIELD_NAMES = Object.keys(FIELDS) as FieldName[];

/** What the employee reads on the payslip. The other fields are intermediate results. */
export const PRINTED: FieldName[] = ['heuresSup', 'brut', 'retraite', 'complement', 'solidarite', 'imposable', 'impot', 'net'];

/** Whole numbers in the smallest unit of each field. The naive rewrites only fill the printed ones. */
export type Payslip = Partial<Record<FieldName, number>> & { net: number };
export type FullPayslip = Record<FieldName, number>;

const digits = (value: number, width: number) => String(value).padStart(width, '0');

/** The input line of PAIE: 25 characters, the sign of the adjustment hidden in its last digit. */
export function encode(e: Employee): string {
  const regul = digits(Math.abs(e.regul), 6);
  const last = (e.regul < 0 ? '}JKLMNOPQR' : '{ABCDEFGHI')[Number(regul[5])];
  return digits(e.matricule, 5) + digits(e.base, 7) + digits(e.heuresSup, 5) + regul.slice(0, 5) + last + digits(e.parts, 2);
}

const LAYOUT: [FieldName, number][] = [
  ['tauxHoraire', 8], ['heuresSup', 7], ['brut', 8], ['retraite', 8], ['complement', 8], ['assiette', 8],
  ['solidarite', 8], ['imposable', 8], ['quotient', 5], ['impot', 7], ['net', 8],
];

/** Reads one output line of PAIE. */
export function decode(line: string): FullPayslip {
  const slip = {} as FullPayslip;
  let at = 5;
  for (const [name, width] of LAYOUT) {
    const value = Number(line.slice(at, at + width));
    if (Number.isNaN(value)) throw new Error(`unreadable payslip line: ${line}`);
    slip[name] = value + 0;
    at += width;
  }
  return slip;
}

/** A value kept with too many decimals comes out fractional, so the comparison sees it. */
function inUnits(x: Decimal, decimals: number): number {
  return x.s <= decimals ? Number(x.v * 10n ** BigInt(decimals - x.s)) : Number(x.v) / 10 ** (x.s - decimals);
}
export function fromDecimals(slip: PayslipDecimals): FullPayslip {
  const out = {} as FullPayslip;
  for (const name of FIELD_NAMES) {
    const value = slip[name];
    if (typeof value?.v !== 'bigint') throw new Error(`"${name}" is missing or is not a decimal`);
    out[name] = inUnits(value, FIELDS[name]);
  }
  return out;
}

export function toNumbers(e: Employee): EmployeeNumbers {
  return { base: e.base / 100, heuresSup: e.heuresSup / 100, regul: e.regul / 100, parts: e.parts / 10 };
}
export function fromNumbers(slip: PayslipNumbers): Payslip {
  const out = {} as Payslip;
  for (const [name, value] of Object.entries(slip)) out[name as FieldName] = Math.round(value * 100) + 0;
  return out;
}

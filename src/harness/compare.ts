import { FIELD_NAMES, type FieldName, type Payslip } from './record.ts';

export interface Difference {
  /** The first field, in computing order, whose value is not the same. */
  field: FieldName;
  expected: number;
  actual: number;
  /** What the employee gains or loses on the net pay, in cents. */
  difference: number;
}

/** Compares the given fields, when both sides computed them. No difference is `undefined`. */
export function compare(reference: Payslip, candidate: Payslip, fields: readonly FieldName[] = FIELD_NAMES): Difference | undefined {
  for (const field of fields) {
    const expected = reference[field];
    const actual = candidate[field];
    if (expected === undefined || actual === undefined || expected === actual) continue;
    return { field, expected, actual, difference: candidate.net - reference.net };
  }
  return undefined;
}

import { compare, type Difference } from './compare.ts';
import type { Employee, FieldName, Payslip } from './record.ts';
import type { Runner } from './runner.ts';
import { shrink } from './shrink.ts';

export interface Finding {
  /** Rank of the employee in the search, starting at 1. */
  rank: number;
  employee: Employee;
  difference: Difference;
}
export interface SearchResult {
  tested: number;
  /** Employees with at least one computed field that differs. */
  wrong: number;
  /** Employees whose net pay differs. */
  wrongNet: number;
  /** For each field, how many employees first differ there. */
  firstField: Partial<Record<FieldName, number>>;
  first?: Finding;
}
export interface SearchOptions {
  batch?: number;
  stopAtFirst?: boolean;
  onBatch?: (batch: Employee[], reference: Payslip[], candidate: Payslip[]) => void;
}

/** Gives the same employees to both programs and compares every payslip. */
export async function search(employees: Employee[], reference: Runner, candidate: Runner, options: SearchOptions = {}): Promise<SearchResult> {
  const { batch = 1000, stopAtFirst = false, onBatch } = options;
  const result: SearchResult = { tested: 0, wrong: 0, wrongNet: 0, firstField: {} };
  for (let at = 0; at < employees.length; at += batch) {
    const part = employees.slice(at, at + batch);
    const [expected, actual] = await Promise.all([reference(part), candidate(part)]);
    onBatch?.(part, expected, actual);
    for (const [i, employee] of part.entries()) {
      result.tested++;
      const difference = compare(expected[i]!, actual[i]!);
      if (!difference) continue;
      result.wrong++;
      if (difference.difference !== 0) result.wrongNet++;
      result.firstField[difference.field] = (result.firstField[difference.field] ?? 0) + 1;
      result.first ??= { rank: result.tested, employee, difference };
      if (stopAtFirst) return result;
    }
  }
  return result;
}

/** The smallest employee on which the two programs still disagree, with what differs. */
export async function smallest(found: Employee, reference: Runner, candidate: Runner): Promise<Finding & { reference: Payslip; candidate: Payslip }> {
  const both = (batch: Employee[]) => Promise.all([reference(batch), candidate(batch)]);
  const employee = await shrink(found, async (batch) => {
    const [a, b] = await both(batch);
    return batch.map((_, i) => compare(a[i]!, b[i]!) !== undefined);
  });
  const [[expected], [actual]] = await both([employee]);
  return { rank: 1, employee, difference: compare(expected!, actual!)!, reference: expected!, candidate: actual! };
}

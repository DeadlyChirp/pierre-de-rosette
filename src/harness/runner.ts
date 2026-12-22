import { runWasi } from '../wasi/run.ts';
import { paie, type PayslipDecimals } from '../translated/paie.ts';
import type { EmployeeNumbers, PayslipNumbers } from '../naive/paie-express.ts';
import { decode, encode, fromDecimals, fromNumbers, toNumbers, type Employee, type Payslip } from './record.ts';

/** Anything that turns employees into payslips: the COBOL module, or a translation of it. */
export type Runner = (employees: Employee[]) => Promise<Payslip[]>;

export function cobolRunner(module: WebAssembly.Module): Runner {
  return async (employees) => {
    if (employees.length === 0) return [];
    const { stdout, stderr, exitCode } = await runWasi(module, employees.map((e) => `${encode(e)}\n`).join(''));
    const lines = stdout.trimEnd().split('\n');
    if (exitCode !== 0 || lines.length !== employees.length) {
      throw new Error(`COBOL answered ${lines.length} lines for ${employees.length} employees (exit ${exitCode}) ${stderr}`);
    }
    return lines.map(decode);
  };
}

export const decimalRunner = (program: (line: string) => PayslipDecimals): Runner =>
  async (employees) => employees.map((e) => fromDecimals(program(encode(e))));

export const numberRunner = (program: (employee: EmployeeNumbers) => PayslipNumbers): Runner =>
  async (employees) => employees.map((e) => fromNumbers(program(toNumbers(e))));

export const translated = decimalRunner(paie);

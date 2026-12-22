import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, test } from 'vitest';
import { boundaries, grid, randomEmployees } from '../src/harness/generate.ts';
import { compare } from '../src/harness/compare.ts';
import { cobolRunner, translated, type Runner } from '../src/harness/runner.ts';
import { decode, encode, fromDecimals, PRINTED, type Employee } from '../src/harness/record.ts';
import { search, smallest } from '../src/harness/search.ts';
import { shrink } from '../src/harness/shrink.ts';
import { paie } from '../src/translated/paie.ts';
import { runWasi } from '../src/wasi/run.ts';

let cobol: Runner;
let module: WebAssembly.Module;
beforeAll(async () => {
  module = await WebAssembly.compile(await readFile(new URL('../web/public/paie.wasm', import.meta.url)));
  cobol = cobolRunner(module);
});
const someone: Employee = { matricule: 1, base: 214307, heuresSup: 0, regul: 0, parts: 10 };

describe('records', () => {
  test('one employee is one line of 25 characters with the sign in the last digit', () => {
    expect(encode({ matricule: 42, base: 214307, heuresSup: 1250, regul: -12345, parts: 25 })).toBe('00042' + '0214307' + '01250' + '01234N' + '25');
  });
  test('a payslip line comes back as whole cents', () => {
    const slip = decode('00001001412980000000+0214307+0015323+0008282+0209485+0019587+0171115017110004521+0166594');
    expect(slip.net).toBe(166594);
    expect(slip.quotient).toBe(1711);
  });
});

describe('the COBOL program', () => {
  test('answers one line per employee, ten thousand at once', async () => {
    const slips = await cobol(grid(210000));
    expect(slips).toHaveLength(10000);
    expect(slips[7]!.brut).toBe(210007);
  });
  test('stops cleanly', async () => {
    expect((await runWasi(module, `${encode(someone)}\n`)).exitCode).toBe(0);
  });
});

describe('generators', () => {
  test('the same seed gives the same employees', () => {
    expect(randomEmployees(7, 50)).toEqual(randomEmployees(7, 50));
    expect(randomEmployees(7, 50)).not.toEqual(randomEmployees(8, 50));
  });
  test('boundaries reach both ends of every field and both sides of the ceiling', () => {
    const all = boundaries();
    const has = (test: (e: Employee) => boolean) => all.some(test);
    expect(has((e) => e.base === 0) && has((e) => e.base === 9999999)).toBe(true);
    expect(has((e) => e.regul === -999999) && has((e) => e.regul === 999999)).toBe(true);
    expect(has((e) => e.heuresSup === 99999) && has((e) => e.parts === 99) && has((e) => e.parts === 10)).toBe(true);
    for (const base of [339999, 340000, 340001]) expect(has((e) => e.base === base && e.regul === 0 && e.heuresSup === 0)).toBe(true);
  });
});

describe('equivalence', () => {
  test('the translation equals COBOL on every boundary and 5,000 random employees, on every field', async () => {
    const result = await search([...boundaries(), ...randomEmployees(1, 5000)], cobol, translated);
    expect(result.first).toBeUndefined();
    expect(result.wrong).toBe(0);
  });
});

describe('comparison and shrinking', () => {
  test('names the first computed field that differs', () => {
    const slip = fromDecimals(paie(encode(someone)));
    expect(compare(slip, slip)).toBeUndefined();
    expect(compare(slip, { ...slip, complement: slip.complement + 1, net: slip.net - 1 })).toMatchObject({ field: 'complement', difference: -1 });
  });
  test('shrinks a planted fault to its exact threshold', async () => {
    const faulty: Runner = async (employees) => (await translated(employees)).map((s, i) => (employees[i]!.base >= 123456 ? { ...s, net: s.net + 1 } : s));
    const from = { matricule: 777, base: 987654, heuresSup: 1234, regul: -4321, parts: 35 };
    const small = await shrink(from, async (list) => {
      const [a, b] = await Promise.all([translated(list), faulty(list)]);
      return list.map((_, i) => compare(a[i]!, b[i]!) !== undefined);
    });
    expect(small).toEqual({ matricule: 1, base: 123456, heuresSup: 0, regul: 0, parts: 10 });
  });
  test('shrinking never returns an input that passes', async () => {
    const fails = (e: Employee) => e.regul < 0 && e.base % 7 === 3;
    const small = await shrink({ matricule: 9, base: 7 * 1000 + 3, heuresSup: 10, regul: -500, parts: 20 }, async (list) => list.map(fails));
    expect(fails(small)).toBe(true);
    expect(small).toEqual({ matricule: 1, base: 3, heuresSup: 0, regul: -1, parts: 10 });
  });
  test('prefers a salary alone to a salary made of an adjustment', async () => {
    const fails = (e: Employee) => e.base + e.regul >= 5000;
    const small = await shrink({ matricule: 1, base: 0, heuresSup: 0, regul: 7000, parts: 10 }, async (list) => list.map(fails));
    expect(small).toEqual({ matricule: 1, base: 5000, heuresSup: 0, regul: 0, parts: 10 });
  });
  test('an overflow shrinks to one cent too many', async () => {
    const wide: Runner = async (list) => (await translated(list)).map((s, i) => ({ ...s, brut: s.brut! + (list[i]!.base + s.heuresSup! + list[i]!.regul >= 10_000_000 ? 1 : 0) }));
    const { employee } = await smallest({ matricule: 1, base: 996094, heuresSup: 98259, regul: 937456, parts: 10 }, cobol, wide);
    expect(employee).toEqual({ matricule: 1, base: 9999999, heuresSup: 0, regul: 1, parts: 10 });
  });
  test('can look only at what is printed on the payslip', () => {
    const slip = fromDecimals(paie(encode(someone)));
    const other = { ...slip, assiette: slip.assiette + 1 };
    expect(compare(slip, other)?.field).toBe('assiette');
    expect(compare(slip, other, PRINTED)).toBeUndefined();
  });
});

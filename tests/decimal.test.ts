import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, test } from 'vitest';
import { dec, divide, field, minus, plus, rounded, times, toNumber, truncated, units } from '../src/decimal/decimal.ts';
import { random } from '../src/harness/generate.ts';
import { runWasi } from '../src/wasi/run.ts';

describe('decimal type', () => {
  test('0.1 + 0.2 is 0.3, with no residue', () => {
    expect(units(plus(dec('0.1'), dec('0.2')))).toBe(3n);
  });
  test('a result without ROUNDED is cut, toward zero on both sides', () => {
    expect(units(truncated('S9(5)V99', dec('2.349')))).toBe(234n);
    expect(units(truncated('S9(5)V99', dec('-2.349')))).toBe(-234n);
  });
  test('ROUNDED sends the half away from zero, also below zero', () => {
    expect(units(rounded('S9(5)V99', dec('2.345')))).toBe(235n);
    expect(units(rounded('S9(5)V99', dec('-2.345')))).toBe(-235n);
    expect(units(rounded('S9(5)V99', dec('2.3449')))).toBe(234n);
  });
  test('a field too small loses its leading digits', () => {
    expect(units(truncated('9(5)V99', dec('100000.25')))).toBe(25n);
  });
  test('an unsigned field loses the sign', () => {
    expect(units(truncated('9(5)', dec('-798.37')))).toBe(798n);
  });
  test('division keeps enough digits to be cut afterwards', () => {
    expect(units(truncated('9(4)V9(4)', divide(dec('2143.07'), dec('151.67'))))).toBe(141298n);
  });
  test('division by zero is refused instead of inventing a value', () => {
    expect(() => divide(dec('1'), dec('0'))).toThrow(/zero/);
  });
  test('a signed field hides its sign in the last character', () => {
    expect(units(field('00123}', 0, 'S9(4)V99'))).toBe(-1230n);
    expect(units(field('00123E', 0, 'S9(4)V99'))).toBe(1235n);
    expect(units(field('001235', 0, '9(4)V99'))).toBe(1235n);
  });
  test('toNumber gives the nearest double', () => {
    expect(toNumber(dec('-12.05'))).toBe(-12.05);
  });
});

describe('decimal type against GnuCOBOL', () => {
  let bench: WebAssembly.Module;
  beforeAll(async () => {
    bench = await WebAssembly.compile(await readFile(new URL('../results/build/calculs.wasm', import.meta.url)));
  });

  test('same results as COMPUTE on 5,000 random pairs', async () => {
    const next = random(20261222);
    const signed = (value: number, digits: number) => (value < 0 ? '-' : '+') + String(Math.abs(value)).padStart(digits, '0');
    const draw = (digits: number) => Math.floor(next() * 10 ** (1 + Math.floor(next() * digits))) * (next() < 0.5 ? -1 : 1);
    const pairs = Array.from({ length: 5000 }, () => [draw(7), draw(7) || 1] as const);
    const { stdout } = await runWasi(bench, pairs.map(([a, b]) => `${signed(a, 7)}${signed(b, 7)}\n`).join(''));
    const lines = stdout.trimEnd().split('\n');
    expect(lines).toHaveLength(pairs.length);

    pairs.forEach(([a, b], i) => {
      const x = dec((BigInt(a)).toString(), 2);
      const y = dec((BigInt(b)).toString(), 4);
      const S = 'S9(5)V99';
      const mine = [
        truncated(S, times(x, y)), rounded(S, times(x, y)),
        truncated(S, divide(x, y)), rounded(S, divide(x, y)),
        truncated(S, plus(x, y)), rounded(S, minus(x, y)),
        truncated('9(3)V9', times(x, y)), rounded('9(3)V9', times(x, y)),
      ].map(units);
      const line = lines[i]!;
      const theirs = [0, 8, 16, 24, 32, 40].map((at) => BigInt(line.slice(at, at + 8).replace('+', '')));
      theirs.push(BigInt(line.slice(48, 52)), BigInt(line.slice(52, 56)));
      expect(mine, `a=${a} b=${b}`).toEqual(theirs);
    });
  });
});

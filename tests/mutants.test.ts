import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import { MUTANTS, mutate } from '../src/harness/mutants.ts';
import { bodyOf, programFrom } from '../src/harness/source.ts';
import { encode } from '../src/harness/record.ts';
import { boundaries, randomEmployees } from '../src/harness/generate.ts';
import { cobolRunner, decimalRunner } from '../src/harness/runner.ts';
import { search } from '../src/harness/search.ts';
import { paie } from '../src/translated/paie.ts';

const read = (path: string) => readFile(new URL(path, import.meta.url));
const body = bodyOf(await read('../src/translated/paie.ts').then(String));
const cobol = cobolRunner(await WebAssembly.compile(await read('../web/public/paie.wasm')));

const line = encode({ matricule: 1, base: 412345, heuresSup: 750, regul: -1234, parts: 15 });

test('the body taken out of the source is the same program', () => {
  expect(programFrom(body)(line)).toEqual(paie(line));
});

test('every mutant changes the source', () => {
  for (const mutant of MUTANTS) expect(mutate(body, mutant), mutant.id).not.toBe(body);
});

describe('the harness sees each mistake', () => {
  const invisible = new Set(['ceiling-inclusive', 'bracket-1-inclusive', 'bracket-2-inclusive']);
  const inputs = [...boundaries(), ...randomEmployees(1, 5000)];
  test.each(MUTANTS.map((m) => [m.id, m] as const))('%s', async (id, mutant) => {
    const result = await search(inputs, cobol, decimalRunner(programFrom(mutate(body, mutant))), { stopAtFirst: true });
    expect(result.first === undefined).toBe(invisible.has(id));
  });
});

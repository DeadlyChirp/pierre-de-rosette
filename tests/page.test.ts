import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import mutations from '../results/mutations.json';
import { trials } from '../src/harness/generate.ts';
import { MUTANTS, mutate } from '../src/harness/mutants.ts';
import { PRINTED } from '../src/harness/record.ts';
import { decimalRunner } from '../src/harness/runner.ts';
import { search } from '../src/harness/search.ts';
import { bodyOf, programFrom } from '../src/harness/source.ts';
import { loadCobol } from '../scripts/lib.ts';
import { english } from '../web/english.ts';
import { amount, typography } from '../web/format.ts';
import { fill } from '../web/numbers.ts';
import { cobolLines, RULES, translationLines } from '../web/stone-rules.ts';
import { TRAPS, type MutationReport } from '../web/trap-list.ts';

const TRAP_REPORTS = new Map((mutations.mutants as MutationReport[]).map((m) => [m.id, m]));

const read = async (path: string) => String(await readFile(new URL(path, import.meta.url)));
const cobol = await read('../cobol/PAIE.cbl');
const translation = await read('../src/translated/paie.ts');
const html = await read('../web/index.html');

describe('the three texts of the stone', () => {
  test.each(RULES.map((rule) => [rule.id, rule] as const))('%s exists in both programs', (_, rule) => {
    const left = cobolLines(cobol, rule.cobol);
    expect(left.at(-1)!.text.endsWith('.')).toBe(true);
    expect(left.some((line) => line.text.includes('PASSAGES'))).toBe(false);
    expect(translationLines(translation, rule.ts).length).toBeGreaterThan(0);
  });
  test('every COMPUTE and DIVIDE of the program is on the stone', () => {
    const shown = RULES.flatMap((rule) => cobolLines(cobol, rule.cobol)).map((line) => line.mark);
    const all = cobol.split('\n').filter((line) => line[6] === ' ' && /^\s*(COMPUTE|DIVIDE)\b/.test(line.slice(7)));
    expect(all.filter((line) => !shown.includes(line.slice(0, 6)))).toEqual([]);
  });
});

describe('the traps', () => {
  test.each(TRAPS.map((trap) => [trap.mutant, trap] as const))('%s has a recorded example that differs on its line', (id, trap) => {
    expect(MUTANTS.some((m) => m.id === id)).toBe(true);
    const example = mutations.mutants.find((m) => m.id === id)!.smallest!;
    expect(example.reference[trap.line]).not.toBe(example.candidate[trap.line]);
  });
  test.each(TRAPS.map((trap) => trap.mutant))('%s: the number of tries shown is the one a replay gives, whatever the draw', async (id) => {
    const candidate = decimalRunner(programFrom(mutate(bodyOf(translation), MUTANTS.find((m) => m.id === id)!)));
    const found = await search(trials(1, 0), await loadCobol(), candidate, { stopAtFirst: true, fields: PRINTED });
    expect(found.first?.rank).toBe(TRAP_REPORTS.get(id)!.foundOnPage);
  });
  test('the two JavaScript facts quoted on the page are true', () => {
    expect(16.06 * 100).toBe(1605.9999999999998);
    expect(1630 * 0.0715 * 100).toBeLessThan(11654.5);
    expect(163000n * 715n).toBe(116545000n);
  });
});

describe('the copy', () => {
  test('every number asked by the French page exists', () => {
    expect(fill(html, 'fr')).not.toMatch(/\{[\w-]+\}/);
  });
  test('both languages have the same pieces and the same numbers', () => {
    const french = new Map([...html.matchAll(/<(\w+)[^>]*\bdata-t="(\w+)"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => [m[2]!, m[3]!]));
    expect(Object.keys(english).sort()).toEqual([...french.keys()].sort());
    const asked = (text: string) => [...text.matchAll(/\{([\w-]+)\}/g)].map((m) => m[1]!).sort();
    for (const [key, text] of french) expect(asked(english[key]!), key).toEqual(asked(text));
  });
  test('an unknown number stops the build', () => {
    expect(() => fill('{nothing}', 'fr')).toThrow(/nothing/);
  });
  test('French amounts and punctuation use no-break spaces', () => {
    expect(amount(-14577301, 'fr')).toBe('−145\u00a0773,01');
    expect(amount(145773, 'en')).toBe('1,457.73');
    expect(typography("L'écart : combien ?", 'fr')).toBe('L’écart\u00a0: combien\u202f?');
  });
});

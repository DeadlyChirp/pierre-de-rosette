/**
 * Runs COBOL and the three TypeScript versions on the same employees and writes results/campaign.json
 * and results/opening.json (what the page shows before the COBOL module is loaded).
 * Usage: node scripts/campaign.ts [random employees, 200000 by default] [seed]
 */
import { paieExpress } from '../src/naive/paie-express.ts';
import { paieSoignee } from '../src/naive/paie-soignee.ts';
import { compare } from '../src/harness/compare.ts';
import { boundaries, grid, randomEmployees } from '../src/harness/generate.ts';
import { encode, type Employee } from '../src/harness/record.ts';
import { numberRunner, translated, type Runner } from '../src/harness/runner.ts';
import { search, smallest } from '../src/harness/search.ts';
import { runWasi } from '../src/wasi/run.ts';
import { loadCobol, read, save } from './lib.ts';

const random = Number(process.argv[2] ?? 200_000);
const seed = Number(process.argv[3] ?? 20261222);
const PAGE_RANGE = 180_000;
const RANGES = [150_000, PAGE_RANGE, 210_000, 240_000, 270_000, 300_000, 330_000, 360_000, 400_000, 500_000];

const cobol = await loadCobol();
const versions: Record<string, Runner> = { express: numberRunner(paieExpress), soignee: numberRunner(paieSoignee), traduction: translated };

const ranges = [];
for (const from of RANGES) {
  const row: Record<string, number> = { from, to: from + 9999 };
  for (const [name, runner] of Object.entries(versions)) row[name] = (await search(grid(from), cobol, runner)).wrongNet;
  ranges.push(row);
}
console.table(ranges);

const employees: Employee[] = [...boundaries(), ...randomEmployees(seed, random)];
const campaign: Record<string, object> = {};
for (const [name, runner] of Object.entries(versions)) {
  const result = await search(employees, cobol, runner);
  const small = result.first && (await smallest(result.first.employee, cobol, runner));
  campaign[name] = { tested: result.tested, wrong: result.wrong, wrongNet: result.wrongNet, firstField: result.firstField, smallest: small };
  console.log(name, result.wrong, '/', result.tested);
}

/** The build with the D lines active counts how often each branch runs. */
const PARAGRAPHS = ['200-BRUT', '300-COTISATIONS', '300 au-dessus du plafond', '300 sous le plafond', '400-IMPOT', '400 sans impôt', '400 tranche 1', '400 tranche 2', '500-NET', '800-ECRIRE'];
const trace = await WebAssembly.compile(await read('results/build/paie-trace.wasm'));
const { stderr } = await runWasi(trace, employees.map((e) => `${encode(e)}\n`).join(''));
const passes = [...stderr.matchAll(/PASSAGE (\d+) (\d+)/g)].map((m) => ({ branch: PARAGRAPHS[Number(m[1]) - 1], passes: Number(m[2]) }));
if (passes.length !== PARAGRAPHS.length || passes.some((p) => p.passes === 0)) throw new Error('a branch of the COBOL program was never reached');

await save('campaign', 'campaign.ts', { date: new Date().toISOString().slice(0, 10), seed, boundaries: boundaries().length, random, ranges, campaign, coverage: passes });

/**
 * The employee of the first screen: from 1,850.00 upward, the first whose net pay differs by one
 * cent for the most frequent reason.
 */
const from = grid(185_000);
const [reference, express] = await Promise.all([cobol(from), versions.express!(from)]);
const chosen = from.findIndex((_, i) => {
  const found = compare(reference[i]!, express[i]!);
  return found?.field === 'complement' && Math.abs(found.difference) === 1;
});
await save('opening', 'campaign.ts', {
  range: PAGE_RANGE,
  employee: from[chosen],
  cobol: reference[chosen],
  express: express[chosen],
  wrongNet: ranges.find((r) => r.from === PAGE_RANGE)!.express,
});

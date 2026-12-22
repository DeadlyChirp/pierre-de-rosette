/**
 * Plants each mistake of src/harness/mutants.ts in the proved translation and asks the harness to
 * find it. Writes results/mutations.json: how many employees it took, then, trying in the order of
 * the page, how many it took to change a printed line and the smallest employee who shows it.
 */
import { boundaries, randomEmployees, trials } from '../src/harness/generate.ts';
import { MUTANTS, mutate } from '../src/harness/mutants.ts';
import { PRINTED } from '../src/harness/record.ts';
import { decimalRunner } from '../src/harness/runner.ts';
import { search, smallest } from '../src/harness/search.ts';
import { programFrom } from '../src/harness/source.ts';
import { loadCobol, save, translationBody } from './lib.ts';

const SEED = 20261222;
const RANDOM = 200_000;
const cobol = await loadCobol();
const body = await translationBody();
const random = randomEmployees(SEED, RANDOM);
const employees = [...boundaries(), ...random];

const mutants = [];
for (const mutant of MUTANTS) {
  const runner = decimalRunner(programFrom(mutate(body, mutant)));
  const found = (await search(employees, cobol, runner, { stopAtFirst: true })).first;
  const byChance = (await search(random, cobol, runner, { stopAtFirst: true })).first;
  const onPayslip = found && (await search(trials(SEED, RANDOM), cobol, runner, { stopAtFirst: true, fields: PRINTED })).first;
  mutants.push({
    id: mutant.id,
    what: mutant.what,
    detected: found !== undefined,
    foundAfter: found?.rank ?? null,
    foundAfterRandomOnly: byChance?.rank ?? null,
    foundOnPage: onPayslip?.rank ?? null,
    smallest: onPayslip ? await smallest(onPayslip.employee, cobol, runner, PRINTED) : null,
  });
  console.log(mutant.id, found?.rank ?? 'survived', byChance?.rank ?? '-');
}
await save('mutations', 'mutate.ts', {
  seed: SEED,
  budget: employees.length,
  planted: mutants.length,
  detected: mutants.filter((m) => m.detected).length,
  survivors: mutants.filter((m) => !m.detected).map((m) => m.id),
  mutants,
});

import type { Employee } from './record.ts';

/** Says, for each employee of a batch, whether the two programs still disagree. */
export type StillFails = (batch: Employee[]) => Promise<boolean[]>;

const REST: Employee = { matricule: 1, base: 0, heuresSup: 0, regul: 0, parts: 10 };
const ORDER = ['matricule', 'heuresSup', 'regul', 'parts', 'base'] as const;
const NEAR = 300;
const HIGHEST_BASE = 9_999_999;

/** Employees with one field less to read, even if the salary has to grow to make up for it. */
function plainer(e: Employee): Employee[] {
  const bases = [e.base, e.base + e.regul, HIGHEST_BASE].filter((base) => base >= 0 && base <= HIGHEST_BASE);
  return (['heuresSup', 'regul', 'parts'] as const)
    .filter((name) => e[name] !== REST[name])
    .flatMap((name) => bases.map((base) => ({ ...e, base, [name]: REST[name] })));
}

/** Values closer to rest than the current one, the closest first. */
function closer(value: number, rest: number): number[] {
  const distance = Math.abs(value - rest);
  const direction = value < rest ? -1 : 1;
  const steps = new Set<number>();
  for (let d = 0; d < Math.min(distance, NEAR); d++) steps.add(d);
  for (let cut = distance; cut >= 1; cut = Math.floor(cut / 2)) steps.add(distance - cut);
  for (let d = Math.max(0, distance - NEAR); d < distance; d++) steps.add(d);
  return [...steps].sort((a, b) => a - b).map((d) => rest + direction * d);
}

/** Empties, then lowers every field, one at a time, for as long as the disagreement survives. */
export async function shrink(start: Employee, stillFails: StillFails): Promise<Employee> {
  let best = start;
  for (let improved = true; improved; ) {
    improved = false;
    for (let batch = plainer(best); batch.length > 0; batch = plainer(best)) {
      const found = (await stillFails(batch)).indexOf(true);
      if (found < 0) break;
      best = batch[found]!;
      improved = true;
    }
    for (const name of ORDER) {
      const batch = closer(best[name], REST[name]).map((value) => ({ ...best, [name]: value }));
      if (batch.length === 0) continue;
      const found = (await stillFails(batch)).indexOf(true);
      if (found < 0) continue;
      best = batch[found]!;
      improved = true;
    }
  }
  return best;
}

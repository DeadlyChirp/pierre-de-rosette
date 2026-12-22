import type { Employee } from './record.ts';

/** Says, for each employee of a batch, whether the two programs still disagree. */
export type StillFails = (batch: Employee[]) => Promise<boolean[]>;

const REST: Employee = { matricule: 1, base: 0, heuresSup: 0, regul: 0, parts: 10 };
const ORDER = ['matricule', 'heuresSup', 'regul', 'parts', 'base'] as const;
const NEAR = 300;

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

/** Moves every field toward rest, one at a time, for as long as the disagreement survives. */
export async function shrink(start: Employee, stillFails: StillFails): Promise<Employee> {
  let best = start;
  for (let improved = true; improved; ) {
    improved = false;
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

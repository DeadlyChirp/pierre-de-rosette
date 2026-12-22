import type { Employee } from './record.ts';

/** mulberry32: small, seedable, the same sequence in Node and in every browser. */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const employee = (matricule: number, base: number, heuresSup = 0, regul = 0, parts = 10): Employee => ({ matricule, base, heuresSup, regul, parts });

/** Ten thousand consecutive salaries, one per cent, everything else at rest. */
export function grid(from: number, size = 10000): Employee[] {
  return Array.from({ length: size }, (_, i) => employee(i + 1, from + i));
}

/**
 * Both ends of every field and their neighbours, both sides of the ceiling, and a sweep of every
 * cent around the two salaries where the tax bracket changes.
 */
export function boundaries(): Employee[] {
  const bases = [0, 1, 2, 100, 339999, 340000, 340001, 1000000, 9999998, 9999999];
  const hours = [0, 1, 10000, 99998, 99999];
  const adjustments = [0, 1, -1, 10, -10, 999999, -999999];
  const shares = [10, 11, 15, 25, 99];
  const all: Employee[] = [];
  const add = (...values: [number, number?, number?, number?]) => all.push(employee((all.length % 99999) + 1, ...values));
  for (const base of bases) for (const h of hours) for (const r of adjustments) for (const p of shares) add(base, h, r, p);
  for (const centre of [162941, 325756]) for (let cent = -150; cent <= 150; cent++) add(centre + cent);
  return all;
}

/**
 * What the page tries, in this order. Plain salaries come first: when they are enough to show a
 * problem, the example reads better.
 */
export function trials(seed: number, count: number): Employee[] {
  return [...grid(1, 1000), ...boundaries(), ...randomEmployees(seed, count)];
}

/** Random employees. Half of the draws favour small numbers, where cents matter most. */
export function randomEmployees(seed: number, count: number): Employee[] {
  const next = random(seed);
  const below = (max: number) => Math.floor(next() * (next() < 0.5 ? max + 1 : 10 ** (1 + Math.floor(next() * String(max).length)))) % (max + 1);
  return Array.from({ length: count }, (_, i) => {
    const heuresSup = next() < 0.5 ? 0 : below(99999);
    const regul = next() < 0.5 ? 0 : below(999999) * (next() < 0.5 ? -1 : 1) + 0;
    return employee((i % 99999) + 1, below(9999999), heuresSup, regul, 10 + Math.floor(next() * 90));
  });
}

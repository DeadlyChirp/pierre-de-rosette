/**
 * Exact decimal numbers with the storage rules of COBOL. A value is a BigInt and a number of
 * decimals; nothing is ever rounded until it is stored in a field described by a PICTURE clause.
 */
export interface Decimal {
  readonly v: bigint;
  readonly s: number;
}

/** `dec('151.67')`, or `dec('15167', 2)` when the digits come from a file. */
export function dec(text: string, scale?: number): Decimal {
  if (scale !== undefined) return { v: BigInt(text), s: scale };
  const match = /^(-?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (!match || !(match[2] || match[3])) throw new Error(`not a decimal number: ${text}`);
  const decimals = match[3] ?? '';
  const v = BigInt(match[2] + decimals);
  return { v: match[1] ? -v : v, s: decimals.length };
}

const powers: bigint[] = [1n];
function power(n: number): bigint {
  for (let i = powers.length; i <= n; i++) powers.push(powers[i - 1]! * 10n);
  return powers[n]!;
}
const at = (x: Decimal, scale: number) => x.v * power(scale - x.s);

export function plus(...terms: Decimal[]): Decimal {
  const s = Math.max(...terms.map((t) => t.s));
  return { v: terms.reduce((sum, t) => sum + at(t, s), 0n), s };
}
export function minus(first: Decimal, ...others: Decimal[]): Decimal {
  return plus(first, ...others.map((t) => ({ v: -t.v, s: t.s })));
}
export function times(...factors: Decimal[]): Decimal {
  return { v: factors.reduce((product, f) => product * f.v, 1n), s: factors.reduce((sum, f) => sum + f.s, 0) };
}
/** GnuCOBOL keeps 38 more digits than the operands and drops the rest; so does this. */
const DIVISION_DIGITS = 38;
export function divide(a: Decimal, b: Decimal): Decimal {
  if (b.v === 0n) throw new Error('division by zero');
  const extra = DIVISION_DIGITS + Math.max(0, b.s - a.s);
  return { v: (a.v * power(extra)) / b.v, s: a.s - b.s + extra };
}
export function isGreater(a: Decimal, b: Decimal): boolean {
  const s = Math.max(a.s, b.s);
  return at(a, s) > at(b, s);
}

interface Picture {
  signed: boolean;
  digits: number;
  scale: number;
}
const pictures = new Map<string, Picture>();
/** Reads the numeric PICTUREs used here: S, 9, 9(n) and V. */
function picture(clause: string): Picture {
  let pic = pictures.get(clause);
  if (!pic) {
    const match = /^(S?)((?:9(?:\(\d+\))?)*)(?:V((?:9(?:\(\d+\))?)+))?$/.exec(clause);
    if (!match || !(match[2] || match[3])) throw new Error(`unreadable PICTURE: ${clause}`);
    const count = (part = '') => [...part.matchAll(/9(?:\((\d+)\))?/g)].reduce((n, m) => n + Number(m[1] ?? 1), 0);
    const scale = count(match[3]);
    pic = { signed: match[1] === 'S', digits: count(match[2]) + scale, scale };
    pictures.set(clause, pic);
  }
  return pic;
}

function store(clause: string, x: Decimal, round: boolean): Decimal {
  const pic = picture(clause);
  let v = x.v < 0n ? -x.v : x.v;
  if (x.s > pic.scale) {
    const unit = power(x.s - pic.scale);
    v = (round ? v + unit / 2n : v) / unit;
  } else {
    v *= power(pic.scale - x.s);
  }
  v %= power(pic.digits);
  return { v: x.v < 0n && pic.signed ? -v : v, s: pic.scale };
}
/** `COMPUTE X = ...` : extra decimals are cut, extra leading digits are lost. */
export const truncated = (clause: string, x: Decimal) => store(clause, x, false);
/** `COMPUTE X ROUNDED = ...` : the half goes away from zero. */
export const rounded = (clause: string, x: Decimal) => store(clause, x, true);

/** Reads a zoned decimal at a fixed column. In a signed one, the last character carries the sign. */
export function field(line: string, start: number, clause: string): Decimal {
  const pic = picture(clause);
  const text = line.slice(start, start + pic.digits);
  if (!pic.signed) return dec(text, pic.scale);
  const last = '{ABCDEFGHI}JKLMNOPQR'.indexOf(text.at(-1)!);
  if (last < 0) return dec(text, pic.scale);
  const v = BigInt(text.slice(0, -1) + String(last % 10));
  return { v: last > 9 ? -v : v, s: pic.scale };
}

/** The stored digits, without the decimal point. */
export const units = (x: Decimal) => x.v;
/** The nearest double, for whoever wants to leave exact arithmetic. */
export const toNumber = (x: Decimal) => Number(x.v) / 10 ** x.s;

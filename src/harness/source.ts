import * as decimal from '../decimal/decimal.ts';
import type { PayslipDecimals } from '../translated/paie.ts';

/** Everything the body of the translation may call. */
export const TOOLS = Object.keys(decimal);

/** The statements between the braces of `export function paie(ligne) { ... }`, without their indent. */
export function bodyOf(source: string): string {
  const open = source.indexOf('{\n', source.indexOf('export function paie('));
  const close = source.lastIndexOf('\n}');
  if (open < 0 || close < open) throw new Error('paie() not found in the source');
  return source.slice(open + 2, close).replace(/^ {2}/gm, '');
}

/** Turns an edited body back into a program. The page does the same thing inside a sandboxed worker. */
export function programFrom(body: string): (line: string) => PayslipDecimals {
  const make = new Function(...TOOLS, `"use strict"; return function paie(ligne) {\n${body}\n};`);
  return make(...Object.values(decimal)) as (line: string) => PayslipDecimals;
}

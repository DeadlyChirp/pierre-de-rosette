/** Writes every published number from results/ into README.md and SUMMARY.md. Usage: node scripts/report.ts */
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const load = async (name: string) => JSON.parse(await readFile(new URL(`results/${name}.json`, root), 'utf8'));
const [campaign, mutations, module, opening] = await Promise.all(['campaign', 'mutations', 'module', 'opening'].map(load));

const n = (value: number) => value.toLocaleString('en-US');
const euros = (cents: number) => (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });
const NAMES: Record<string, string> = { express: 'Quick rewrite', soignee: 'Careful rewrite, plain numbers', traduction: 'Proved translation' };
type Row = Record<'from' | 'to' | 'express' | 'soignee' | 'traduction', number>;
interface Run { tested: number; wrong: number; wrongNet: number }
interface Mutant { id: string; what: string; detected: boolean; foundAfter: number | null; foundAfterRandomOnly: number | null }

const lines = [
  `**Ten thousand consecutive salaries, one per cent** (\`results/campaign.json\`). Payslips whose net pay differs from COBOL:`,
  '',
  '| Salaries | Quick rewrite | Careful rewrite | Proved translation |',
  '|---|---:|---:|---:|',
  ...(campaign.ranges as Row[]).map((r) => `| ${euros(r.from)} to ${euros(r.to)} | ${n(r.express)} | ${n(r.soignee)} | ${n(r.traduction)} |`),
  '',
  `**The campaign**: ${n(campaign.boundaries)} boundary employees and ${n(campaign.random)} random ones (seed ${campaign.seed}), 11 computed fields compared. These inputs are extreme on purpose (salaries up to 99,999.99, negative adjustments), so the counts say how the versions behave at the edges, not how often a real payroll would be wrong.`,
  '',
  '| Version | Employees | At least one field differs | Net pay differs |',
  '|---|---:|---:|---:|',
  ...Object.entries(campaign.campaign as Record<string, Run>).map(([name, r]) => `| ${NAMES[name]} | ${n(r.tested)} | ${n(r.wrong)} | ${n(r.wrongNet)} |`),
  '',
  `Zero differences in ${n(campaign.campaign.traduction.tested)} trials is evidence, not a proof: for the ${n(campaign.random)} random ones alone, the rule of three puts the 95% upper bound of the disagreement rate at ${(3 / campaign.random).toExponential(1)}, for inputs drawn the same way.`,
  '',
  `**Mutation testing** (\`results/mutations.json\`): ${mutations.planted} mistakes planted in the proved translation, ${mutations.detected} found.`,
  '',
  '| Planted mistake | Found after (boundaries first) | Found after (random only) |',
  '|---|---:|---:|',
  ...(mutations.mutants as Mutant[]).map((m) => `| ${m.what} | ${m.detected ? n(m.foundAfter!) : 'survives'} | ${m.foundAfterRandomOnly ? n(m.foundAfterRandomOnly) : 'survives'} |`),
  '',
  `The ${mutations.survivors.length} survivors change no result, for the reason given in each line.`,
  '',
  `**The module**: ${module.compiler}, ${n(module.bytes)} bytes, ${n(module.gzipBytes)} compressed.`,
];

const path = new URL('README.md', root);
const readme = await readFile(path, 'utf8');
const block = /(<!-- numbers -->)[\s\S]*(<!-- \/numbers -->)/;
if (!block.test(readme)) throw new Error('README.md has no numbers block');
await writeFile(path, readme.replace(block, (_all, open: string, close: string) => `${open}\n${lines.join('\n')}\n${close}`));

const page = (campaign.ranges as Row[]).find((r) => r.from === opening.range)!;
const { tested, wrong } = campaign.campaign.traduction as Run;
if (wrong !== 0) throw new Error('the translation differs from COBOL: the summary would be false');
const fr = (value: number) => n(value).replaceAll(',', ' ');
await writeFile(
  new URL('SUMMARY.md', root),
  `FR : Pierre de Rosette, reprise d'un programme COBOL en TypeScript avec vérification au centime (GnuCOBOL compilé en WebAssembly, tests différentiels, tests par mutation) : 0 écart sur ${fr(tested)} salariés générés, là où une réécriture rapide se trompe sur ${fr(page.express)} bulletins sur 10 000. Paie fictive. Projet personnel réalisé avec l'aide de l'IA, décembre 2026.

EN: Pierre de Rosette, a COBOL program moved to TypeScript and checked to the cent (GnuCOBOL compiled to WebAssembly, differential and mutation testing): 0 differences on ${n(tested)} generated employees, where a quick rewrite gets ${n(page.express)} payslips out of 10,000 wrong. Fictional payroll. Personal project built with AI assistance, December 2026.
`,
);
console.log('README.md and SUMMARY.md updated');

/** The notes are written by hand: say so when a number in them is out of date. */
const notes = await readFile(new URL('NOTES.md', root), 'utf8');
const quoted = [tested, page.express, campaign.boundaries, campaign.random, Math.max(...(campaign.ranges as Row[]).map((r) => r.soignee))].map(fr);
const missing = [...quoted, `cài ${mutations.planted} lỗi`, `tìm ra ${mutations.detected}`].filter((text) => !notes.includes(text));
if (missing.length > 0) throw new Error(`NOTES.md is out of date, missing: ${missing.join(', ')}`);

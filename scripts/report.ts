/** Writes every published number from results/ into README.md. Usage: node scripts/report.ts */
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const load = async (name: string) => JSON.parse(await readFile(new URL(`results/${name}.json`, root), 'utf8'));
const [campaign, mutations, module] = await Promise.all(['campaign', 'mutations', 'module'].map(load));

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

const { tested, wrong } = campaign.campaign.traduction as Run;
if (wrong !== 0) throw new Error('the translation differs from COBOL');
console.log(`README.md updated, ${n(tested)} salaries compared`);

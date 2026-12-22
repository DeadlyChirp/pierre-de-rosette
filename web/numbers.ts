import campaign from '../results/campaign.json' with { type: 'json' };
import module from '../results/module.json' with { type: 'json' };
import mutations from '../results/mutations.json' with { type: 'json' };
import opening from '../results/opening.json' with { type: 'json' };
import { amount, euros, integer, type Lang } from './format.ts';

/** Every number of the page copy, by name. The copy writes `{name}`; nothing is typed by hand. */
export function numbers(lang: Lang): Record<string, string> {
  const { employee, cobol, express } = opening;
  const { campaign: runs, ranges } = campaign;
  const page = ranges.find((r) => r.from === opening.range)!;
  const careful = ranges.map((r) => r.soignee);
  return {
    base: amount(employee.base, lang),
    from: euros(page.from, lang),
    to: euros(page.to, lang),
    'cobol-brut': amount(cobol.brut, lang),
    'cobol-retraite': amount(cobol.retraite, lang),
    'cobol-complement': amount(cobol.complement, lang),
    'cobol-solidarite': amount(cobol.solidarite, lang),
    'cobol-impot': amount(cobol.impot, lang),
    'cobol-net': amount(cobol.net, lang),
    'ts-brut': amount(express.brut, lang),
    'ts-retraite': amount(express.retraite, lang),
    'ts-complement': amount(express.complement, lang),
    'ts-solidarite': amount(express.solidarite, lang),
    'ts-impot': amount(express.impot, lang),
    'ts-net': amount(express.net, lang),
    tested: integer(runs.traduction.tested, lang),
    wrong: integer(runs.traduction.wrong, lang),
    boundaries: integer(campaign.boundaries, lang),
    random: integer(campaign.random, lang),
    seed: String(campaign.seed),
    date: new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(campaign.date)),
    carefulMin: integer(Math.min(...careful), lang),
    carefulMax: integer(Math.max(...careful), lang),
    ranges: integer(ranges.length, lang),
    planted: integer(mutations.planted, lang),
    detected: integer(mutations.detected, lang),
    survivors: integer(mutations.survivors.length, lang),
    kilobytes: integer(Math.round(module.bytes / 1000), lang),
    zipped: integer(Math.round(module.gzipBytes / 1000), lang),
  };
}

export const fill = (text: string, lang: Lang): string => {
  const values = numbers(lang);
  return text.replace(/\{([\w-]+)\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`unknown number {${name}}`);
    return value;
  });
};

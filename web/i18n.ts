import { typography, type Lang } from './format.ts';
import { fill } from './numbers.ts';

/** English copy. The French original is the HTML itself, read from the page before the first switch. */
const english: Record<string, string> = {
  author: "<strong>Thanh Long TANG</strong> · personal project: rewrite an old payroll program, then check to the cent that nothing changed.",
  title: 'One cent off. How many people are affected?',
  oldName: 'The old program',
  oldNote: 'COBOL. The reference: this is what was paid.',
  newName: 'Its modern rewrite',
  newNote: 'TypeScript. Same rules, written the way we would write them today.',
  brut: 'Gross salary',
  retraite: 'Pension',
  complement: 'Top-up<span class="wide"> pension</span>',
  solidarite: 'Solidarity',
  impot: 'Income tax',
  net: 'Net pay',
  sayStart: 'Both programs will work out 10,000 salaries, from {from} to {to}, right here in your browser.',
  countLabel: 'wrong payslips out of 10,000',
  fieldCaption: 'One square per salary. One row per euro, one column per cent.',
  vExpress: 'Quick rewrite',
  vSoignee: 'Careful rewrite',
  vTraduction: 'Proved translation',
  engineIdle: 'Fictional payroll: rates, ceiling and employees are invented. The COBOL program ({kilobytes} kB) is loading.',
  stoneTitle: 'The same text, three times',
  stoneLead: 'The Rosetta Stone carries one decree in three scripts; comparing them is how hieroglyphs were read. Here each payroll rule is written three times: in COBOL, in plain English, in TypeScript. Touch one.',
  scriptWords: 'English',
  whole: 'Read both programs in full',
  trapsTitle: 'Six traps, and the smallest salary that falls into each',
  trapsLead: 'I put these mistakes back into the good translation, one at a time. The test bench found them all, then shrank each case to the simplest one: often a salary of a few cents that you can work out by hand.',
  breakTitle: 'Break the proof',
  breakLead: 'This is the translation. Change whatever you like: COBOL and your version work on the same employees again, and the smallest disagreement comes up. Your code stays in your browser.',
  codeLabel: 'Translation of PAIE, in JavaScript',
  tryIt: 'Look for a disagreement',
  reset: 'Put the good translation back',
  proveTitle: 'What “prove” means here',
  proveText: `<p>This is proof by testing, not a mathematical demonstration. {tested} fictional employees went through both programs: {boundaries} at the limits (zero, maximum, one cent either side of the ceiling and of the brackets), {random} drawn at random with a draw anyone can repeat. Eleven amounts compared per employee. {wrong} differences.</p>
<p>To know whether the test bench sees clearly, I planted {planted} mistakes in the translation. It finds {detected}. The other {survivors} write “greater or equal” instead of “greater” where both formulas give the same amount: they change no payslip.</p>
<p>COBOL is the reference because it is what paid people, not because it counts better. Where it is wrong, the translation is wrong in the same way and says so; fixing it is a separate decision.</p>
<h3>What is not covered</h3>
<p>A damaged file (letters where digits should be), a tax share below 1, and the other subjects of a real migration: dates, indexed files, chains of programs. The compiler is GnuCOBOL 3.2; a large IBM system may differ on details. The program itself was written for this project, in the style of the 1970s.</p>`,
  coverCaption: 'Times each branch of the COBOL program was run',
  footerWho: 'Personal project by Thanh Long TANG, built with AI assistance in December 2026. Computed live in your browser: the 10,000 payslips, the replayed traps and your own attempts. Recorded on {date}: the campaign of {tested} employees, the planted mistakes and the branch counts.',
  footerLicence: 'The COBOL module ({zipped} kB compressed) contains the run-time library of <a href="https://gnucobol.sourceforge.io/">GnuCOBOL 3.2</a> and <a href="https://gmplib.org/">GMP 6.3.0</a>, under the LGPL, and <a href="https://github.com/WebAssembly/wasi-libc">wasi-libc</a>; it is built with <a href="https://www.npmjs.com/package/@live-codes/cobol-wasm">@live-codes/cobol-wasm</a>, whose <a href="https://github.com/seo-rii/wasm-llvm">recipe is public</a>. <a href="./licences.txt">Full licences</a>. Hepta Slab, Zilla Slab and Courier Prime fonts, OFL licence.',
};
const titles: Record<Lang, string> = {
  fr: document.title,
  en: 'Rosetta Stone: an old payroll program, rewritten and checked to the cent',
};

const french = new Map<string, string>();
for (const element of document.querySelectorAll<HTMLElement>('[data-t]')) french.set(element.dataset.t!, element.innerHTML);

export const translationKeys = { english: Object.keys(english), french: [...french.keys()] };

const KEY = 'pierre-lang';
export let lang: Lang = 'fr';
const listeners: (() => void)[] = [];
export const onLanguage = (listener: () => void) => listeners.push(listener);

/** Picks the sentence of the current language and applies its punctuation. */
export const t = (fr: string, en: string) => typography(lang === 'fr' ? fr : en, lang);

function show(next: Lang): void {
  lang = next;
  document.documentElement.lang = next;
  document.title = titles[next];
  for (const element of document.querySelectorAll<HTMLElement>('[data-t]')) {
    const key = element.dataset.t!;
    element.innerHTML = next === 'fr' ? french.get(key)! : typography(fill(english[key]!, 'en'), 'en');
  }
  const toggle = document.querySelector<HTMLButtonElement>('#lang')!;
  toggle.textContent = next === 'fr' ? 'English' : 'Français';
  toggle.lang = next === 'fr' ? 'en' : 'fr';
  toggle.setAttribute('aria-label', next === 'fr' ? 'Read this page in English' : 'Lire cette page en français');
  for (const listener of listeners) listener();
}

function remembered(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function startLanguage(): void {
  document.querySelector('#lang')!.addEventListener('click', () => {
    const next = lang === 'fr' ? 'en' : 'fr';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode: the choice lasts as long as the page.
    }
    show(next);
  });
  const asked = new URLSearchParams(location.search).get('lang') ?? remembered();
  if (asked === 'en') show('en');
  else for (const listener of listeners) listener();
}

import opening from '../results/opening.json' with { type: 'json' };
import module from '../results/module.json' with { type: 'json' };
import { PRINTED, type Payslip } from '../src/harness/record.ts';
import { startBreaker } from './breaker.ts';
import type { Version } from './cobol.worker.ts';
import { payEveryone, startEngine } from './engine.ts';
import { Field } from './field.ts';
import { amount, euros, integer } from './format.ts';
import { lang, onLanguage, startLanguage, t } from './i18n.ts';
import { numbers } from './numbers.ts';
import { startStone } from './stone.ts';
import { startTraps } from './traps.ts';
import campaign from '../results/campaign.json' with { type: 'json' };

const get = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const RANGE = opening.range;
const FIRST = opening.employee.base - RANGE;

interface Run {
  cobol: Payslip[];
  other: Payslip[];
  wrong: number;
  ms: number;
}
const runs: Partial<Record<Version, Run>> = {};
/** What the button does next: obvious rewrite, careful rewrite, proved translation, then nothing more to run. */
const nextVersion = (): Version | undefined => (runs.traduction ? undefined : (['express', 'soignee', 'traduction'] as const).find((name) => !runs[name]));
let version: Version = 'express';
let selected = FIRST;
let busy = false;
let failure = '';
let engine: 'loading' | 'ready' | 'unavailable' = 'loading';
let loaded = 0;

const field = new Field(get<HTMLCanvasElement>('#field'), selected, (index) => {
  selected = index;
  if (runs[version]) render();
  else void pay(version);
});

async function pay(next: Version): Promise<void> {
  if (busy) return;
  version = next;
  failure = '';
  if (!runs[next]) {
    busy = true;
    field.clear();
    render();
    const run: Run = { cobol: [], other: [], wrong: 0, ms: 0 };
    try {
      await payEveryone(next, RANGE, (part) => {
        run.ms = part.ms;
        part.cobol.forEach((slip, i) => {
          const wrong = slip.net !== part.other[i]!.net;
          run.cobol.push(slip);
          run.other.push(part.other[i]!);
          if (wrong) run.wrong++;
          field.set(part.at + i, wrong ? 'wrong' : 'right');
        });
        get('#count').textContent = integer(run.wrong, lang);
      });
      runs[next] = run;
    } catch (error) {
      failure = String(error);
    }
    busy = false;
  } else {
    const run = runs[next];
    run.cobol.forEach((slip, i) => field.set(i, slip.net === run.other[i]!.net ? 'right' : 'wrong'));
  }
  render();
}

function sentence(): string {
  const run = runs[version];
  const known = numbers(lang);
  if (failure) return t(`Le calcul s'est arrêté : rechargez la page. (${failure})`, `The run stopped: reload the page. (${failure})`);
  if (busy) return t('Les deux programmes calculent les mêmes salaires…', 'Both programs are working out the same salaries…');
  if (!run) return t(`Les deux programmes vont calculer 10 000 salaires, de ${known.from} à ${known.to}, ici, dans votre navigateur.`, `Both programs will work out 10,000 salaries, from ${known.from} to ${known.to}, right here in your browser.`);
  if (version === 'express') {
    return t(
      `Presque toujours un centime. Et la rayure n'est pas un hasard : sans le mot ROUNDED (« arrondi »), COBOL coupe après le centime ; la réécriture, elle, arrondit. On recommence, en respectant chaque règle ?`,
      `Nearly always one cent. And the stripes are no accident: without the word ROUNDED, COBOL cuts after the cent; the rewrite rounds. Shall we start again, keeping to every rule?`,
    );
  }
  if (version === 'soignee') {
    return t(
      `Toutes les règles sont respectées, et il reste des bulletins faux. La faute aux nombres ordinaires : pour JavaScript, 16,06 × 100 font 1605,9999999999998, et la coupe enlève un centime. Sur d'autres tranches de salaires, il y a de ${known.carefulMin} à ${known.carefulMax} bulletins faux.`,
      `Every rule is respected, and some payslips are still wrong. Ordinary numbers are to blame: to JavaScript, 16.06 × 100 is 1605.9999999999998, and the cut takes a cent away. On other salary ranges, between ${known.carefulMin} and ${known.carefulMax} payslips are wrong.`,
    );
  }
  return t(
    `Chaque coupe et chaque arrondi du COBOL ont été traduits tels quels. Sur ${known.tested} autres salariés fictifs, limites comprises : aucun écart. C'est vérifié par l'essai, pas démontré.`,
    `Every cut and every rounding of the COBOL was translated as it stands. On ${known.tested} other fictional employees, limits included: no difference. This is checked by testing, not mathematically proved.`,
  );
}

function render(): void {
  const run = runs[version];
  get('#say').textContent = sentence();
  const go = get<HTMLButtonElement>('#go');
  go.disabled = busy || engine === 'unavailable';
  const labels = {
    express: t('Payer tout le monde', 'Pay everyone'),
    soignee: t('Réécrire avec soin', 'Rewrite with care'),
    traduction: t('Traduire avec preuve', 'Translate with proof'),
    done: t('Voir les règles, une par une', 'See the rules, one by one'),
  };
  go.textContent = busy ? t('Calcul en cours…', 'Working…') : labels[nextVersion() ?? 'done'];
  if (!busy) get('#count').textContent = run ? integer(run.wrong, lang) : '?';
  get('.everyone').dataset.state = busy ? 'busy' : !run ? 'idle' : run.wrong ? 'wrong' : 'clean';

  for (const button of document.querySelectorAll<HTMLButtonElement>('#versions button')) {
    const name = button.dataset.version as Version;
    button.setAttribute('aria-pressed', String(Boolean(runs[name] || busy) && name === version));
    button.disabled = busy;
    button.querySelector('b')!.textContent = runs[name] ? integer(runs[name].wrong, lang) : '?';
  }

  const mine: Payslip = run?.other[selected] ?? opening.express;
  const reference: Payslip = run?.cobol[selected] ?? opening.cobol;
  for (const name of PRINTED) {
    const left = document.querySelector(`[data-cell="cobol-${name}"]`);
    const right = document.querySelector(`[data-cell="ts-${name}"]`);
    if (!left || !right) continue;
    left.textContent = amount(reference[name]!, lang);
    right.textContent = amount(mine[name]!, lang);
    right.classList.toggle('off', reference[name] !== mine[name]);
  }
  const proved = version === 'traduction' && run;
  get('#new-name').textContent = proved ? t('Sa traduction prouvée', 'Its proved translation') : t('Sa réécriture moderne', 'Its modern rewrite');
  get('#new-note').textContent = proved
    ? t('TypeScript. Écrite règle par règle, puis comparée au COBOL.', 'TypeScript. Written rule by rule, then compared with COBOL.')
    : t("TypeScript. Mêmes règles, écrites comme on les écrirait aujourd'hui.", 'TypeScript. Same rules, written the way we would write them today.');
  get('#field').setAttribute(
    'aria-label',
    t(
      `Dix mille salaires, un carré par salaire. Choisi : ${euros(RANGE + selected, lang)}, net ${euros(reference.net, lang)} en COBOL et ${euros(mine.net, lang)} en TypeScript. Les flèches changent de salaire.`,
      `Ten thousand salaries, one square per salary. Selected: ${euros(RANGE + selected, lang)}, net ${euros(reference.net, lang)} in COBOL and ${euros(mine.net, lang)} in TypeScript. Arrow keys move to another salary.`,
    ),
  );
  renderEngine(run);
}

function renderEngine(run: Run | undefined): void {
  const size = integer(Math.round(module.bytes / 1000), lang);
  const fiction = t('Paie fictive : taux, plafond et salariés sont inventés.', 'Fictional payroll: rates, ceiling and employees are invented.');
  const line = {
    loading: t(`Le programme COBOL se charge : ${integer(Math.round(loaded / 1000), lang)} ko sur ${size}.`, `The COBOL program is loading: ${integer(Math.round(loaded / 1000), lang)} of ${size} kB.`),
    ready: run
      ? t(`Les 10 000 salaires sont passés dans les deux programmes, dans votre navigateur, en ${integer(Math.round(run.ms), lang)} ms.`, `The 10,000 salaries went through both programs, in your browser, in ${integer(Math.round(run.ms), lang)} ms.`)
      : t(`Le programme COBOL, écrit comme en 1975 (${size} ko), est chargé dans la page.`, `The COBOL program, written as in 1975 (${size} kB), is loaded in the page.`),
    unavailable: t("Le programme COBOL n'a pas pu se charger : votre navigateur ou votre réseau l'a refusé. Rechargez la page pour réessayer.", 'The COBOL program could not be loaded: your browser or your network refused it. Reload the page to try again.'),
  }[engine];
  get('#engine').textContent = `${fiction} ${line}`;
}

get('#go').addEventListener('click', () => {
  const next = nextVersion();
  if (!next) {
    get('#pierre').scrollIntoView();
    return;
  }
  void pay(next);
  const figure = get('.everyone');
  if (figure.getBoundingClientRect().top > innerHeight * 0.45) figure.scrollIntoView({ block: 'end' });
});
for (const button of document.querySelectorAll<HTMLButtonElement>('#versions button')) {
  button.addEventListener('click', () => void pay(button.dataset.version as Version));
}

startStone();
const breaker = startBreaker();
startTraps(breaker.load);
onLanguage(() => {
  render();
  get('#coverage').replaceChildren(
    ...campaign.coverage.map(({ branch, passes }) => {
      const row = document.createElement('tr');
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = branch;
      const cell = document.createElement('td');
      cell.textContent = integer(passes, lang);
      row.append(name, cell);
      return row;
    }),
  );
});
startLanguage();

/** The first screen is already complete: the COBOL module only starts loading after it. */
const begin = () =>
  setTimeout(
    () =>
      startEngine((status) => {
        if (status.kind === 'loading') loaded = status.loaded;
        else engine = status.kind;
        if (!busy) render();
      }),
    0,
  );
if (document.readyState === 'complete') begin();
else addEventListener('load', begin, { once: true });

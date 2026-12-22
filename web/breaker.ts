import translationSource from '../src/translated/paie.ts?raw';
import { trials } from '../src/harness/generate.ts';
import { MUTANTS, mutate } from '../src/harness/mutants.ts';
import { PRINTED, type FieldName, type Payslip } from '../src/harness/record.ts';
import { search, smallest, type Smallest } from '../src/harness/search.ts';
import { bodyOf } from '../src/harness/source.ts';
import { cobol } from './engine.ts';
import { euros, integer } from './format.ts';
import { lang, onLanguage, t } from './i18n.ts';
import { numbers } from './numbers.ts';
import { CodeError, sandbox } from './sandbox.ts';
import { LINE_NAMES } from './trap-list.ts';

const TRIES = 10_000;
const PRESETS: [mutant: string, fr: string, en: string][] = [
  ['complement-rounded', 'Arrondir la complémentaire', 'Round the top-up pension'],
  ['retraite-float', 'Compter la retraite en nombres JavaScript', 'Use JavaScript numbers for the pension'],
  ['ceiling-inclusive', 'Écrire « supérieur ou égal » au plafond', 'Write “greater or equal” at the ceiling'],
];

type Outcome =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'equal'; tested: number; edited: boolean }
  | { kind: 'inside'; field: FieldName; rank: number }
  | { kind: 'differs'; rank: number; example: Smallest }
  | { kind: 'code'; error: CodeError }
  | { kind: 'engine'; reason: string };

const proved = bodyOf(translationSource);

export function startBreaker(): { load: (mutant: string) => void } {
  const get = <T extends HTMLElement>(id: string) => document.querySelector<T>(id)!;
  const editor = get<HTMLTextAreaElement>('#code');
  const verdict = get('#verdict');
  const button = get<HTMLButtonElement>('#try');
  const presets = get('#presets');
  let outcome: Outcome = { kind: 'idle' };
  editor.value = proved;

  const say = (next: Outcome) => {
    outcome = next;
    button.disabled = next.kind === 'busy';
    render();
  };

  async function run(): Promise<void> {
    if (outcome.kind === 'busy') return;
    say({ kind: 'busy' });
    const box = sandbox(editor.value);
    try {
      const employees = trials(Date.now(), TRIES);
      const onPayslip = await search(employees, cobol, box.run, { stopAtFirst: true, fields: PRINTED });
      if (onPayslip.first) {
        say({ kind: 'differs', rank: onPayslip.first.rank, example: await smallest(onPayslip.first.employee, cobol, box.run, PRINTED) });
        return;
      }
      const inside = await search(employees, cobol, box.run, { stopAtFirst: true });
      if (inside.first) say({ kind: 'inside', field: inside.first.difference.field, rank: inside.first.rank });
      else say({ kind: 'equal', tested: inside.tested, edited: editor.value !== proved });
    } catch (error) {
      say(error instanceof CodeError ? { kind: 'code', error } : { kind: 'engine', reason: String(error) });
    } finally {
      box.close();
      verdict.scrollIntoView({ block: 'nearest' });
    }
  }

  const paragraph = (text: string, className = '') => {
    const p = document.createElement('p');
    p.textContent = text;
    if (className) p.className = className;
    return p;
  };
  const headline = (text: string) => paragraph(text, 'headline');

  function render(): void {
    verdict.dataset.kind = outcome.kind;
    switch (outcome.kind) {
      case 'idle':
        verdict.replaceChildren(paragraph(t("Le résultat s'affichera ici : le plus petit salarié sur lequel les deux programmes ne sont pas d'accord, ou rien si aucun n'est trouvé.", 'The result will appear here: the smallest employee on whom the two programs disagree, or nothing if none is found.'), 'waiting'));
        break;
      case 'busy':
        verdict.replaceChildren(paragraph(t('Les deux programmes calculent…', 'Both programs are working…')));
        break;
      case 'equal': {
        const n = integer(outcome.tested, lang);
        verdict.replaceChildren(
          headline(t(`Aucun désaccord sur ${n} salariés.`, `No disagreement on ${n} employees.`)),
          paragraph(
            outcome.edited
              ? t("Votre version paie comme le COBOL, sur tout ce qui a été essayé. Soit votre changement ne change rien, soit il se cache mieux que ça.", 'Your version pays like COBOL on everything that was tried. Either your change changes nothing, or it hides better than that.')
              : t("C'est la traduction d'origine. Changez une ligne et relancez.", 'This is the original translation. Change a line and run it again.'),
          ),
          paragraph(t(`C'est un essai rapide. La campagne enregistrée, décrite plus bas, en compare ${numbers(lang).tested}.`, `This is a quick run. The recorded campaign, described below, compares ${numbers(lang).tested}.`)),
        );
        break;
      }
      case 'inside':
        verdict.replaceChildren(
          headline(t('Le bulletin est bon, mais pas le calcul.', 'The payslip is right, the working is not.')),
          paragraph(t(`Aucune ligne imprimée ne change, mais la valeur intermédiaire « ${outcome.field} » n'est plus celle du COBOL dès l'essai ${integer(outcome.rank, lang)}.`, `No printed line changes, but the intermediate value “${outcome.field}” is no longer the COBOL one from try ${integer(outcome.rank, lang)}.`)),
        );
        break;
      case 'differs':
        verdict.replaceChildren(
          headline(t(`Désaccord trouvé à l'essai ${integer(outcome.rank, lang)}.`, `Disagreement found on try ${integer(outcome.rank, lang)}.`)),
          paragraph(describe(outcome.example)),
          comparison(outcome.example),
        );
        break;
      case 'code':
        verdict.replaceChildren(...codeProblem(outcome.error));
        break;
      case 'engine':
        verdict.replaceChildren(headline(t("Le programme COBOL n'a pas répondu.", 'The COBOL program did not answer.')), paragraph(outcome.reason, 'raw'));
        break;
    }
  }

  function codeProblem(error: CodeError): HTMLElement[] {
    if (error.reason === 'timeout') return [headline(t('Votre code a été arrêté.', 'Your code was stopped.')), paragraph(t(`Il n'a pas répondu en ${error.message} secondes. Une boucle sans fin, peut-être ?`, `It did not answer within ${error.message} seconds. An endless loop, perhaps?`))];
    const title = error.reason === 'syntax' ? t('Ce code ne se lit pas.', 'This code cannot be read.') : t("Ce code s'arrête en route.", 'This code stops half-way.');
    return [headline(title), paragraph(t('Message du navigateur :', 'Message from the browser:')), paragraph(error.message, 'raw')];
  }

  function describe({ employee }: Smallest): string {
    const parts = [t(`salaire ${euros(employee.base, lang)}`, `salary ${euros(employee.base, lang)}`)];
    if (employee.heuresSup) parts.push(t(`${employee.heuresSup / 100} h supplémentaires`, `${employee.heuresSup / 100} h overtime`).replace('.', lang === 'fr' ? ',' : '.'));
    if (employee.regul) parts.push(t(`rappel ${euros(employee.regul, lang)}`, `adjustment ${euros(employee.regul, lang)}`));
    if (employee.parts !== 10) parts.push(t(`${String(employee.parts / 10).replace('.', ',')} parts`, `${employee.parts / 10} tax shares`));
    return t(`Le plus petit exemple : ${parts.join(', ')}.`, `The smallest example: ${parts.join(', ')}.`);
  }

  function comparison({ reference, candidate }: Smallest): HTMLTableElement {
    const table = document.createElement('table');
    table.className = 'side';
    const head = table.createTHead().insertRow();
    for (const name of [t('Ligne', 'Line'), 'COBOL', t('Votre version', 'Your version')]) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = name;
      head.append(cell);
    }
    const body = table.createTBody();
    const value = (slip: Payslip, name: FieldName) => (slip[name] === undefined ? '' : euros(slip[name], lang));
    for (const name of PRINTED) {
      const row = body.insertRow();
      const title = document.createElement('th');
      title.scope = 'row';
      title.textContent = LINE_NAMES[name as keyof typeof LINE_NAMES][lang === 'fr' ? 0 : 1];
      row.append(title);
      row.insertCell().textContent = value(reference, name);
      const mine = row.insertCell();
      mine.textContent = value(candidate, name);
      if (reference[name] !== candidate[name]) mine.className = 'off';
    }
    return table;
  }

  function load(id: string): void {
    editor.value = mutate(proved, MUTANTS.find((m) => m.id === id)!);
    const changed = MUTANTS.find((m) => m.id === id)!.replace;
    const at = editor.value.indexOf(changed);
    const line = editor.value.slice(0, at).split('\n').length;
    editor.scrollTop = Math.max(0, line - 6) * Number.parseFloat(getComputedStyle(editor).lineHeight);
    editor.scrollLeft = 0;
    editor.setSelectionRange(at, at + changed.length);
    void run();
  }

  button.addEventListener('click', () => void run());
  get('#reset').addEventListener('click', () => {
    editor.value = proved;
    say({ kind: 'idle' });
  });
  onLanguage(() => {
    presets.replaceChildren(
      paragraph(t('Des idées :', 'Some ideas:')),
      ...PRESETS.map(([id, fr, en]) => {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.className = 'plain';
        choice.textContent = t(fr, en);
        choice.addEventListener('click', () => load(id));
        return choice;
      }),
    );
    render();
  });
  return {
    load(id) {
      document.querySelector('#casser')!.scrollIntoView({ block: 'start' });
      load(id);
    },
  };
}

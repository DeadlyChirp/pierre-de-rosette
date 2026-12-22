import mutations from '../results/mutations.json' with { type: 'json' };
import { euros, integer, typography } from './format.ts';
import { lang, onLanguage, t } from './i18n.ts';
import { LINE_NAMES, TRAPS, type MutationReport } from './trap-list.ts';

const reports = new Map((mutations.mutants as MutationReport[]).map((m) => [m.id, m]));

function element<K extends keyof HTMLElementTagNameMap>(name: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(name);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

export function startTraps(replay: (mutant: string) => void): void {
  const list = document.querySelector<HTMLOListElement>('#traps')!;
  onLanguage(() => {
    const pick = lang === 'fr' ? 0 : 1;
    list.replaceChildren(
      ...TRAPS.map((trap) => {
        const { smallest, foundOnPage } = reports.get(trap.mutant)!;
        const { employee, reference, candidate } = smallest!;
        const money = (cents: number) => euros(cents, lang);
        const [title, text] = lang === 'fr' ? trap.fr : trap.en;
        const input = trap.input ? trap.input(employee, money)[pick] : t(`salaire de ${money(employee.base)}`, `salary of ${money(employee.base)}`);

        const item = element('li', '');
        const words = element('div', 'words');
        words.append(element('h3', '', typography(title, lang)), element('p', '', typography(text, lang)));

        const proof = element('table', 'proof');
        const caption = proof.createCaption();
        caption.textContent = typography(input, lang);
        const row = (name: string, value: number, off: boolean) => {
          const line = proof.insertRow();
          const head = element('th', '', name);
          head.scope = 'row';
          line.append(head, element('td', off ? 'off' : '', money(value)));
        };
        const line = LINE_NAMES[trap.line][pick]!;
        row(`${line}, COBOL`, reference[trap.line]!, false);
        row(t(`${line}, avec l'erreur`, `${line}, with the mistake`), candidate[trap.line]!, true);

        const again = element('button', 'plain', t('Rejouer', 'Replay'));
        again.type = 'button';
        again.setAttribute('aria-label', t(`Rejouer le piège : ${title}`, `Replay the trap: ${title}`));
        again.addEventListener('click', () => replay(trap.mutant));
        const found = element('p', 'found', t(`Trouvé au ${integer(foundOnPage!, lang)}e essai.`, `Found on try ${integer(foundOnPage!, lang)}.`));
        const foot = element('div', 'foot');
        foot.append(found, again);
        item.append(words, proof, foot);
        return item;
      }),
    );
  });
}

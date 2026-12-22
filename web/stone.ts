import cobolSource from '../cobol/PAIE.cbl?raw';
import translationSource from '../src/translated/paie.ts?raw';
import { lang, onLanguage, t } from './i18n.ts';
import { cobolLines, RULES, translationLines, type Line } from './stone-rules.ts';

function code(lines: Line[], language: string, label: string): HTMLElement {
  const pre = document.createElement('pre');
  pre.className = `cut ${language}`;
  pre.setAttribute('aria-label', label);
  for (const { mark, text } of lines) {
    const row = document.createElement('span');
    row.dataset.mark = mark;
    // COBOL names contain hyphens: each name stays in one piece when the line wraps.
    for (const piece of text.split(/(\s+)/)) {
      if (!piece.includes('-') || piece === '-') row.append(piece);
      else row.append(Object.assign(document.createElement('b'), { textContent: piece }));
    }
    row.append('\n');
    pre.append(row);
  }
  return pre;
}

export function startStone(): void {
  const list = document.querySelector<HTMLOListElement>('#rules')!;
  const items = RULES.map((rule) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    item.append(code(cobolLines(cobolSource, rule.cobol), 'cobol', 'COBOL'), button, code(translationLines(translationSource, rule.ts), 'ts', 'TypeScript'));
    item.addEventListener('click', () => choose(item));
    list.append(item);
    return { rule, item, button };
  });
  function choose(chosen: HTMLElement): void {
    for (const { item, button } of items) {
      item.classList.toggle('lit', item === chosen);
      button.setAttribute('aria-expanded', String(item === chosen));
    }
  }
  // On a phone only the chosen rule shows its code, so the first one is open from the start.
  const first = matchMedia('(max-width: 1020px)').matches ? RULES[0]!.id : 'complement';
  choose(items.find(({ rule }) => rule.id === first)!.item);
  onLanguage(() => {
    for (const { rule, button } of items) button.textContent = t(rule.fr, rule.en);
    list.lang = lang;
  });
  document.querySelector('#whole-cobol')!.textContent = cobolSource;
  document.querySelector('#whole-ts')!.textContent = translationSource;
}

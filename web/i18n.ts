import { english } from './english.ts';
import { typography, type Lang } from './format.ts';
import { fill } from './numbers.ts';

const titles: Record<Lang, string> = {
  fr: document.title,
  en: 'Rosetta Stone: an old payroll program, rewritten and checked to the cent',
};

/** The French original, read from the page before the first switch. */
const french = new Map<string, string>();
for (const element of document.querySelectorAll<HTMLElement>('[data-t]')) french.set(element.dataset.t!, element.innerHTML);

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

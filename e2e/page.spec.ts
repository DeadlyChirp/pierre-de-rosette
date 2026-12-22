import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const load = (name: string) => JSON.parse(readFileSync(new URL(`../results/${name}.json`, import.meta.url), 'utf8'));
const { ranges } = load('campaign');
const opening = load('opening');
const recorded = ranges.find((r: { from: number }) => r.from === opening.range);
const digits = (text: string | null) => Number(text!.replace(/\D/g, ''));

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(String(error)));
});
test.afterEach(() => expect(errors).toEqual([]));

const state = (page: Page) => page.locator('.everyone');
async function payEveryone(page: Page) {
  await page.goto('/');
  await page.locator('#go').click();
  await expect(state(page)).toHaveAttribute('data-state', 'wrong');
}

test('the first screen is complete without a script', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('[data-cell="cobol-net"]')).toHaveText(/^1\s457,73$/);
  await expect(page.locator('[data-cell="ts-net"]')).toHaveText(/^1\s457,72$/);
  await expect(page.locator('#go')).toBeVisible();
  await context.close();
});

test('paying everyone gives the recorded number of wrong payslips, and the printed payslips are the computed ones', async ({ page }) => {
  await payEveryone(page);
  expect(digits(await page.locator('#count').textContent())).toBe(recorded.express);
  for (const [side, slip] of [['cobol', opening.cobol], ['ts', opening.express]] as const) {
    expect(digits(await page.locator(`[data-cell="${side}-net"]`).textContent())).toBe(slip.net);
    expect(digits(await page.locator(`[data-cell="${side}-complement"]`).textContent())).toBe(slip.complement);
  }
});

test('the button goes on to the careful rewrite, which still fails, then to the proved translation, which does not', async ({ page }) => {
  await payEveryone(page);
  await page.locator('#go').click();
  await expect(page.locator('#go')).toHaveText('Traduire avec preuve');
  expect(digits(await page.locator('#count').textContent())).toBe(recorded.soignee);
  await page.locator('#go').click();
  await expect(state(page)).toHaveAttribute('data-state', 'clean');
  await expect(page.locator('#count')).toHaveText('0');
  await expect(page.locator('[data-cell="ts-net"]')).not.toHaveClass(/off/);
  await page.locator('#go').click();
  await expect(page.locator('#pierre')).toBeInViewport();
});

test('a chosen rule stays readable under the pointer', async ({ page }) => {
  await page.goto('/');
  const rule = page.locator('#rules li').nth(3);
  await rule.locator('button').click();
  await rule.hover();
  const [paper, ink] = await rule.evaluate((li) => [getComputedStyle(li).backgroundColor, getComputedStyle(li.querySelector('button')!).color]);
  expect(paper).toBe('rgb(233, 239, 228)');
  expect(ink).not.toBe(paper);
});

test('arrow keys on the field show another salary', async ({ page }) => {
  await payEveryone(page);
  await page.locator('#field').focus();
  await page.keyboard.press('ArrowDown');
  expect(digits(await page.locator('[data-cell="cobol-brut"]').textContent())).toBe(opening.employee.base + 100);
});

test('a trap can be replayed and shows the smallest salary', async ({ page }) => {
  await page.goto('/');
  await page.locator('#traps button').first().click();
  await expect(page.locator('#verdict')).toHaveAttribute('data-kind', 'differs');
  await expect(page.locator('#verdict')).toContainText('0,13');
});

test('replaying a trap gives the number of tries written next to it, and the table stays in the margins', async ({ page }) => {
  await page.goto('/');
  const trap = page.locator('#traps li').nth(3);
  const written = digits((await trap.locator('.found').textContent())!.replace('e essai', ''));
  await trap.locator('button').click();
  const verdict = page.locator('#verdict');
  await expect(verdict).toHaveAttribute('data-kind', 'differs');
  expect(digits(await verdict.locator('.headline').textContent())).toBe(written);
  const [table, column] = [await verdict.locator('table').boundingBox(), await verdict.boundingBox()];
  expect(table!.width).toBeLessThanOrEqual(column!.width + 0.5);
});

test('the original translation has no disagreement', async ({ page }) => {
  await page.goto('/');
  await page.locator('#try').click();
  await expect(page.locator('#verdict')).toHaveAttribute('data-kind', 'equal');
});

test('an endless loop is stopped and the page still answers', async ({ page }) => {
  await page.goto('/');
  await page.locator('#code').fill('while (true) {}');
  await page.locator('#try').click();
  await expect(page.locator('#verdict')).toHaveAttribute('data-kind', 'code', { timeout: 15_000 });
  await page.locator('#reset').click();
  await expect(page.locator('#verdict')).toHaveAttribute('data-kind', 'idle');
});

test('code that throws is reported in the page', async ({ page }) => {
  await page.goto('/');
  await page.locator('#code').fill("return paieInconnue(ligne);");
  await page.locator('#try').click();
  await expect(page.locator('#verdict')).toContainText('paieInconnue');
});

test('the visitor code has no network', async ({ page }) => {
  await page.goto('/');
  await page.locator('#code').fill("throw new Error('fetch is ' + typeof fetch + ', socket is ' + typeof WebSocket);");
  await page.locator('#try').click();
  await expect(page.locator('#verdict')).toContainText('fetch is undefined, socket is undefined');
});

test('English works by link and by button, and nothing scrolls sideways', async ({ page }) => {
  await page.goto('/?lang=en');
  await expect(page.locator('h1')).toHaveText('One cent off. How many people are affected?');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('#lang').click();
  await expect(page.locator('h1')).toContainText('Un centime');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
});

test('the first screen never claims the program is old or paid real people', async ({ page }) => {
  for (const lang of ['fr', 'en']) {
    await page.goto(`/?lang=${lang}`);
    const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    expect(text).toMatch(lang === 'fr' ? /écrit(?:s)? comme en 1975/ : /written (?:as|for this project)/);
    expect(text).not.toMatch(/C'est lui qui a payé|paid the people|vrai programme|real COBOL/i);
  }
});

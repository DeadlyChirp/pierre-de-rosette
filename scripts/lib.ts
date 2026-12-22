import { readFile, writeFile } from 'node:fs/promises';
import { cobolRunner } from '../src/harness/runner.ts';
import { bodyOf } from '../src/harness/source.ts';

const root = new URL('../', import.meta.url);
export const read = async (path: string) => readFile(new URL(path, root));

export async function loadCobol() {
  return cobolRunner(await WebAssembly.compile(await read('web/public/paie.wasm')));
}
export const translationBody = async () => bodyOf(String(await read('src/translated/paie.ts')));

export async function save(name: string, script: string, data: object): Promise<void> {
  await writeFile(new URL(`results/${name}.json`, root), `${JSON.stringify({ script: `scripts/${script}`, ...data }, null, 2)}\n`);
  console.log(`results/${name}.json written`);
}

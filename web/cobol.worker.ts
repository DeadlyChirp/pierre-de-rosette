import { paieExpress } from '../src/naive/paie-express.ts';
import { paieSoignee } from '../src/naive/paie-soignee.ts';
import { grid } from '../src/harness/generate.ts';
import type { Employee, Payslip } from '../src/harness/record.ts';
import { cobolRunner, numberRunner, translated, type Runner } from '../src/harness/runner.ts';

export type Version = 'express' | 'soignee' | 'traduction';
export type Request =
  | { id: number; kind: 'cobol'; employees: Employee[] }
  | { id: number; kind: 'field'; version: Version; from: number };
export type Reply =
  | { kind: 'loading'; loaded: number }
  | { kind: 'ready' }
  | { kind: 'unavailable'; reason: string }
  | { kind: 'slips'; id: number; slips: Payslip[] }
  | { kind: 'part'; id: number; at: number; cobol: Payslip[]; other: Payslip[]; done: boolean; ms: number }
  | { kind: 'failed'; id: number; reason: string };

const STEP = 500;
const versions: Record<Version, Runner> = { express: numberRunner(paieExpress), soignee: numberRunner(paieSoignee), traduction: translated };
const post = (reply: Reply) => self.postMessage(reply);

async function load(): Promise<Runner> {
  const response = await fetch('/paie.wasm');
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  for (const reader = response.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    post({ kind: 'loading', loaded });
  }
  return cobolRunner(await WebAssembly.compile(await new Blob(chunks).arrayBuffer()));
}

const cobol = load();
cobol.then(
  () => post({ kind: 'ready' }),
  (error: unknown) => post({ kind: 'unavailable', reason: String(error) }),
);

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const reference = await cobol;
    if (data.kind === 'cobol') {
      post({ kind: 'slips', id: data.id, slips: await reference(data.employees) });
      return;
    }
    const employees = grid(data.from);
    let ms = 0;
    for (let at = 0; at < employees.length; at += STEP) {
      const part = employees.slice(at, at + STEP);
      const started = performance.now();
      const [mine, other] = [await reference(part), await versions[data.version](part)];
      ms += performance.now() - started;
      post({ kind: 'part', id: data.id, at, cobol: mine, other, done: at + STEP >= employees.length, ms });
    }
  } catch (error) {
    post({ kind: 'failed', id: data.id, reason: String(error) });
  }
};

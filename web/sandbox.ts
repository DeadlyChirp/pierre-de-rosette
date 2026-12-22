import type { Employee, Payslip } from '../src/harness/record.ts';
import type { Runner } from '../src/harness/runner.ts';
import libraryUrl from './sandbox-lib.ts?worker&url';
import type { SandboxReply } from './sandbox-lib.ts';

/** Loading waits for the network; an answer only waits for the visitor's code. */
const LOADING_LIMIT = 15_000;
const TIME_LIMIT = 4_000;

export class CodeError extends Error {
  readonly reason: 'syntax' | 'runtime' | 'timeout';
  readonly employee: Employee | undefined;
  constructor(reason: CodeError['reason'], message: string, employee?: Employee) {
    super(message);
    this.reason = reason;
    this.employee = employee;
  }
}

/**
 * The visitor's code runs in its own worker, built from a blob. It has no access to the page, the
 * content policy leaves it no outside network, and it is killed when it does not answer in time.
 */
export function sandbox(body: string): { run: Runner; close: () => void } {
  const library = new URL(libraryUrl, location.href).href;
  // The visitor's first line is line 1 of the function: the loader stays on the line above.
  const source = `import ${JSON.stringify(library)}; globalThis.paie = function paie(ligne) {\n${body}\n};\npostMessage({ ready: true });`;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const worker = new Worker(url, { type: 'module' });

  const answer = (limit: number) =>
    new Promise<SandboxReply>((resolve, reject) => {
      const timer = setTimeout(() => {
        worker.terminate();
        reject(new CodeError('timeout', String(limit / 1000)));
      }, limit);
      worker.onmessage = ({ data }: MessageEvent<SandboxReply>) => {
        clearTimeout(timer);
        resolve(data);
      };
      worker.onerror = (event) => {
        clearTimeout(timer);
        event.preventDefault();
        reject(new CodeError('syntax', event.lineno > 1 ? `${event.message} (${event.lineno - 1})` : event.message || 'SyntaxError'));
      };
    });
  const ready = answer(LOADING_LIMIT);
  ready.catch(() => {});

  const run: Runner = async (employees): Promise<Payslip[]> => {
    await ready;
    const reply = answer(TIME_LIMIT);
    worker.postMessage(employees);
    const data = await reply;
    if ('error' in data) throw new CodeError('runtime', data.error, data.employee);
    if (!('slips' in data)) throw new CodeError('runtime', 'unexpected answer');
    return data.slips;
  };
  return {
    run,
    close() {
      worker.terminate();
      URL.revokeObjectURL(url);
    },
  };
}

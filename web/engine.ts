import type { Runner } from '../src/harness/runner.ts';
import type { Payslip } from '../src/harness/record.ts';
import type { Reply, Request, Version } from './cobol.worker.ts';

export type Part = Extract<Reply, { kind: 'part' }>;
type Status = Extract<Reply, { kind: 'loading' | 'ready' | 'unavailable' }>;

let worker: Worker | undefined;
let nextId = 1;
const waiting = new Map<number, (reply: Reply) => void>();
let tellStatus: (status: Status) => void = () => {};

/** Starts the worker that holds the COBOL module. Called once the first screen is painted. */
export function startEngine(onStatus: (status: Status) => void): void {
  tellStatus = onStatus;
  engine();
}

function engine(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./cobol.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    if ('id' in data) waiting.get(data.id)?.(data);
    else tellStatus(data);
  };
  worker.onerror = (event) => tellStatus({ kind: 'unavailable', reason: event.message });
  return worker;
}

type Ask = Request extends infer R ? (R extends Request ? Omit<R, 'id'> : never) : never;
function ask(request: Ask, onReply: (reply: Reply) => boolean): Promise<void> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    waiting.set(id, (reply) => {
      const failed = reply.kind === 'failed';
      if (!failed && !onReply(reply)) return;
      waiting.delete(id);
      if (failed) reject(new Error(reply.reason));
      else resolve();
    });
    engine().postMessage({ ...request, id });
  });
}

/** COBOL as a runner for the harness: employees in, payslips out. */
export const cobol: Runner = async (employees) => {
  let slips: Payslip[] = [];
  await ask({ kind: 'cobol', employees }, (reply) => {
    if (reply.kind === 'slips') slips = reply.slips;
    return true;
  });
  return slips;
};

/** Runs COBOL and one TypeScript version on the ten thousand salaries, part by part. */
export function payEveryone(version: Version, from: number, onPart: (part: Part) => void): Promise<void> {
  return ask({ kind: 'field', version, from }, (reply) => {
    if (reply.kind !== 'part') return false;
    onPart(reply);
    return reply.done;
  });
}

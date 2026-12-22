/**
 * Runs inside the sandboxed worker, next to the visitor's code: gives it the decimal tools, takes
 * the network away, and answers with payslips.
 */
import * as decimal from '../src/decimal/decimal.ts';
import { encode, fromDecimals, type Employee, type Payslip } from '../src/harness/record.ts';
import type { PayslipDecimals } from '../src/translated/paie.ts';

export type SandboxReply = { ready: true } | { slips: Payslip[] } | { error: string; employee?: Employee };

const scope = globalThis as unknown as Record<string, unknown>;
for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'Worker', 'BroadcastChannel']) {
  Object.defineProperty(scope, name, { value: undefined, configurable: false, writable: false });
}
Object.assign(scope, decimal);

const post = (reply: SandboxReply) => self.postMessage(reply);
self.onmessage = ({ data }: MessageEvent<Employee[]>) => {
  const program = scope.paie as (line: string) => PayslipDecimals;
  const slips: Payslip[] = [];
  for (const employee of data) {
    try {
      slips.push(fromDecimals(program(encode(employee))));
    } catch (error) {
      post({ error: error instanceof Error ? error.message : String(error), employee });
      return;
    }
  }
  post({ slips });
};

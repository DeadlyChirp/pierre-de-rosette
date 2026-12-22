/**
 * The smallest WASI host that can run a batch COBOL program: standard input, standard output,
 * standard error and exit. No file system, no network, no clock other than a fixed one.
 */
const OK = 0;
const EBADF = 8;
const EINVAL = 28;
const ENOENT = 44;
const ENOSYS = 52;
const ESPIPE = 70;
const CHARACTER_DEVICE = 2;

class Exit extends Error {
  readonly code: number;
  constructor(code: number) {
    super(`exit ${code}`);
    this.code = code;
  }
}

export interface WasiResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export async function runWasi(module: WebAssembly.Module, stdin: string): Promise<WasiResult> {
  const input = new TextEncoder().encode(stdin);
  const output: Record<number, Uint8Array[]> = { 1: [], 2: [] };
  let cursor = 0;
  let memory!: WebAssembly.Memory;
  const view = () => new DataView(memory.buffer);
  const vectors = (at: number, count: number) =>
    Array.from({ length: count }, (_, i) => {
      const v = view();
      return new Uint8Array(memory.buffer, v.getUint32(at + i * 8, true), v.getUint32(at + i * 8 + 4, true));
    });

  const known: Record<string, (...args: number[]) => number> = {
    fd_read(fd, iovs, count, out) {
      if (fd !== 0) return EBADF;
      let total = 0;
      for (const target of vectors(iovs!, count!)) {
        const chunk = input.subarray(cursor, cursor + target.length);
        target.set(chunk);
        cursor += chunk.length;
        total += chunk.length;
      }
      view().setUint32(out!, total, true);
      return OK;
    },
    fd_write(fd, iovs, count, out) {
      const sink = output[fd!];
      if (!sink) return EBADF;
      let total = 0;
      for (const source of vectors(iovs!, count!)) {
        sink.push(source.slice());
        total += source.length;
      }
      view().setUint32(out!, total, true);
      return OK;
    },
    fd_fdstat_get(fd, out) {
      if (fd! > 2) return EBADF;
      new Uint8Array(memory.buffer, out, 24).fill(0);
      view().setUint8(out!, CHARACTER_DEVICE);
      view().setBigUint64(out! + 8, 0xffffffffffffffffn, true);
      return OK;
    },
    fd_filestat_get(fd, out) {
      if (fd! > 2) return EBADF;
      new Uint8Array(memory.buffer, out, 64).fill(0);
      view().setUint8(out! + 16, CHARACTER_DEVICE);
      return OK;
    },
    fd_seek: () => ESPIPE,
    fd_close: () => OK,
    fd_fdstat_set_flags: () => OK,
    fd_prestat_get: () => EBADF,
    fd_prestat_dir_name: () => EINVAL,
    environ_sizes_get: empty,
    environ_get: () => OK,
    args_sizes_get(count, size) {
      view().setUint32(count!, 1, true);
      view().setUint32(size!, 5, true);
      return OK;
    },
    args_get(argv, buffer) {
      new Uint8Array(memory.buffer, buffer, 5).set(new TextEncoder().encode('PAIE\0'));
      view().setUint32(argv!, buffer!, true);
      return OK;
    },
    clock_res_get: (_id, out) => (view().setBigUint64(out!, 1_000_000n, true), OK),
    path_open: () => ENOENT,
    path_filestat_get: () => ENOENT,
  };
  function empty(count?: number, size?: number): number {
    view().setUint32(count!, 0, true);
    view().setUint32(size!, 0, true);
    return OK;
  }

  const wasi: Record<string, unknown> = {
    ...known,
    clock_time_get: (_id: number, _precision: bigint, out: number) => (view().setBigUint64(out, 0n, true), OK),
    proc_exit: (code: number) => {
      throw new Exit(code);
    },
  };
  const imports: WebAssembly.ModuleImports = {};
  for (const { module: from, name } of WebAssembly.Module.imports(module)) {
    if (from !== 'wasi_snapshot_preview1') throw new Error(`unexpected import ${from}.${name}`);
    imports[name] = (wasi[name] ?? (() => ENOSYS)) as WebAssembly.ImportValue;
  }

  const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: imports });
  memory = instance.exports.memory as WebAssembly.Memory;
  let exitCode = 0;
  try {
    (instance.exports._start as () => void)();
  } catch (error) {
    if (!(error instanceof Exit)) throw error;
    exitCode = error.code;
  }
  return { stdout: decode(output[1]!), stderr: decode(output[2]!), exitCode };
}

function decode(chunks: Uint8Array[]): string {
  const decoder = new TextDecoder();
  return chunks.map((chunk) => decoder.decode(chunk, { stream: true })).join('');
}

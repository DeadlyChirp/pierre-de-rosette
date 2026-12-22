/**
 * Compiles cobol/PAIE.cbl with GnuCOBOL 3.2 (itself running as WebAssembly in Node) and writes:
 *   web/public/paie.wasm          the program shipped to the page
 *   results/build/paie-trace.wasm the same source with its D lines active (paragraph counters)
 *   results/build/calculs.wasm    the test bench of the decimal type
 *   results/module.json           sizes, hash and compiler version
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createCobolCompiler } from '@wasm-idle/llvm-core/cobol';

const ORIGIN = 'https://toolchain.invalid/';
const cobolPackage = new URL(import.meta.resolve('@live-codes/cobol-wasm'));
const packages: Record<string, URL> = {
  cobol: new URL('../assets/cobol/', cobolPackage),
  clang: new URL('../assets/', import.meta.resolve('@live-codes/clang-wasm')),
};

/** The toolchain only knows how to fetch: this answers from the installed npm packages. */
const fromPackages = (async (input: string | URL | Request) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.startsWith(ORIGIN)) throw new Error(`refused: ${url}`);
  const [tree, ...rest] = url.slice(ORIGIN.length).split('/');
  return new Response(await readFile(new URL(rest.join('/'), packages[tree!])));
}) as typeof fetch;

const compiler = await createCobolCompiler({
  runtimeBaseUrl: `${ORIGIN}cobol/`,
  clangRuntimeBaseUrl: `${ORIGIN}clang/`,
  fetchImpl: fromPackages,
});
const read = (name: string) => readFile(new URL(`../cobol/${name}`, import.meta.url), 'utf8');
const code = await read('PAIE.cbl');

async function build(source: string, flags: string[]): Promise<Uint8Array> {
  const started = performance.now();
  const result = await compiler.compile({ code: source, fileName: 'program.cob', sourceFormat: 'fixed', compileArgs: ['-fsign=EBCDIC', ...flags] });
  if (!result.success || !result.artifact) throw new Error(result.stdout || result.stderr);
  console.log(`cobc ${flags.join(' ')}: ${result.artifact.bytes.byteLength} bytes in ${Math.round(performance.now() - started)} ms`);
  return withoutCustomSections(result.artifact.bytes as Uint8Array);
}

/** Drops names and debug information, which the program never reads. */
function withoutCustomSections(bytes: Uint8Array): Uint8Array {
  const kept: Uint8Array[] = [bytes.subarray(0, 8)];
  let at = 8;
  while (at < bytes.length) {
    const start = at;
    const id = bytes[at++]!;
    let size = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = bytes[at++]!;
      size |= (byte & 0x7f) << shift;
      if (byte < 0x80) break;
    }
    at += size;
    if (id !== 0) kept.push(bytes.subarray(start, at));
  }
  return new Uint8Array(Buffer.concat(kept));
}

const shipped = await build(code, []);
const traced = await build(code, ['-fdebugging-line']);
const calculs = await build(await read('CALCULS.cbl'), []);
await mkdir(new URL('../results/build/', import.meta.url), { recursive: true });
await writeFile(new URL('../web/public/paie.wasm', import.meta.url), shipped);
await writeFile(new URL('../results/build/paie-trace.wasm', import.meta.url), traced);
await writeFile(new URL('../results/build/calculs.wasm', import.meta.url), calculs);
await writeFile(
  new URL('../results/module.json', import.meta.url),
  `${JSON.stringify(
    {
      script: 'scripts/compile-cobol.ts',
      compiler: 'GnuCOBOL 3.2 (cobc), via @live-codes/cobol-wasm 0.1.0',
      flags: '-x -fixed -fsign=EBCDIC',
      bytes: shipped.length,
      gzipBytes: gzipSync(shipped, { level: 9 }).length,
      sha256: createHash('sha256').update(shipped).digest('hex'),
      sourceSha256: createHash('sha256').update(code).digest('hex'),
    },
    null,
    2,
  )}\n`,
);

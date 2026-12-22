# Data and third-party parts

## Data
No outside data. Employees are generated (`src/harness/generate.ts`); rates, ceiling, brackets and deductions are invented for this project and are not the French payroll rules.

## What is inside `web/public/paie.wasm`
| Part | Licence | Source |
|---|---|---|
| `cobol/PAIE.cbl`, translated to C by `cobc` | MIT (this project) | this repository |
| libcob, run-time library of GnuCOBOL 3.2 | LGPL-3.0-or-later | https://sourceforge.net/projects/gnucobol/files/gnucobol/3.2/ |
| GMP 6.3.0 | LGPL-3.0-or-later, or GPL-2.0-or-later | https://gmplib.org/ |
| wasi-libc | MIT, Apache-2.0 WITH LLVM-exception | https://github.com/WebAssembly/wasi-libc |
| compiler-rt builtins | Apache-2.0 WITH LLVM-exception | https://github.com/llvm/llvm-project |

These libraries come prebuilt in the npm package `@live-codes/cobol-wasm` 0.1.0 (MIT for its code, GPL and LGPL for the GnuCOBOL files). Their build recipe and patches: https://github.com/seo-rii/wasm-llvm , folder `producer/cobol-browser`.

The LGPL lets anyone replace libcob or GMP in the program: `pnpm install && pnpm cobol` relinks it from the sources of this repository and the package above.

`results/build/*.wasm` have the same contents and licences.

## Used to build, not shipped
The GnuCOBOL compiler `cobc` (GPL-3.0-or-later) and clang/lld (Apache-2.0 WITH LLVM-exception). A compiler's licence does not cover the programs it compiles.

## Fonts
Hepta Slab, Zilla Slab and Courier Prime, SIL Open Font License 1.1, latin subsets from the `@fontsource` packages, in `web/fonts/`.

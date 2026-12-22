# Pierre de Rosette: move a COBOL program to TypeScript and check that nothing changed

This file describes what was built. The research behind it is in `RESEARCH.md`.

## Claim
Rewriting legacy code is easy; showing that the new program pays the same salary to the last cent is the work. The page runs the original COBOL (real GnuCOBOL 3.2, compiled to WebAssembly) and its TypeScript versions side by side on thousands of generated inputs, finds every difference, shrinks it to the smallest example and says which COBOL rule was missed.

Skills shown: legacy modernisation, differential testing, mutation testing, TypeScript, WebAssembly.

Honest position: AWS Transform, IBM watsonx Code Assistant for Z and published papers already pair translation with test-based checking. This is a small open version that runs in a browser tab.

## Enabling fact (checked first)
`@live-codes/cobol-wasm` 0.1.0 compiles COBOL to a WASI module in Node, through `@wasm-idle/llvm-core`, whose compile step returns the bytes of the module. `scripts/compile-cobol.ts` calls that step directly, drops the debug sections and writes `web/public/paie.wasm`: 393 kB, 149 kB compressed. The module then runs alone with the small WASI host of `src/wasi/run.ts` (stdin, stdout, stderr, exit), in Node and in the page, ten thousand records in one run. The build is reproducible byte for byte.

## First screen
Two payslips side by side, same employee: COBOL on the left, its modern rewrite on the right, one cent apart, the wrong cents circled in red pencil. Title: « Un centime d'écart. Combien de salariés sont touchés ? ». One button: « Payer tout le monde ». Ten thousand squares, one per salary, fill in as both programs run; the wrong ones are red and draw regular stripes, because the part that is cut comes back at a regular step. Then « Réécrire avec soin »: every rule is respected and 879 payslips are still wrong. Then « Traduire avec preuve »: the field goes quiet, 0. Any square can be chosen (touch, mouse, arrow keys) and its two payslips are shown.

The two payslips are written into the HTML at build time from `results/opening.json`; a browser test checks that the module computes the same ones. The COBOL module loads after the first screen, with its size shown.

Then: the stone (each rule in COBOL, French, TypeScript), six traps with their smallest failing input, an editor to break the translation, and what "prove" means here.

## Decisions taken while building
- **One program, not three.** `INTERET` and `RELEVE` were cut to do `PAIE` properly. Consequence: no `REDEFINES`, no dates. The overpunched sign moved into the input of `PAIE`.
- **The payroll shape was fixed before the first comparison and not changed after it.** It has several steps that a payroll would really have: a four-decimal hourly rate, a ceiling with two rates, a base cut before a rounded contribution, a whole-euro quotient, two tax brackets.
- **The rewrites were written once, before the first comparison, and not touched.** The quick one rounds every amount to the cent. The careful one respects every COBOL rule but uses JavaScript numbers. No planted bug.
- **The salary range of the page was chosen after seeing results.** 1,800.00 to 1,899.99 was picked because the careful rewrite also fails there (879); on some other ranges it fails 1 to 3 times. The quick rewrite fails about 5,200 times on every range tried. The page says so for the careful rewrite and the README gives all ten ranges.
- **The employee of the first screen** is the first one from 1,850.00 upward that differs by one cent for the most frequent reason (`scripts/campaign.ts`).
- **COBOL is right by contract**: it is what was paid. The page says it, and shows an overflow that is probably an original bug and that the translation keeps.
- **Three equivalent mutants are kept in the list** and reported as survivors, because a mutation score of 100% obtained by removing them would say less.
- **Edited code** runs in a worker made from a blob: no network (content policy, and the functions are removed), four seconds to answer, then it is stopped. The policy allows `'wasm-unsafe-eval'` and `worker-src blob:`, nothing else.

## Architecture
- `cobol/PAIE.cbl` (fixed columns, COMP-3, paragraphs, `D` lines for tracing), `cobol/CALCULS.cbl` (test bench of the decimal type).
- `src/decimal/`, `src/translated/`, `src/naive/`, `src/wasi/`, `src/harness/` (records, generators, runners, comparison, search, shrinking, mutants).
- `scripts/`: `compile-cobol.ts`, `campaign.ts`, `mutate.ts`, `report.ts` (writes the numbers of the README).
- `web/`: one worker for COBOL and the recorded versions, one disposable worker for the visitor's code.

## Visual direction
The page is one sheet of 1970s listing paper: tractor holes on both edges, pale green bars three lines high, ink black. The stone section is dark basalt with a broken edge, and the chosen rule is a strip of paper laid on it. One signal colour, red, only for a wrong cent. Headings in Hepta Slab: French printers call slab faces "égyptiennes", which suits the stone. Old payslip lines and code in Courier Prime. No card grid, no terminal look.

## Tests
Decimal type against GnuCOBOL on 5,000 random pairs; translation against COBOL on every boundary and 5,000 random employees; shrinker on planted faults; one test per mutant; every COMPUTE and DIVIDE of the program must appear on the stone; the JavaScript facts quoted on the page are tested; browser tests at 375 and 1280 under the production content policy.

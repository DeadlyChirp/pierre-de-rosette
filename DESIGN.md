# Pierre de Rosette: move a COBOL program to TypeScript and prove nothing changed

## Claim it proves
Rewriting legacy code is easy; proving that the new program pays the same salary to the last cent is the work. This project runs the original COBOL (real GnuCOBOL 3.2, compiled to WebAssembly) and its TypeScript translation side by side on thousands of generated inputs, finds every difference, shrinks it to the smallest example and says which COBOL rule was missed.

Skills shown: legacy modernisation, differential and property-based testing, TypeScript, WebAssembly.

Honest position: AWS Transform, IBM watsonx Code Assistant for Z and published papers already pair translation with test-based checking (RESEARCH.md). This is a small open version that a reader can run in a browser tab.

## Enabling fact
`@live-codes/cobol-wasm` 0.1.0 (MIT, GnuCOBOL binaries GPL-3.0-or-later) compiles COBOL to a WASI module in Node with real GnuCOBOL 3.2. We compile our programs once at build time and ship only the resulting module to the page, so the visitor runs the real COBOL program locally. Keep the licence notices and link to the GnuCOBOL source.

## The 10-second reveal
Two payslips side by side, same employee, same month. Left: computed by a COBOL program of the 1970s style. Right: by a clean modern rewrite, the kind anyone (or any assistant) would write in five minutes. Net pay: 2 143,07 € and 2 143,08 €. One sentence: « Un centime d'écart. Combien d'employés sont touchés ? » One button: « Payer tout le monde ». Ten thousand dots, one per salary, fill in as both programs really run in the browser; the wrong ones light up and draw a visible regular pattern, because rounding errors are not random. Counter: n wrong out of 10,000, in x ms. Then « Traduire avec preuve »: the proved translation runs on the same salaries and the field goes quiet: 0 differences. The surprise that is true: the obvious rewrite is wrong for thousands of people, and the COBOL was right by contract.

Then:
1. **La pierre**: three columns like the stone (COBOL, the rule in plain French, TypeScript). Touch a line in one, its counterparts light up.
2. **Les pièges**: the semantic traps (truncation without ROUNDED, order of intermediate rounding, field overflow, fixed-width MOVE, signs, REDEFINES), each with the smallest failing input found by the harness, runnable.
3. **Cassez la preuve**: edit the TypeScript translation in the page; the harness reruns and shows the smallest counter-example, or none in n tries.
4. **Ce que "prouver" veut dire ici**: testing, not a formal proof; what the generators cover (boundaries of every field, branch coverage of the COBOL paragraphs, random), what they do not.

## Architecture
- `cobol/`: three programs written for this project (MIT): `PAIE` (payslip: gross, capped contributions, brackets, rounding), `INTERET` (daily interest with COMP-3 and leap years), `RELEVE` (fixed-width record parsing with REDEFINES, overpunched signs). Parameters are fictional, not real French payroll rates, and the page says so.
- `src/decimal/`: a small exact decimal type on BigInt with COBOL semantics: PIC scale, truncate or round half away from zero, SIZE ERROR.
- `src/translated/`: the proved translations; `src/naive/`: the obvious rewrites, written fairly (no planted bug beyond normal use of `number` and `toFixed`).
- `src/harness/`: input generators derived from the PIC clauses (boundaries, neighbours, random), runner for the WASI module (batch through stdin, one record per line), comparator, shrinker, report. `src/trace/`: paragraph coverage of the COBOL by an instrumented build.
- `web/`, `scripts/` (compile COBOL, run campaigns, write `results/*.json`), CI (compile, campaigns with a fixed seed, tests).

## Visual direction
Listing paper (pale green bars, sprocket holes) against carved dark basalt for the stone section; ink black; one signal colour for a wrong cent. Must not look like the other projects.

## Tests
Decimal type against GnuCOBOL itself on generated operations; every trap has a failing naive case and a passing translation; shrinker returns a minimal case on planted faults; the harness detects each of ten hand-made mutations of the translation (mutation score reported); campaigns reproducible by seed; Playwright smoke at 375 and 1280.

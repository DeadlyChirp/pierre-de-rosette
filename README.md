# Pierre de Rosette

Runs an old-style COBOL payroll program and its TypeScript rewrite side by side on the same employees, finds every payslip that differs, shrinks it to the smallest example, and shows which COBOL rule was missed.

The COBOL is real: `cobol/PAIE.cbl` is compiled by GnuCOBOL 3.2 to a WebAssembly module, and that module runs in the page. The visitor presses one button and watches both programs pay ten thousand people. The obvious rewrite gets about half of them wrong by a cent, in a regular pattern. The translation checked against the original gets none wrong.

The payroll is fictional: rates, ceiling, brackets and employees are invented, and the program was written for this project in the style of the 1970s.

## Why

Rewriting legacy code is the easy half. Knowing that the new program pays the same salary to the last cent is the other half. This repository is a small, complete example of that second half: differential testing with the original program as the oracle, generated inputs, shrinking, and mutation testing of the test bench itself.

The idea is not new. AWS Transform and IBM watsonx Code Assistant for Z pair translation with equivalence checks, and IBM has published papers on it (links in `RESEARCH.md`). This is a small open version that a reader can run in a browser tab.

## Results

<!-- numbers -->
**Ten thousand consecutive salaries, one per cent** (`results/campaign.json`). Payslips whose net pay differs from COBOL:

| Salaries | Quick rewrite | Careful rewrite | Proved translation |
|---|---:|---:|---:|
| 1,500.00 to 1,599.99 | 5,241 | 3 | 0 |
| 1,800.00 to 1,899.99 | 5,225 | 879 | 0 |
| 2,100.00 to 2,199.99 | 5,247 | 3 | 0 |
| 2,400.00 to 2,499.99 | 5,220 | 1,505 | 0 |
| 2,700.00 to 2,799.99 | 5,236 | 2 | 0 |
| 3,000.00 to 3,099.99 | 5,219 | 504 | 0 |
| 3,300.00 to 3,399.99 | 5,240 | 1,002 | 0 |
| 3,600.00 to 3,699.99 | 5,240 | 1 | 0 |
| 4,000.00 to 4,099.99 | 5,211 | 1,101 | 0 |
| 5,000.00 to 5,099.99 | 5,248 | 1,711 | 0 |

**The campaign**: 2,352 boundary employees and 200,000 random ones (seed 20261222), 11 computed fields compared. These inputs are extreme on purpose (salaries up to 99,999.99, negative adjustments), so the counts say how the versions behave at the edges, not how often a real payroll would be wrong.

| Version | Employees | At least one field differs | Net pay differs |
|---|---:|---:|---:|
| Quick rewrite | 202,352 | 144,601 | 138,462 |
| Careful rewrite, plain numbers | 202,352 | 34,872 | 34,862 |
| Proved translation | 202,352 | 0 | 0 |

Zero differences in 202,352 trials is evidence, not a proof: for the 200,000 random ones alone, the rule of three puts the 95% upper bound of the disagreement rate at 1.5e-5, for inputs drawn the same way.

**Mutation testing** (`results/mutations.json`): 15 mistakes planted in the proved translation, 12 found.

| Planted mistake | Found after (boundaries first) | Found after (random only) |
|---|---:|---:|
| complementary contribution rounded instead of cut | 26 | 1 |
| pension contribution cut instead of rounded | 16 | 2 |
| solidarity base kept exact instead of being cut to the cent first | 6 | 1 |
| hourly rate rounded instead of cut | 176 | 1 |
| overtime cut instead of rounded | 771 | 1 |
| tax rounded instead of cut | 557 | 4 |
| gross pay stored in a wider field, so nothing overflows | 1,356 | 12 |
| tax quotient keeps its sign | 31 | 5 |
| adjustment read as plain text, sign character ignored | 6 | 1 |
| pension contribution computed with JavaScript numbers | 1,960 | 8,502 |
| two digits swapped in the upper contribution rate | 26 | 1 |
| contribution on the part above the ceiling forgotten | 26 | 1 |
| >= instead of > at the ceiling (same result: the part above is zero) | survives | survives |
| >= instead of > at the first bracket (same result: the tax is zero) | survives | survives |
| >= instead of > at the second bracket (same result: both formulas give 143.00) | survives | survives |

The 3 survivors change no result, for the reason given in each line.

**The module**: GnuCOBOL 3.2 (cobc), via @live-codes/cobol-wasm 0.1.0, 393,328 bytes, 148,689 compressed.
<!-- /numbers -->

The page tries 1,000 plain salaries before the boundaries, because a plain salary makes a clearer example. The number of tries next to each trap follows that order (`foundOnPage` in the same file), so it is not the one in this table.

## The three versions

- `src/naive/paie-express.ts`, the quick rewrite: plain numbers, every amount rounded to the cent. Its main mistake is a rule nobody mentions: without the word `ROUNDED`, COBOL cuts after the cent.
- `src/naive/paie-soignee.ts`, the careful rewrite: respects every cut and every rounding, but still uses JavaScript numbers. `16.06 * 100` is `1605.9999999999998`, and cutting that loses a cent.
- `src/translated/paie.ts`, the proved translation: paragraph by paragraph, exact decimals, and every stored value goes through the PICTURE of its COBOL field.

The first two were written in one go before the first comparison and not changed since. No mistake was planted in them.

## How it works

```
cobol/PAIE.cbl ── GnuCOBOL 3.2 + clang (WebAssembly, in Node) ──> web/public/paie.wasm
                                                                        │ src/wasi/run.ts: stdin, stdout, exit
employees ── src/harness/generate.ts ──> 25-character lines ────────────┤
                                       └─> src/translated/paie.ts ──────┴─> compare ─> shrink ─> smallest example
```

- `src/decimal/` is a 100-line exact decimal type on BigInt with COBOL storage rules: cut or round half away from zero, lose leading digits on overflow, lose the sign in unsigned fields, read overpunched signs. It is tested against GnuCOBOL itself through a second program, `cobol/CALCULS.cbl`.
- `src/harness/generate.ts` builds the inputs: both ends of every field, both sides of the ceiling and of the brackets, then seeded random employees that favour small amounts.
- `src/harness/shrink.ts` empties and lowers each field for as long as the disagreement survives, so a counter-example ends up as "a salary of 0.13" and not as six arbitrary numbers.
- The `D` lines of the COBOL source (column 7, compiled only with `-fdebugging-line`) count how often each branch runs. Same source, two builds. The campaign fails if a branch is never reached.
- In "Cassez la preuve" the visitor edits the translation. The code runs in a worker built from a blob, without network, and is killed after four seconds without an answer.

## Run it

Node 24 and pnpm.

```
pnpm install --ignore-scripts
pnpm cobol          # compile the COBOL programs (a few seconds, no native compiler needed)
pnpm test           # unit tests, against the compiled COBOL
pnpm campaigns      # rerun every number of this page
pnpm dev            # http://localhost:8851
pnpm build && pnpm e2e
```

`results/build/` and `web/public/paie.wasm` are committed, so the page and the tests also work without compiling. The build is reproducible: CI compiles again and checks that the bytes are the same.

It deploys as static files (`wrangler.jsonc`, no server code). `web/public/_headers` holds the content policy; it is relaxed in two places, `'wasm-unsafe-eval'` for the COBOL module and `blob:` workers for the visitor's code.

## Decisions

| Decision | Gain | Cost |
|---|---|---|
| COBOL is the reference, even when it looks wrong | "Same" has one meaning and can be tested | Original bugs are kept; fixing them is a separate decision, made in the open |
| Compile once, ship only the compiled program | A 149 kB download; the toolchain is about 30 MB of files, uncompressed | The visitor cannot edit the COBOL |
| Exact decimals with the PICTURE written at each assignment | The translation can be read next to the original | Slower than plain numbers, and more verbose |
| Compare intermediate fields, not only the net pay | Finds mistakes that cancel out, and names the first field that differs | A harmless reordering counts as a difference |
| Boundaries and random draws together | Every end of every field and every branch is certain to be tried; the floating-point mistake shows up four times sooner | Most planted mistakes are found sooner by random draws alone (table above), and the boundaries are chosen by hand from the source |

## Limits

- Testing, not a formal proof.
- One program of about 150 lines. No dates, no indexed files, no `REDEFINES`, no job chains. An interest program and a record parser were planned and cut to keep one program done properly.
- Damaged input (letters where digits should be) and a tax share below 1.0 are outside the tested domain. With a share of zero, COBOL would keep the quotient of the previous employee.
- GnuCOBOL 3.2 with its default arithmetic. An IBM mainframe compiler can differ on intermediate precision.

Personal project by Thanh Long TANG, built with AI assistance in December 2026. Code under MIT; the compiled module contains LGPL libraries, see `DATA.md`.

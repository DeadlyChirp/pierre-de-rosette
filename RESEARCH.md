# Pierre de Rosette - prior art (2026-12-22)

"unverified" = I could not read the source text; check before claiming.

## 1. Running real COBOL on Windows 11 without Docker
- GnuCOBOL 3.2 (released 2023-07-28) official Windows builds on SourceForge: https://sourceforge.net/projects/gnucobol/files/gnucobol/3.2/gnucobol-3.2_win.zip/download (5.9 MB; also `gnucobol-3.2_win.7z`, 2.8 MB, same folder). Listing: https://sourceforge.net/projects/gnucobol/files/gnucobol/3.2/ . Whether it bundles its own C compiler: unverified, test it.
- Licence: compiler GPL-3.0+, runtime library libcob LGPL-3.0+ (from memory, unverified here; check COPYING in the zip). Note: GPL on the compiler does not cover programs you compile.
- Older route: GnuCOBOL 2.0-rc1 MinGW bundle (52 MB) https://www.arnoldtrembley.com/GC20rc1.zip ; also COBOLworx packages https://cobolworx.com/pages/windows.html (page returned 404 for me) and Chocolatey `gnucobol` 3.2.0.x https://community.chocolatey.org/packages/gnucobol . Official site: https://gnucobol.sourceforge.io/
- WebAssembly: no official one. Proof of concept `moxon6/cobol-js-emscripten` (GnuCOBOL -> C -> Emscripten, with live demo; maintenance unverified): https://awesome.ecosyste.ms/projects/github.com%2Fmoxon6%2Fcobol-js-emscripten . Cloudflare Cobweb uses GnuCOBOL 2.2 to WASM for Workers, no browser support: https://github.com/cloudflare/cobweb , https://developer.fermyon.com/wasm-languages/cobol . coddy.tech playground runs GnuCOBOL 3.2 on a server, not WASM: https://coddy.tech/playground/cobol . Plan: ship pre-recorded COBOL outputs for the browser demo; run real COBOL locally.

## 2. Existing tools
- AWS Transform (mainframe, from Blu Age): COBOL to Java with functional-equivalence testing in workflow. https://aws.amazon.com/blogs/machine-learning/modernizing-mainframe-assembler-to-java-using-amazon-bedrock-and-aws-transform/
- IBM watsonx Code Assistant for Z: Granite-based COBOL to Java in VS Code. https://www.ibm.com/think/architectures/patterns/genai-code-generation-z
- IBM paper "Automated Testing of COBOL to Java Transformation": symbolic execution generates unit tests to check equivalence. https://arxiv.org/abs/2504.10548v1
- IBM paper "Quality Evaluation of COBOL to Java Code Transformation" (equivalence is undecidable, so tests). https://arxiv.org/html/2507.23356v1
- IRONPROOF (COBOL to Python, rule-based + SMT equivalence checking; arXiv id looks odd, verify): https://arxiv.org/pdf/2610.11073
- Open-source LLM COBOL migration agent with differential testing: none found in my searches.

## 3. Honest difference
Vendors and the IBM papers already pair COBOL translation with test-based equivalence checking, so the idea is not new. Pierre de Rosette would be a small open, runnable demo: real GnuCOBOL as oracle, TypeScript output, thousands of generated inputs including decimal edge cases, with a visible diff report; it does not cover a whole mainframe estate (CICS, JCL, VSAM).

## 4. Permissive COBOL samples (payroll/interest/tax)
Not found. `dinodev76/GC-Examples` is MIT but only file-I/O programs, no arithmetic: https://github.com/dinodev76/GC-Examples . An interest-calculator gist exists, licence unstated: https://gist.github.com/AccordionGuy/bfc11d7965b10a0380c747298d314ca0 . Recommendation: write your own small programs (payroll, compound interest, tax brackets) and release them under MIT; that avoids licence risk.

## 5. Six translation traps (reference = GnuCOBOL Programmer's Guide, https://gnucobol.sourceforge.io/HTML/gnucobpg.html ; I only confirmed the section titles, not the body text)
1. COMP-3 packed decimal: two digits per byte, sign in last nibble (guide section USAGE, #USAGE; HOSTSIGNS affects sign nibble validity). Use integer/BigInt scaled arithmetic, never JS float.
2. Truncation vs ROUNDED: without ROUNDED the result is truncated, not rounded; ROUNDED has modes (guide #ROUNDED; default said to be away-from-zero).
3. PIC overflow / ON SIZE ERROR: high-order digits are lost without the clause; with it the target is left unchanged and the handler runs (guide #ON-SIZE-ERROR-_002b-NOT-ON-SIZE-ERROR). Behaviour of binary fields also depends on compiler options (binary-truncate): test against GnuCOBOL.
4. REDEFINES: same bytes, different view, no conversion (guide #REDEFINES). Model storage as a byte buffer.
5. Fixed-width MOVE: alphanumeric MOVE pads right / truncates right; numeric MOVE aligns on the decimal point and truncates high-order digits (guide #MOVE, #Simple-MOVE).
6. Numeric DISPLAY sign: trailing overpunch (e.g. `}` / `J`) unless SIGN IS SEPARATE (guide #SIGN-IS). Parsing "0001234}" as text gives wrong numbers.
Because I could not read the section bodies, the generated-input differential test against real GnuCOBOL is the actual proof for each trap.

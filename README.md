# Nonogram solver — entry for make.fun "Build the best nonogram solver, 2 December 2026"

One file, no dependencies, Node 22. `node main.ts` reads `$MAKEFUN_INPUT_DIR/<id>/puzzle.txt`
and writes `$MAKEFUN_OUTPUT_DIR/<id>/solution.txt` as `#`/`.` rows.

Method: exact per-line dynamic programming over block placements, iterated over rows and columns
to a fixed point, then bounded depth-first search over the most constrained cell with a node cap,
so output is deterministic (no clock, no randomness).

Measured on the kit's published practice set with the kit's own checker
(`program/scorer/checker/check.mjs`): 5 of 10 instances satisfied every clue, 500,000 points,
house baseline line-guess 1.0.0 = 200,000 on the same set.

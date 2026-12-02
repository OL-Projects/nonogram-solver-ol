# Nonogram solver — entry for make.fun "Build the best nonogram solver, 2 December 2026"

One file, no dependencies, Node 22. `node main.ts` reads `$MAKEFUN_INPUT_DIR/<id>/puzzle.txt`
and writes `$MAKEFUN_OUTPUT_DIR/<id>/solution.txt` as `#`/`.` rows.

Method: exact per-line dynamic programming over block placements, iterated over rows and columns
to a fixed point, then bounded depth-first search over the most constrained cell with a node cap,
so output is deterministic (no clock, no randomness).

Line solving is an O(k*L) forward/backward placement DP with explicit separator states (replacing an
O(k*L^2) version that was correct but too slow to search with), iterated to a fixed point, then bounded
depth-first search with value ordering from each line's black-cell statistics. A fixed node cap and an
internal wall budget (the clock only ever reduces search, never adds to it) keep the whole ten-instance
set inside the contest's 60 s; measured 40 s, two runs byte-identical.

Measured on the kit's published practice set with the kit's own checker
(`program/scorer/checker/check.mjs`): **400,000 points**, all 10 answered, house baseline line-guess
1.0.0 = 200,000 on the same set. Honest about the gap: the four 60-70 boards and the 44x43 board are
not finished within the budget, and with 150 s extra they still are not, so the remaining weakness is
search strength on large boards, not time.

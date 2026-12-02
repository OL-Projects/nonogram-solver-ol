// Nonogram solver: exact line DP + propagation + bounded DFS. Node 22, no dependencies.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const UNK = 0, BLK = 1, WHT = 2;
const MAXL = 96;
const F = new Uint8Array((MAXL + 1) * (MAXL + 1));
const Bk = new Uint8Array((MAXL + 1) * (MAXL + 1));
const wOk = new Uint8Array(MAXL);
const pw = new Int32Array(MAXL + 1);
const pb = new Int32Array(MAXL + 1);
const lineBuf = new Uint8Array(MAXL);
const canB = new Uint8Array(MAXL);
const canW = new Uint8Array(MAXL);

// For a line of L cells with these block lengths, which cells can be filled and which can be empty
// in some arrangement that agrees with the cells already known.
function lineSolve(known: Uint8Array, L: number, blocks: number[]): void {
  const k = blocks.length;
  canB.fill(0, 0, L);
  canW.fill(0, 0, L);
  for (let i = 0; i < L; i++) {
    const v = known[i];
    wOk[i] = v === BLK ? 0 : 1;
    pw[i + 1] = pw[i] + (wOk[i] ? 0 : 1);
    pb[i + 1] = pb[i] + (v === WHT ? 1 : 0);
  }
  const allW = (a: number, b: number) => a >= b || pw[b] - pw[a] === 0;
  const allB = (a: number, b: number) => a >= b || pb[b] - pb[a] === 0;
  if (k === 0) {
    const ok = allW(0, L) ? 1 : 0;
    for (let i = 0; i < L; i++) canW[i] = ok;
    return;
  }
  const W1 = L + 1;
  const need = (k + 1) * W1;
  F.fill(0, 0, need);
  Bk.fill(0, 0, need);
  F[0] = 1;
  for (let j = 0; j < k; j++) {
    const b = blocks[j];
    const gap = j > 0 ? 1 : 0;
    for (let i = 0; i <= L; i++) {
      if (!F[j * W1 + i]) continue;
      for (let s = i + gap; s + b <= L; s++) {
        if (!allW(i, s)) break;
        if (!allB(s, s + b)) continue;
        F[(j + 1) * W1 + s + b] = 1;
      }
    }
  }
  for (let j = 0; j <= k; j++) {
    const base = j * W1;
    for (let i = 0; i < L; i++) if (F[base + i] && wOk[i]) F[base + i + 1] = 1;
  }
  Bk[k * W1 + L] = 1;
  for (let j = k - 1; j >= 0; j--) {
    const b = blocks[j];
    const base = j * W1;
    for (let i = 0; i <= L; i++) {
      for (let s = i; s + b <= L; s++) {
        if (!allW(i, s)) break;
        if (!allB(s, s + b)) continue;
        const e = s + b;
        if (j === k - 1) { if (allW(e, L)) { Bk[base + i] = 1; break; } }
        else if (e + 1 <= L && wOk[e] && Bk[(j + 1) * W1 + e + 1]) { Bk[base + i] = 1; break; }
      }
    }
  }
  for (let j = k; j >= 0; j--) {
    const base = j * W1;
    for (let i = L; i >= 1; i--) if (Bk[base + i] && wOk[i - 1]) Bk[base + i - 1] = 1;
  }
  for (let i = 0; i < L; i++) {
    if (wOk[i]) {
      for (let j = 0; j <= k; j++) if (F[j * W1 + i] && Bk[j * W1 + i + 1]) { canW[i] = 1; break; }
    }
    for (let j = 0; j < k && !canB[i]; j++) {
      const b = blocks[j];
      const lo = i - b + 1 > 0 ? i - b + 1 : 0;
      for (let s = lo; s <= i && s + b <= L; s++) {
        if (!allB(s, s + b)) continue;
        if (j === 0 ? !allW(0, s) : !(s >= 1 && F[j * W1 + s - 1] && wOk[s - 1])) continue;
        const e = s + b;
        const after = j === k - 1 ? allW(e, L) : (e + 1 <= L && wOk[e] && Bk[(j + 1) * W1 + e + 1] === 1);
        if (after) { canB[i] = 1; break; }
      }
    }
  }
}

function propagate(g: Uint8Array, W: number, H: number, rows: number[][], cols: number[][]): boolean {
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < H; r++) {
      const off = r * W;
      for (let c = 0; c < W; c++) lineBuf[c] = g[off + c];
      lineSolve(lineBuf, W, rows[r]);
      for (let c = 0; c < W; c++) {
        const idx = off + c, cur = g[idx], b = canB[c], w = canW[c];
        if (cur === BLK ? !b : cur === WHT ? !w : !b && !w) return false;
        if (cur !== UNK) continue;
        if (!b) { g[idx] = WHT; changed = true; }
        else if (!w) { g[idx] = BLK; changed = true; }
      }
    }
    for (let c = 0; c < W; c++) {
      for (let r = 0; r < H; r++) lineBuf[r] = g[r * W + c];
      lineSolve(lineBuf, H, cols[c]);
      for (let r = 0; r < H; r++) {
        const idx = r * W + c, cur = g[idx], b = canB[r], w = canW[r];
        if (cur === BLK ? !b : cur === WHT ? !w : !b && !w) return false;
        if (cur !== UNK) continue;
        if (!b) { g[idx] = WHT; changed = true; }
        else if (!w) { g[idx] = BLK; changed = true; }
      }
    }
  }
  return true;
}

const rowUnk = new Int32Array(MAXL);
const colUnk = new Int32Array(MAXL);

function search(g: Uint8Array, W: number, H: number, rows: number[][], cols: number[][]): Uint8Array | null {
  if (++nodes > cap) return null;
  if (!propagate(g, W, H, rows, cols)) return null;
  rowUnk.fill(0, 0, H);
  colUnk.fill(0, 0, W);
  let unknown = 0;
  for (let r = 0; r < H; r++) {
    const off = r * W;
    for (let c = 0; c < W; c++) if (g[off + c] === UNK) { rowUnk[r]++; colUnk[c]++; unknown++; }
  }
  if (unknown === 0) return g;
  // the unknown cell in the most constrained row or column
  let cell = -1, best = -1;
  for (let r = 0; r < H; r++) {
    if (!rowUnk[r]) continue;
    const off = r * W, rs = 1 / rowUnk[r];
    for (let c = 0; c < W; c++) {
      if (g[off + c] !== UNK) continue;
      const sc = rs + 1 / colUnk[c];
      if (sc > best) { best = sc; cell = off + c; }
    }
    if (best > 1.9) break;
  }
  if (cell < 0) return g;
  for (const v of [BLK, WHT]) {
    const ng = g.slice();
    ng[cell] = v;
    const r = search(ng, W, H, rows, cols);
    if (r) return r;
  }
  return null;
}

let nodes = 0;
let cap = 200;

function main() {
  const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const ids = readdirSync(I).sort().filter((d) => {
    try { readFileSync(join(I, d, 'puzzle.txt')); return true; } catch { return false; }
  });
  for (const id of ids) {
    const lines = readFileSync(join(I, id, 'puzzle.txt'), 'utf8').split('\n');
    const [W, H] = lines[0].trim().split(/\s+/).map(Number);
    const clue = (s: string) => {
      const t = (s ?? '').trim();
      if (!t || t === '0') return [] as number[];
      return t.split(/\s+/).map(Number);
    };
    const rows: number[][] = [], cols: number[][] = [];
    for (let r = 0; r < H; r++) rows.push(clue(lines[1 + r]));
    for (let c = 0; c < W; c++) cols.push(clue(lines[1 + H + c]));
    nodes = 0;
    cap = Math.max(W, H) > 55 ? 30 : 200;
    let grid: Uint8Array | null = null;
    try { grid = search(new Uint8Array(W * H), W, H, rows, cols); } catch { grid = null; }

    const out: string[] = [];
    for (let r = 0; r < H; r++) {
      let s = '';
      for (let c = 0; c < W; c++) s += grid && grid[r * W + c] === BLK ? '#' : '.';
      out.push(s);
    }
    mkdirSync(join(O, id), { recursive: true });
    writeFileSync(join(O, id, 'solution.txt'), out.join('\n') + '\n');
  }
}

main();

export type ChessColor = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";
export type PromoPiece = "q" | "r" | "b" | "n";
export type CastleSide = "K" | "Q";
export type ChessDifficulty = 0 | 1 | 2 | 3;

export interface ChessMove {
  from: number;
  to: number;
  promo?: PromoPiece;
  dbl?: boolean;
  ep?: boolean;
  castle?: CastleSide;
}

export interface ChessState {
  b: string[];
  turn: ChessColor;
  castle: number;
  ep: number;
  half: number;
  full: number;
  cap: string;
}

export type ChessGameStatus =
  | { over: false }
  | { over: true; kind: "checkmate"; winner: ChessColor }
  | { over: true; kind: "stalemate" | "material" | "fifty" | "repetition" };

const FILES = "abcdefgh";
const KN: ReadonlyArray<readonly [number, number]> = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];
const KG: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];
const ORTH: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const DIAG: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const PROMOS: readonly PromoPiece[] = ["q", "r", "b", "n"];

export const VAL: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

export const isW = (p: string): boolean => p === p.toUpperCase();

export const colorOf = (p: string): ChessColor | "" =>
  p ? (isW(p) ? "w" : "b") : "";

export const sqName = (i: number): string => FILES[i & 7] + (8 - (i >> 3));

const pieceValue = (p: string): number => {
  const t = p.toLowerCase() as PieceType;
  return VAL[t] ?? 0;
};

// Castle rights bitmask: K=1 Q=2 k=4 q=8. Square 0 = a8, 63 = h1.
export function initial(): ChessState {
  const b: string[] = Array<string>(64).fill("");
  const back = "rnbqkbnr";
  for (let i = 0; i < 8; i++) {
    b[i] = back[i];
    b[8 + i] = "p";
    b[48 + i] = "P";
    b[56 + i] = back[i].toUpperCase();
  }
  return { b, turn: "w", castle: 15, ep: -1, half: 0, full: 1, cap: "" };
}

export function fromFEN(fen: string): ChessState {
  const [pos, tc, ca, epq] = fen.split(" ");
  const b: string[] = [];
  for (const ch of pos) {
    if (ch === "/") continue;
    if (ch >= "1" && ch <= "8") {
      for (let i = 0; i < Number(ch); i++) b.push("");
    } else {
      b.push(ch);
    }
  }
  let castle = 0;
  if (ca?.includes("K")) castle |= 1;
  if (ca?.includes("Q")) castle |= 2;
  if (ca?.includes("k")) castle |= 4;
  if (ca?.includes("q")) castle |= 8;
  const ep =
    epq && epq !== "-" ? (8 - Number(epq[1])) * 8 + FILES.indexOf(epq[0]) : -1;
  return {
    b,
    turn: tc === "b" ? "b" : "w",
    castle,
    ep,
    half: 0,
    full: 1,
    cap: "",
  };
}

function ray(
  b: string[],
  r: number,
  c: number,
  dirs: ReadonlyArray<readonly [number, number]>,
  a: string,
  q: string
): boolean {
  for (const [dr, dc] of dirs) {
    let rr = r + dr;
    let cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
      const p = b[rr * 8 + cc];
      if (p) {
        if (p === a || p === q) return true;
        break;
      }
      rr += dr;
      cc += dc;
    }
  }
  return false;
}

function attacked(b: string[], sq: number, by: ChessColor): boolean {
  const r = sq >> 3;
  const c = sq & 7;
  const w = by === "w";
  const pr = w ? r + 1 : r - 1;
  if (pr >= 0 && pr < 8) {
    const pw = w ? "P" : "p";
    if (c > 0 && b[pr * 8 + c - 1] === pw) return true;
    if (c < 7 && b[pr * 8 + c + 1] === pw) return true;
  }
  const n = w ? "N" : "n";
  const k = w ? "K" : "k";
  for (const [dr, dc] of KN) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === n) {
      return true;
    }
  }
  for (const [dr, dc] of KG) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === k) {
      return true;
    }
  }
  return (
    ray(b, r, c, ORTH, w ? "R" : "r", w ? "Q" : "q") ||
    ray(b, r, c, DIAG, w ? "B" : "b", w ? "Q" : "q")
  );
}

function pseudo(s: ChessState): ChessMove[] {
  const { b, turn, castle, ep } = s;
  const white = turn === "w";
  const enemy: ChessColor = white ? "b" : "w";
  const out: ChessMove[] = [];

  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p || isW(p) !== white) continue;
    const t = p.toLowerCase();
    const r = sq >> 3;
    const c = sq & 7;

    if (t === "p") {
      const dir = white ? -1 : 1;
      const start = white ? 6 : 1;
      const last = white ? 0 : 7;
      const r1 = r + dir;
      if (r1 < 0 || r1 > 7) continue;

      if (!b[r1 * 8 + c]) {
        if (r1 === last) {
          for (const pr of PROMOS) {
            out.push({ from: sq, to: r1 * 8 + c, promo: pr });
          }
        } else {
          out.push({ from: sq, to: r1 * 8 + c });
          if (r === start && !b[(r + 2 * dir) * 8 + c]) {
            out.push({ from: sq, to: (r + 2 * dir) * 8 + c, dbl: true });
          }
        }
      }

      for (const dc of [-1, 1]) {
        const cc = c + dc;
        if (cc < 0 || cc > 7) continue;
        const to = r1 * 8 + cc;
        const tp = b[to];
        if (tp && isW(tp) !== white) {
          if (r1 === last) {
            for (const pr of PROMOS) out.push({ from: sq, to, promo: pr });
          } else {
            out.push({ from: sq, to });
          }
        } else if (!tp && to === ep) {
          out.push({ from: sq, to, ep: true });
        }
      }
    } else if (t === "n" || t === "k") {
      for (const [dr, dc] of t === "n" ? KN : KG) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
        const to = rr * 8 + cc;
        const tp = b[to];
        if (!tp || isW(tp) !== white) out.push({ from: sq, to });
      }
      if (t === "k") {
        if (white && sq === 60) {
          if (
            castle & 1 &&
            b[63] === "R" &&
            !b[61] &&
            !b[62] &&
            !attacked(b, 60, enemy) &&
            !attacked(b, 61, enemy) &&
            !attacked(b, 62, enemy)
          ) {
            out.push({ from: 60, to: 62, castle: "K" });
          }
          if (
            castle & 2 &&
            b[56] === "R" &&
            !b[57] &&
            !b[58] &&
            !b[59] &&
            !attacked(b, 60, enemy) &&
            !attacked(b, 59, enemy) &&
            !attacked(b, 58, enemy)
          ) {
            out.push({ from: 60, to: 58, castle: "Q" });
          }
        } else if (!white && sq === 4) {
          if (
            castle & 4 &&
            b[7] === "r" &&
            !b[5] &&
            !b[6] &&
            !attacked(b, 4, enemy) &&
            !attacked(b, 5, enemy) &&
            !attacked(b, 6, enemy)
          ) {
            out.push({ from: 4, to: 6, castle: "K" });
          }
          if (
            castle & 8 &&
            b[0] === "r" &&
            !b[1] &&
            !b[2] &&
            !b[3] &&
            !attacked(b, 4, enemy) &&
            !attacked(b, 3, enemy) &&
            !attacked(b, 2, enemy)
          ) {
            out.push({ from: 4, to: 2, castle: "Q" });
          }
        }
      }
    } else {
      const dirs = t === "b" ? DIAG : t === "r" ? ORTH : KG;
      for (const [dr, dc] of dirs) {
        let rr = r + dr;
        let cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const to = rr * 8 + cc;
          const tp = b[to];
          if (!tp) {
            out.push({ from: sq, to });
          } else {
            if (isW(tp) !== white) out.push({ from: sq, to });
            break;
          }
          rr += dr;
          cc += dc;
        }
      }
    }
  }
  return out;
}

export function apply(s: ChessState, m: ChessMove): ChessState {
  const b = s.b.slice();
  const p = b[m.from];
  const white = isW(p);
  let captured = b[m.to];
  b[m.to] = p;
  b[m.from] = "";

  if (m.ep) {
    const ci = (m.from >> 3) * 8 + (m.to & 7);
    captured = b[ci];
    b[ci] = "";
  }
  if (m.promo) {
    b[m.to] = white ? m.promo.toUpperCase() : m.promo;
  }
  if (m.castle) {
    if (m.castle === "K") {
      if (white) {
        b[61] = "R";
        b[63] = "";
      } else {
        b[5] = "r";
        b[7] = "";
      }
    } else {
      if (white) {
        b[59] = "R";
        b[56] = "";
      } else {
        b[3] = "r";
        b[0] = "";
      }
    }
  }

  let castle = s.castle;
  if (p === "K") castle &= ~3;
  else if (p === "k") castle &= ~12;
  for (const q of [m.from, m.to]) {
    if (q === 63) castle &= ~1;
    if (q === 56) castle &= ~2;
    if (q === 7) castle &= ~4;
    if (q === 0) castle &= ~8;
  }

  const pawn = p === "P" || p === "p";
  return {
    b,
    turn: white ? "b" : "w",
    castle,
    ep: m.dbl ? (m.from + m.to) / 2 : -1,
    half: pawn || captured ? 0 : s.half + 1,
    full: s.full + (white ? 0 : 1),
    cap: captured || "",
  };
}

export function inCheck(s: ChessState, color: ChessColor = s.turn): boolean {
  const ks = s.b.indexOf(color === "w" ? "K" : "k");
  return ks >= 0 && attacked(s.b, ks, color === "w" ? "b" : "w");
}

export function legal(s: ChessState): ChessMove[] {
  const color = s.turn;
  const king = color === "w" ? "K" : "k";
  const enemy: ChessColor = color === "w" ? "b" : "w";
  const res: ChessMove[] = [];
  for (const m of pseudo(s)) {
    const n = apply(s, m);
    const ks = n.b.indexOf(king);
    if (ks >= 0 && !attacked(n.b, ks, enemy)) res.push(m);
  }
  return res;
}

export const key = (s: ChessState): string =>
  s.b.map((x) => x || ".").join("") + s.turn + s.castle + s.ep;

function insufficient(b: string[]): boolean {
  const ps = b
    .filter((p) => p && p.toLowerCase() !== "k")
    .map((p) => p.toLowerCase());
  if (!ps.length) return true;
  return ps.length === 1 && (ps[0] === "n" || ps[0] === "b");
}

export function status(s: ChessState, keys?: string[]): ChessGameStatus {
  const mv = legal(s);
  if (!mv.length) {
    return inCheck(s)
      ? { over: true, kind: "checkmate", winner: s.turn === "w" ? "b" : "w" }
      : { over: true, kind: "stalemate" };
  }
  if (insufficient(s.b)) return { over: true, kind: "material" };
  if (s.half >= 100) return { over: true, kind: "fifty" };
  if (keys) {
    const k = key(s);
    if (keys.filter((x) => x === k).length >= 3) {
      return { over: true, kind: "repetition" };
    }
  }
  return { over: false };
}

export function san(s: ChessState, m: ChessMove, moves: ChessMove[]): string {
  const p = s.b[m.from];
  const t = p.toLowerCase();
  let out = "";
  if (m.castle) {
    out = m.castle === "K" ? "O-O" : "O-O-O";
  } else {
    const capture = Boolean(s.b[m.to]) || Boolean(m.ep);
    if (t === "p") {
      if (capture) out += FILES[m.from & 7] + "x";
      out += sqName(m.to);
      if (m.promo) out += "=" + m.promo.toUpperCase();
    } else {
      out += t.toUpperCase();
      const others = moves.filter(
        (o) => o.from !== m.from && s.b[o.from] === p && o.to === m.to
      );
      if (others.length) {
        const sameFile = others.some((o) => (o.from & 7) === (m.from & 7));
        const sameRank = others.some((o) => (o.from >> 3) === (m.from >> 3));
        if (!sameFile) out += FILES[m.from & 7];
        else if (!sameRank) out += String(8 - (m.from >> 3));
        else out += sqName(m.from);
      }
      if (capture) out += "x";
      out += sqName(m.to);
    }
  }
  const n = apply(s, m);
  if (inCheck(n, n.turn)) out += legal(n).length ? "+" : "#";
  return out;
}

function evaluate(s: ChessState): number {
  let sc = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p) continue;
    const t = p.toLowerCase();
    const w = isW(p);
    const r = i >> 3;
    const c = i & 7;
    let v = pieceValue(p);
    const cen = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5));
    if (t === "n" || t === "b") v += cen * 8;
    else if (t === "p") v += (w ? 6 - r : r - 1) * 8 + cen * 2;
    else if (t === "q") v += cen * 2;
    else if (t === "k") v += (w ? r === 7 : r === 0) ? 15 : 0;
    sc += w ? v : -v;
  }
  return sc;
}

function order(s: ChessState, moves: ChessMove[]): ChessMove[] {
  return moves
    .map((m) => {
      const tp = s.b[m.to];
      const k =
        (tp ? 10 * pieceValue(tp) - pieceValue(s.b[m.from]) / 10 : 0) +
        (m.promo ? 800 : 0) +
        (m.ep ? 900 : 0);
      return { m, k };
    })
    .sort((a, b) => b.k - a.k)
    .map((x) => x.m);
}

export function search(
  s: ChessState,
  depth: number,
  alpha: number,
  beta: number
): number {
  if (depth === 0) return (s.turn === "w" ? 1 : -1) * evaluate(s);
  const moves = legal(s);
  if (!moves.length) return inCheck(s) ? -100000 - depth : 0;
  let best = -Infinity;
  let a = alpha;
  for (const m of order(s, moves)) {
    const sc = -search(apply(s, m), depth - 1, -beta, -a);
    if (sc > best) best = sc;
    if (best > a) a = best;
    if (a >= beta) break;
  }
  return best;
}

// level 1 = easy, 2 = medium, 3 = hard
export function bestMove(s: ChessState, level: ChessDifficulty): ChessMove | null {
  const moves = legal(s);
  if (!moves.length) return null;
  if (level <= 1) {
    if (Math.random() < 0.3) {
      return moves[Math.floor(Math.random() * moves.length)];
    }
    const scored = moves.map((m) => ({
      m,
      sc: -search(apply(s, m), 0, -Infinity, Infinity) + Math.random() * 20,
    }));
    scored.sort((a, b) => b.sc - a.sc);
    return scored[Math.floor(Math.random() * Math.min(3, scored.length))].m;
  }
  const depth = level === 2 ? 3 : 4;
  let alpha = -Infinity;
  let best: ChessMove | null = null;
  for (const m of order(s, moves)) {
    const sc =
      -search(apply(s, m), depth - 1, -Infinity, -alpha) + Math.random() * 3;
    if (best === null || sc > alpha) {
      alpha = sc;
      best = m;
    }
  }
  return best;
}

export function perft(s: ChessState, d: number): number {
  if (d === 0) return 1;
  let n = 0;
  for (const m of legal(s)) n += perft(apply(s, m), d - 1);
  return n;
}

export const ChessEngine = {
  initial,
  fromFEN,
  legal,
  apply,
  inCheck,
  status,
  san,
  key,
  bestMove,
  perft,
  isW,
  colorOf,
  sqName,
  VAL,
  search,
};

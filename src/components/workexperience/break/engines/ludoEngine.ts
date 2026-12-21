export type LudoColorIndex = 0 | 1 | 2 | 3;

export interface LudoState {
  colors: LudoColorIndex[];
  tokens: number[][];
  turn: number;
  sixes: number;
  winner: number;
}

export interface LudoCapture {
  pi: number;
  ti: number;
}

export interface LudoMoveResult {
  from: number;
  to: number;
  caps: LudoCapture[];
  home: boolean;
}

// 52 shared track cells, clockwise from red's start. [row, col] on a 15x15 grid.
export const TRACK: ReadonlyArray<readonly [number, number]> = [
  [6, 1],
  [6, 2],
  [6, 3],
  [6, 4],
  [6, 5],
  [5, 6],
  [4, 6],
  [3, 6],
  [2, 6],
  [1, 6],
  [0, 6],
  [0, 7],
  [0, 8],
  [1, 8],
  [2, 8],
  [3, 8],
  [4, 8],
  [5, 8],
  [6, 9],
  [6, 10],
  [6, 11],
  [6, 12],
  [6, 13],
  [6, 14],
  [7, 14],
  [8, 14],
  [8, 13],
  [8, 12],
  [8, 11],
  [8, 10],
  [8, 9],
  [9, 8],
  [10, 8],
  [11, 8],
  [12, 8],
  [13, 8],
  [14, 8],
  [14, 7],
  [14, 6],
  [13, 6],
  [12, 6],
  [11, 6],
  [10, 6],
  [9, 6],
  [8, 5],
  [8, 4],
  [8, 3],
  [8, 2],
  [8, 1],
  [8, 0],
  [7, 0],
  [6, 0],
];

// red, green, yellow, blue
export const START: readonly [number, number, number, number] = [0, 13, 26, 39];

export const SAFE: ReadonlySet<number> = new Set([0, 13, 26, 39, 8, 21, 34, 47]);

export const HOME: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
  ],
  [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
  ],
  [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
  ],
  [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
  ],
];

// Token progress p: -1 base, 0..50 on track (relative to own start), 51..55 home column, 56 finished.
const abs = (color: LudoColorIndex, p: number): number => (START[color] + p) % 52;

export function newState(colors: LudoColorIndex[]): LudoState {
  return {
    colors,
    tokens: colors.map(() => [-1, -1, -1, -1]),
    turn: 0,
    sixes: 0,
    winner: -1,
  };
}

export function legalMoves(st: LudoState, pi: number, roll: number): number[] {
  const res: number[] = [];
  let baseDone = false;
  st.tokens[pi].forEach((p, i) => {
    if (p === -1) {
      if (roll === 6 && !baseDone) {
        res.push(i);
        baseDone = true;
      }
    } else if (p + roll <= 56) {
      res.push(i);
    }
  });
  return res;
}

export function applyMove(
  st: LudoState,
  pi: number,
  ti: number,
  roll: number
): LudoMoveResult {
  const tk = st.tokens[pi];
  const from = tk[ti];
  const to = from === -1 ? 0 : from + roll;
  tk[ti] = to;
  const caps: LudoCapture[] = [];

  if (to >= 0 && to <= 50) {
    const a = abs(st.colors[pi], to);
    if (!SAFE.has(a)) {
      const byPlayer: Record<number, number[]> = {};
      st.tokens.forEach((arr, qi) => {
        if (qi === pi) return;
        arr.forEach((q, qj) => {
          if (q >= 0 && q <= 50 && abs(st.colors[qi], q) === a) {
            if (!byPlayer[qi]) byPlayer[qi] = [];
            byPlayer[qi].push(qj);
          }
        });
      });
      for (const qiKey of Object.keys(byPlayer)) {
        const qi = Number(qiKey);
        const list = byPlayer[qi];
        // Two tokens together form a block
        if (list.length >= 2) continue;
        for (const qj of list) {
          st.tokens[qi][qj] = -1;
          caps.push({ pi: qi, ti: qj });
        }
      }
    }
  }

  const home = to === 56;
  if (tk.every((p) => p === 56)) st.winner = pi;
  return { from, to, caps, home };
}

export function onRoll(st: LudoState, roll: number): "ok" | "forfeit" {
  if (roll === 6) {
    st.sixes++;
    if (st.sixes >= 3) {
      st.sixes = 0;
      return "forfeit";
    }
  } else {
    st.sixes = 0;
  }
  return "ok";
}

export function advance(st: LudoState, extra: boolean): void {
  if (!extra) {
    st.sixes = 0;
    st.turn = (st.turn + 1) % st.colors.length;
  }
}

function danger(st: LudoState, pi: number, a: number): number {
  if (SAFE.has(a)) return 0;
  let n = 0;
  st.tokens.forEach((arr, qi) => {
    if (qi === pi) return;
    arr.forEach((q) => {
      if (q >= 0 && q <= 50) {
        const d = (a - abs(st.colors[qi], q) + 52) % 52;
        if (d >= 1 && d <= 6) n++;
      }
    });
  });
  return n;
}

export function aiChoose(
  st: LudoState,
  pi: number,
  roll: number,
  legal: number[]
): number {
  const color = st.colors[pi];
  let best = legal[0];
  let bs = -1e9;

  for (const ti of legal) {
    const c: LudoState = {
      colors: st.colors,
      tokens: st.tokens.map((a) => a.slice()),
      turn: st.turn,
      sixes: 0,
      winner: -1,
    };
    const from = st.tokens[pi][ti];
    const res = applyMove(c, pi, ti, roll);
    let sc = Math.random() * 3;
    if (from === -1) sc += 55;
    if (res.to === 56) sc += 100;
    else if (res.to >= 51) sc += 30;
    res.caps.forEach((cp) => {
      sc += 70 + st.tokens[cp.pi][cp.ti] / 2;
    });
    if (from >= 0 && from <= 50) sc += danger(st, pi, abs(color, from)) * 18;
    if (res.to >= 0 && res.to <= 50) {
      const a = abs(color, res.to);
      if (SAFE.has(a)) sc += 20;
      sc -= danger(c, pi, a) * 22;
    }
    sc += Math.max(res.to, 0) * 0.3;
    if (sc > bs) {
      bs = sc;
      best = ti;
    }
  }
  return best;
}

export const LudoEngine = {
  TRACK,
  START,
  SAFE,
  HOME,
  newState,
  legalMoves,
  applyMove,
  onRoll,
  advance,
  aiChoose,
};

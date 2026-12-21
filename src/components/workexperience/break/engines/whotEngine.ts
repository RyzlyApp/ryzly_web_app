export type WhotShape = "circle" | "triangle" | "cross" | "square" | "star";
export type WhotCardShape = WhotShape | "whot";

export interface WhotCard {
  id: number;
  shape: WhotCardShape;
  num: number;
}

export interface WhotState {
  draw: WhotCard[];
  discard: WhotCard[];
  hands: [WhotCard[], WhotCard[]];
  turn: 0 | 1;
  shape: WhotShape;
  pending: number;
  pendingNum: number;
  winner: -1 | 0 | 1;
  over: boolean;
}

export interface WhotPlayEvent {
  again: boolean;
}

export interface WhotAiChoice {
  card: WhotCard;
  shape: WhotShape | null;
}

export const SHAPES: readonly WhotShape[] = [
  "circle",
  "triangle",
  "cross",
  "square",
  "star",
];

const NUMS: Record<WhotShape, readonly number[]> = {
  circle: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  triangle: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  cross: [1, 2, 3, 5, 7, 10, 11, 13, 14],
  square: [1, 2, 3, 5, 7, 10, 11, 13, 14],
  star: [1, 2, 3, 4, 5, 7, 8],
};

const SPECIAL: readonly number[] = [1, 2, 5, 8, 14, 20];

export function deck(): WhotCard[] {
  const d: WhotCard[] = [];
  let id = 0;
  for (const s of SHAPES) {
    for (const n of NUMS[s]) {
      d.push({ id: id++, shape: s, num: n });
    }
  }
  for (let i = 0; i < 5; i++) {
    d.push({ id: id++, shape: "whot", num: 20 });
  }
  return d;
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newGame(handSize = 6): WhotState {
  const d = shuffle(deck());
  const idx = d.findIndex((c) => !SPECIAL.includes(c.num));
  const first = d.splice(idx >= 0 ? idx : 0, 1)[0];
  const hands: [WhotCard[], WhotCard[]] = [
    d.splice(0, handSize),
    d.splice(0, handSize),
  ];
  const initialShape: WhotShape =
    first.shape === "whot" ? "circle" : first.shape;
  return {
    draw: d,
    discard: [first],
    hands,
    turn: 0,
    shape: initialShape,
    pending: 0,
    pendingNum: 0,
    winner: -1,
    over: false,
  };
}

export const top = (st: WhotState): WhotCard =>
  st.discard[st.discard.length - 1];

export function canPlay(st: WhotState, card: WhotCard): boolean {
  if (st.pending > 0) return card.num === st.pendingNum;
  if (card.num === 20) return true;
  return card.shape === st.shape || card.num === top(st).num;
}

function drawCards(st: WhotState, n: number): WhotCard[] {
  const got: WhotCard[] = [];
  for (let i = 0; i < n; i++) {
    if (!st.draw.length && st.discard.length > 1) {
      const t = st.discard.pop();
      if (t) {
        st.draw = shuffle(st.discard);
        st.discard = [t];
      }
    }
    if (!st.draw.length) break;
    const card = st.draw.pop();
    if (card) got.push(card);
  }
  return got;
}

export function play(
  st: WhotState,
  pi: 0 | 1,
  card: WhotCard,
  chosen: WhotShape | null
): WhotPlayEvent {
  const hand = st.hands[pi];
  const index = hand.findIndex((c) => c.id === card.id);
  if (index >= 0) hand.splice(index, 1);
  st.discard.push(card);
  st.shape =
    card.num === 20
      ? chosen ?? st.shape
      : card.shape === "whot"
      ? st.shape
      : card.shape;
  const opp: 0 | 1 = pi === 0 ? 1 : 0;
  const ev: WhotPlayEvent = { again: false };

  if (hand.length === 0) {
    st.winner = pi;
    st.over = true;
    return ev;
  }

  switch (card.num) {
    case 1:
      ev.again = true;
      break;
    case 8:
      ev.again = true;
      break;
    case 2:
      st.pending += 2;
      st.pendingNum = 2;
      break;
    case 5:
      st.pending += 3;
      st.pendingNum = 5;
      break;
    case 14:
      st.hands[opp].push(...drawCards(st, 1));
      ev.again = true;
      break;
    default:
      break;
  }

  if (!ev.again) st.turn = opp;
  return ev;
}

export function takePending(st: WhotState, pi: 0 | 1): number {
  const got = drawCards(st, st.pending);
  st.hands[pi].push(...got);
  st.pending = 0;
  st.pendingNum = 0;
  st.turn = pi === 0 ? 1 : 0;
  return got.length;
}

export function drawOne(st: WhotState, pi: 0 | 1): WhotCard | null {
  const got = drawCards(st, 1);
  st.hands[pi].push(...got);
  st.turn = pi === 0 ? 1 : 0;
  return got[0] ?? null;
}

export function aiChoose(st: WhotState, pi: 0 | 1): WhotAiChoice | null {
  const hand = st.hands[pi];
  const playable = hand.filter((c) => canPlay(st, c));
  if (!playable.length) return null;

  let best: WhotCard = playable[0];
  let bs = -1e9;
  for (const c of playable) {
    let sc = Math.random() * 2;
    if (c.num === 2) sc += 30;
    else if (c.num === 5) sc += 34;
    else if (c.num === 14) sc += 26;
    else if (c.num === 8) sc += 28;
    else if (c.num === 1) sc += 20;
    else if (c.num === 20) sc += hand.length <= 2 ? 10 : -25;
    sc += hand.filter((x) => x.id !== c.id && x.shape === c.shape).length * 3;
    if (st.pending > 0) sc += 100;
    if (sc > bs) {
      bs = sc;
      best = c;
    }
  }

  let shape: WhotShape | null = null;
  if (best.num === 20) {
    const cnt: Partial<Record<WhotShape, number>> = {};
    hand.forEach((x) => {
      if (x.id !== best.id && x.shape !== "whot") {
        cnt[x.shape] = (cnt[x.shape] ?? 0) + 1;
      }
    });
    const top1 = (Object.entries(cnt) as [WhotShape, number][]).sort(
      (a, b) => b[1] - a[1]
    )[0];
    shape = top1 ? top1[0] : SHAPES[Math.floor(Math.random() * SHAPES.length)];
  }
  return { card: best, shape };
}

export const WhotEngine = {
  SHAPES,
  newGame,
  canPlay,
  play,
  takePending,
  drawOne,
  aiChoose,
  top,
  deck,
};

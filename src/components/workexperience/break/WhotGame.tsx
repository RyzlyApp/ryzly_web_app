"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@heroui/react";
import {
  WhotCard,
  WhotCardShape,
  WhotEngine,
  WhotShape,
  WhotState,
} from "./engines/whotEngine";
import styles from "./breakGames.module.css";

interface WhotGameProps {
  breakOver: boolean;
}

interface WhotRuntime {
  id: number;
  st: WhotState;
  busy: boolean;
  picking: WhotCard | null;
  msg: string;
}

interface WhotRenderSnapshot {
  drawCount: number;
  topCard: WhotCard;
  oppCount: number;
  myHand: WhotCard[];
  turn: 0 | 1;
  shape: WhotShape;
  pending: number;
  pendingNum: number;
  winner: -1 | 0 | 1;
  over: boolean;
  busy: boolean;
  picking: WhotCard | null;
  msg: string;
  stRef: WhotState;
}

const SHAPE_COLORS: Record<WhotShape, string> = {
  circle: "#E5534B",
  triangle: "#2FA66A",
  cross: "#3E7BE0",
  square: "#E8A317",
  star: "#8B5CF6",
};

const SPECIAL_LABEL: Record<number, string> = {
  1: "Hold on",
  2: "Pick two",
  5: "Pick three",
  8: "Suspend",
  14: "Market",
};

const SHAPE_ORDER: readonly WhotCardShape[] = [
  "whot",
  "circle",
  "triangle",
  "cross",
  "square",
  "star",
];

const cardName = (c: WhotCard): string =>
  c.num === 20 ? "Whot" : `${c.shape} ${c.num}`;

function ShapeIcon({
  shape,
  className = "",
}: {
  shape: WhotShape;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      style={{ color: SHAPE_COLORS[shape] }}
    >
      {shape === "circle" && <circle cx="12" cy="12" r="9" />}
      {shape === "triangle" && <path d="M12 3 22 20.5H2z" />}
      {shape === "cross" && (
        <path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" />
      )}
      {shape === "square" && <rect x="3" y="3" width="18" height="18" rx="2" />}
      {shape === "star" && (
        <path d="m12 2 2.9 6.9 7.4.6-5.6 4.8 1.7 7.2L12 17.6l-6.4 3.9 1.7-7.2L1.7 9.5l7.4-.6z" />
      )}
    </svg>
  );
}

function CardFace({ card }: { card: WhotCard }) {
  if (card.num === 20 || card.shape === "whot") {
    return (
      <>
        <span className={`${styles.wcardNum} ${styles.wcardTl}`}>20</span>
        <span className={styles.wcardWhotTxt}>WHOT</span>
        <span className={`${styles.wcardNum} ${styles.wcardBr}`}>20</span>
      </>
    );
  }
  const eff = SPECIAL_LABEL[card.num];
  return (
    <>
      <span className={`${styles.wcardNum} ${styles.wcardTl}`}>{card.num}</span>
      <ShapeIcon shape={card.shape} className={styles.wcardBigShape} />
      {eff && <span className={styles.wcardEff}>{eff}</span>}
      <span className={`${styles.wcardNum} ${styles.wcardBr}`}>{card.num}</span>
    </>
  );
}

const buildNote = (
  actor: "You" | "The computer",
  card: WhotCard,
  shape: WhotShape | null
): string => {
  const you = actor === "You";
  let t = `${actor} played ${cardName(card)}.`;
  if (card.num === 20) t += shape ? ` Shape: ${shape}.` : "";
  if (card.num === 1) t += ` ${you ? "You play" : "It plays"} again.`;
  if (card.num === 8) {
    t += ` ${you ? "The computer is" : "You are"} suspended. ${
      you ? "You play" : "It plays"
    } again.`;
  }
  if (card.num === 14) {
    t += ` General market: ${you ? "the computer picks" : "you pick"} one. ${
      you ? "You play" : "It plays"
    } again.`;
  }
  return t;
};

const toSnapshot = (W: WhotRuntime): WhotRenderSnapshot => ({
  drawCount: W.st.draw.length,
  topCard: WhotEngine.top(W.st),
  oppCount: W.st.hands[1].length,
  myHand: W.st.hands[0]
    .slice()
    .sort(
      (a, b) =>
        SHAPE_ORDER.indexOf(a.shape) - SHAPE_ORDER.indexOf(b.shape) ||
        a.num - b.num
    ),
  turn: W.st.turn,
  shape: W.st.shape,
  pending: W.st.pending,
  pendingNum: W.st.pendingNum,
  winner: W.st.winner,
  over: W.st.over,
  busy: W.busy,
  picking: W.picking,
  msg: W.msg,
  stRef: W.st,
});

export default function WhotGame({ breakOver }: WhotGameProps) {
  const runtimeRef = useRef<WhotRuntime | null>(null);
  const uidRef = useRef(0);
  const breakOverRef = useRef(breakOver);
  const mountedRef = useRef(true);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const [snap, setSnap] = useState<WhotRenderSnapshot>(() => {
    const emptyCard: WhotCard = { id: -1, shape: "circle", num: 3 };
    const placeholderState: WhotState = {
      draw: [],
      discard: [emptyCard],
      hands: [[], []],
      turn: 0,
      shape: "circle",
      pending: 0,
      pendingNum: 0,
      winner: -1,
      over: false,
    };
    return {
      drawCount: 0,
      topCard: emptyCard,
      oppCount: 0,
      myHand: [],
      turn: 0,
      shape: "circle",
      pending: 0,
      pendingNum: 0,
      winner: -1,
      over: false,
      busy: false,
      picking: null,
      msg: "New game. Six cards each.",
      stRef: placeholderState,
    };
  });

  useEffect(() => {
    breakOverRef.current = breakOver;
    if (breakOver) {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    }
  }, [breakOver]);

  const sleep = useCallback((ms: number): Promise<boolean> => {
    return new Promise((resolve) => {
      const t = setTimeout(() => {
        timersRef.current.delete(t);
        if (!mountedRef.current || breakOverRef.current) {
          resolve(false);
          return;
        }
        resolve(true);
      }, ms);
      timersRef.current.add(t);
    });
  }, []);

  const sync = useCallback(() => {
    const W = runtimeRef.current;
    if (!W || !mountedRef.current) return;
    setSnap(toSnapshot(W));
  }, []);

  const startGame = useCallback(() => {
    if (breakOverRef.current) return;
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current.clear();
    const id = ++uidRef.current;
    runtimeRef.current = {
      id,
      st: WhotEngine.newGame(6),
      busy: false,
      picking: null,
      msg: "New game. Six cards each.",
    };
    sync();
  }, [sync]);

  useEffect(() => {
    mountedRef.current = true;
    const timers = timersRef.current;
    startGame();
    return () => {
      mountedRef.current = false;
      runtimeRef.current = null;
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, [startGame]);

  const cpuTurn = useCallback(
    async (id: number) => {
      const W = runtimeRef.current;
      if (!W || W.id !== id) return;
      const st = W.st;
      W.busy = true;
      sync();

      while (!st.over && st.turn === 1) {
        const ok = await sleep(1000);
        if (!ok || !runtimeRef.current || runtimeRef.current.id !== id) return;
        const pick = WhotEngine.aiChoose(st, 1);
        if (pick) {
          const ev = WhotEngine.play(st, 1, pick.card, pick.shape);
          W.msg = buildNote("The computer", pick.card, pick.shape);
          if (!st.over && st.hands[1].length === 1) {
            W.msg += " It has one card left.";
          }
          sync();
          if (st.over || !ev.again) break;
        } else if (st.pending > 0) {
          const k = WhotEngine.takePending(st, 1);
          W.msg = `The computer picked ${k}.`;
          sync();
        } else {
          WhotEngine.drawOne(st, 1);
          W.msg = "The computer picked a card from the market.";
          sync();
        }
      }

      if (runtimeRef.current && runtimeRef.current.id === id) {
        W.busy = false;
        sync();
      }
    },
    [sleep, sync]
  );

  const humanPlay = useCallback(
    async (card: WhotCard, shape: WhotShape | null) => {
      if (breakOverRef.current) return;
      const W = runtimeRef.current;
      if (!W) return;
      const id = W.id;
      const st = W.st;
      W.picking = null;
      W.busy = true;
      const ev = WhotEngine.play(st, 0, card, shape);
      W.msg = buildNote("You", card, shape);
      if (!st.over && st.hands[0].length === 1) W.msg += " Last card!";
      sync();
      if (st.over || ev.again) {
        W.busy = false;
        sync();
        return;
      }
      await cpuTurn(id);
    },
    [cpuTurn, sync]
  );

  const isMyTurn =
    !breakOver &&
    snap.turn === 0 &&
    !snap.over &&
    !snap.busy &&
    snap.picking === null;

  const hasPlayable = useMemo(
    () => snap.myHand.some((c) => WhotEngine.canPlay(snap.stRef, c)),
    [snap.myHand, snap.stRef]
  );

  const handleCardClick = (card: WhotCard) => {
    if (!isMyTurn) return;
    const W = runtimeRef.current;
    if (!W || !WhotEngine.canPlay(W.st, card)) return;
    if (card.num === 20) {
      W.picking = card;
      sync();
      return;
    }
    void humanPlay(card, null);
  };

  const handleShapePick = (shape: WhotShape | "cancel") => {
    if (breakOver) return;
    const W = runtimeRef.current;
    if (!W || !W.picking) return;
    if (shape === "cancel") {
      W.picking = null;
      sync();
      return;
    }
    void humanPlay(W.picking, shape);
  };

  const handleDrawClick = async () => {
    if (!isMyTurn) return;
    const W = runtimeRef.current;
    if (!W) return;
    const id = W.id;
    const st = W.st;
    W.busy = true;
    if (st.pending > 0) {
      const k = WhotEngine.takePending(st, 0);
      W.msg = `You picked ${k}.`;
    } else {
      const c = WhotEngine.drawOne(st, 0);
      W.msg = c ? "You picked a card." : "The market is empty.";
    }
    sync();
    await cpuTurn(id);
  };

  const statusText = useMemo(() => {
    let text = snap.msg;
    if (snap.over) {
      return snap.winner === 0
        ? "You played your last card. You win!"
        : "The computer played its last card. It wins this round.";
    }
    if (snap.turn === 0 && !snap.busy) {
      if (snap.picking) text += " Choose a shape.";
      else if (snap.pending > 0) {
        text += ` Play a ${snap.pendingNum} to pass it on, or pick ${snap.pending}.`;
      } else if (!hasPlayable) {
        text += " No card fits. Tap the market to pick one.";
      } else {
        text += " Your turn.";
      }
      if (snap.myHand.length === 1) text += " Last card!";
    } else if (snap.busy) {
      text += " The computer is thinking…";
    }
    return text.trim();
  }, [snap, hasPlayable]);

  const oppShown = Math.min(snap.oppCount, 14);
  const marketHighlighted = isMyTurn && (snap.pending > 0 || !hasPlayable);

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3 mb-5">
        <div>
          <h3 className="text-lg font-bold text-[#1D1348] leading-snug">Whot</h3>
          <p className="text-[13px] text-[#475467]">
            Match the shape or the number. First to empty their hand wins.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div className="flex flex-col gap-4.5 min-w-0">
          {/* Opponent hand */}
          <div>
            <div className="text-xs text-[#64748B] mb-1.5 flex items-center gap-2">
              <span>
                Computer · {snap.oppCount} card{snap.oppCount === 1 ? "" : "s"}
              </span>
              {snap.oppCount === 1 && !snap.over && (
                <span className="bg-[#5160E7] text-white rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                  Last card
                </span>
              )}
            </div>
            <div className={styles.oppHand} aria-hidden="true">
              {Array.from({ length: oppShown }, (_, i) => (
                <div
                  key={i}
                  className={`${styles.wcard} ${styles.wcardBack} ${styles.oppCard}`}
                />
              ))}
            </div>
          </div>

          {/* Center felt table */}
          <div className="flex flex-wrap items-center justify-center gap-5 bg-[#F2F4FF] border border-[#EEF0FF] rounded-2xl px-3 py-4.5">
            <div className="flex flex-col items-center gap-1.5 text-xs text-[#64748B]">
              <button
                type="button"
                disabled={!isMyTurn}
                aria-label="Draw from the market"
                onClick={() => void handleDrawClick()}
                className={`${styles.pileBtn} ${
                  marketHighlighted ? styles.pileBtnCan : ""
                }`}
              >
                <div className={`${styles.wcard} ${styles.wcardBack}`} />
              </button>
              <span className="font-medium">
                {snap.pending > 0
                  ? `Pick ${snap.pending}`
                  : `Market · ${snap.drawCount}`}
              </span>
            </div>

            <div className="flex flex-col items-center gap-1.5 text-xs text-[#64748B]">
              <div
                className={`${styles.wcard} ${
                  snap.topCard.num === 20 ? styles.wcardWhot : ""
                }`}
              >
                <CardFace card={snap.topCard} />
              </div>
              <span className="font-medium">Top card</span>
            </div>

            <div className="flex flex-col gap-1.5 items-start min-w-[124px]">
              <span className="inline-flex items-center gap-1.5 bg-white border border-[#ECEBF0] rounded-full px-3 py-1.5 text-xs font-semibold text-[#101828]">
                <ShapeIcon shape={snap.shape} className="w-3.5 h-3.5" />
                Shape: {snap.shape}
              </span>
              {snap.pending > 0 && (
                <span className="inline-flex items-center gap-1.5 bg-[#5160E7] text-white rounded-full px-3 py-1.5 text-xs font-semibold">
                  Pick {snap.pending} pending
                </span>
              )}
            </div>
          </div>

          {/* Shape chooser for Whot 20 */}
          {snap.picking && (
            <div className="flex flex-wrap items-center gap-2 bg-white border-[1.5px] border-[#5160E7] rounded-[14px] px-3 py-2.5">
              <span className="text-[13px] font-semibold text-[#101828] mr-1">
                Choose a shape
              </span>
              {WhotEngine.SHAPES.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={breakOver}
                  aria-label={s}
                  onClick={() => handleShapePick(s)}
                  className="w-11 h-11 rounded-[10px] border-[1.5px] border-[#ECEBF0] hover:border-[#5160E7] bg-white grid place-items-center cursor-pointer transition-colors disabled:opacity-50"
                >
                  <ShapeIcon shape={s} className="w-6 h-6" />
                </button>
              ))}
              <button
                type="button"
                disabled={breakOver}
                onClick={() => handleShapePick("cancel")}
                className="ml-auto px-4 py-2 text-xs font-semibold rounded-full border border-[#ECEBF0] hover:border-[#5160E7] bg-white text-[#101828] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Player hand */}
          <div>
            <div className="text-xs text-[#64748B] mb-1.5 flex items-center gap-2">
              <span>Your hand</span>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-2.5 min-h-[100px]">
              {snap.myHand.map((card) => {
                const ok = isMyTurn && WhotEngine.canPlay(snap.stRef, card);
                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-disabled={!ok}
                    aria-label={`${cardName(card)}${ok ? ", playable" : ""}`}
                    onClick={() => handleCardClick(card)}
                    className={`${styles.wcard} ${
                      card.num === 20 ? styles.wcardWhot : ""
                    } ${
                      isMyTurn ? (ok ? styles.wcardOk : styles.wcardDim) : ""
                    }`}
                  >
                    <CardFace card={card} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-3.5 min-w-0">
          <div
            className="bg-[#F2F4FF] border border-[#EEF0FF] text-[#1D1348] rounded-xl px-3.5 py-3 text-sm font-semibold min-h-[50px] flex items-center"
            role="status"
            aria-live="polite"
          >
            {statusText}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              isDisabled={breakOver}
              onPress={startGame}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-5 h-9 text-[13px] font-semibold"
            >
              New game
            </Button>
          </div>

          <details open className="text-[13px] text-[#475467]">
            <summary className="cursor-pointer font-semibold text-[#101828]">
              How to play
            </summary>
            <ul className="mt-2 pl-4 list-disc grid gap-1.5 leading-relaxed">
              <li>
                Play a card that matches the top card&apos;s shape or number.
              </li>
              <li>
                <strong className="text-[#101828]">1 Hold on:</strong> play
                again.
              </li>
              <li>
                <strong className="text-[#101828]">2 Pick two:</strong> your
                rival picks two, or passes it on with their own 2.
              </li>
              <li>
                <strong className="text-[#101828]">5 Pick three:</strong> same,
                with a 5.
              </li>
              <li>
                <strong className="text-[#101828]">8 Suspension:</strong> your
                rival misses a turn.
              </li>
              <li>
                <strong className="text-[#101828]">14 General market:</strong>{" "}
                your rival picks one and you play again.
              </li>
              <li>
                <strong className="text-[#101828]">20 Whot:</strong> play it any
                time and name the shape.
              </li>
              <li>
                Nothing playable? Tap the market to pick one card and end your
                turn.
              </li>
            </ul>
          </details>
        </aside>
      </div>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@heroui/react";
import {
  LudoColorIndex,
  LudoEngine,
  LudoState,
} from "./engines/ludoEngine";
import styles from "./breakGames.module.css";

interface LudoGameProps {
  breakOver: boolean;
}

type LudoPhase = "busy" | "roll" | "pick" | "over";

interface LudoRenderSnapshot {
  n: 2 | 4;
  colors: LudoColorIndex[];
  tokens: number[][];
  turn: number;
  winner: number;
  phase: LudoPhase;
  roll: number;
  legal: number[];
  msg: string;
}

interface LudoRuntime {
  id: number;
  n: 2 | 4;
  st: LudoState;
  phase: LudoPhase;
  roll: number;
  legal: number[];
  msg: string;
  carry: string;
  waitRoll: (() => void) | null;
  waitPick: ((ti: number) => void) | null;
}

const COLORS = ["red", "green", "yellow", "blue"] as const;
const COLOR_HEX: Record<LudoColorIndex, string> = {
  0: "#E5534B",
  1: "#2FA66A",
  2: "#F2B21C",
  3: "#3E7BE0",
};
const BASE_ORIGIN: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, 9],
  [9, 9],
  [9, 0],
];
const PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const cap1 = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const starPts = (cx: number, cy: number, ro: number, ri: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? ri : ro;
    pts.push(
      `${(cx + Math.cos(a) * r).toFixed(3)},${(cy + Math.sin(a) * r).toFixed(3)}`
    );
  }
  return pts.join(" ");
};

const slotXY = (color: LudoColorIndex, k: number): [number, number] => {
  const [r0, c0] = BASE_ORIGIN[color];
  return [c0 + (k % 2 ? 4 : 2), r0 + (k < 2 ? 2 : 4)];
};

const tokenXY = (
  color: LudoColorIndex,
  p: number,
  i: number
): [number, number] => {
  if (p === -1) return slotXY(color, i);
  if (p <= 50) {
    const [r, c] = LudoEngine.TRACK[(LudoEngine.START[color] + p) % 52];
    return [c + 0.5, r + 0.5];
  }
  if (p <= 55) {
    const [r, c] = LudoEngine.HOME[color][p - 51];
    return [c + 0.5, r + 0.5];
  }
  const sp = (i - 1.5) * 0.22;
  const finishCoords: ReadonlyArray<readonly [number, number]> = [
    [6.85, 7.5 + sp],
    [7.5 + sp, 6.85],
    [8.15, 7.5 + sp],
    [7.5 + sp, 8.15],
  ];
  return [finishCoords[color][0], finishCoords[color][1]];
};

interface TokenLayoutItem {
  pi: number;
  ti: number;
  color: LudoColorIndex;
  p: number;
  x: number;
  y: number;
  s: number;
}

const makeSnapshot = (runtime: LudoRuntime): LudoRenderSnapshot => ({
  n: runtime.n,
  colors: runtime.st.colors.slice(),
  tokens: runtime.st.tokens.map((row) => row.slice()),
  turn: runtime.st.turn,
  winner: runtime.st.winner,
  phase: runtime.phase,
  roll: runtime.roll,
  legal: runtime.legal.slice(),
  msg: runtime.msg,
});

export default function LudoGame({ breakOver }: LudoGameProps) {
  const runtimeRef = useRef<LudoRuntime | null>(null);
  const uidRef = useRef(0);
  const breakOverRef = useRef(breakOver);
  const mountedRef = useRef(true);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const [snap, setSnap] = useState<LudoRenderSnapshot>(() => {
    const colors: LudoColorIndex[] = [0, 2];
    const st = LudoEngine.newState(colors);
    return {
      n: 2,
      colors,
      tokens: st.tokens.map((r) => r.slice()),
      turn: 0,
      winner: -1,
      phase: "roll",
      roll: 0,
      legal: [],
      msg: "Your turn. Roll the dice.",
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
    const L = runtimeRef.current;
    if (!L || !mountedRef.current) return;
    setSnap(makeSnapshot(L));
  }, []);

  const who = useCallback((L: LudoRuntime, pi: number): string => {
    if (pi === 0) return "You";
    if (L.st.colors.length === 2) return "The computer";
    return cap1(COLORS[L.st.colors[pi]]);
  }, []);

  const rollAnim = useCallback(
    async (id: number): Promise<number> => {
      const L = runtimeRef.current;
      if (!L) return 0;
      for (let i = 0; i < 7; i++) {
        L.roll = 1 + Math.floor(Math.random() * 6);
        sync();
        const ok = await sleep(70);
        if (!ok || !runtimeRef.current || runtimeRef.current.id !== id) return 0;
      }
      const v = 1 + Math.floor(Math.random() * 6);
      L.roll = v;
      sync();
      return v;
    },
    [sleep, sync]
  );

  const moveAnim = useCallback(
    async (id: number, pi: number, ti: number, roll: number) => {
      const L = runtimeRef.current;
      if (!L) return null;
      const st = L.st;
      const from = st.tokens[pi][ti];
      const to = from === -1 ? 0 : from + roll;
      if (from === -1) {
        st.tokens[pi][ti] = 0;
        sync();
        const ok = await sleep(260);
        if (!ok || !runtimeRef.current || runtimeRef.current.id !== id) {
          return null;
        }
      } else {
        for (let p = from + 1; p <= to; p++) {
          st.tokens[pi][ti] = p;
          sync();
          const ok = await sleep(150);
          if (!ok || !runtimeRef.current || runtimeRef.current.id !== id) {
            return null;
          }
        }
      }
      // Hand back to the engine so captures and wins apply cleanly
      st.tokens[pi][ti] = from;
      const res = LudoEngine.applyMove(st, pi, ti, roll);
      sync();
      if (res.caps.length) {
        const ok = await sleep(450);
        if (!ok || !runtimeRef.current || runtimeRef.current.id !== id) {
          return null;
        }
      }
      return res;
    },
    [sleep, sync]
  );

  const turnLoop = useCallback(
    async (id: number) => {
      while (
        mountedRef.current &&
        !breakOverRef.current &&
        runtimeRef.current &&
        runtimeRef.current.id === id
      ) {
        const L = runtimeRef.current;
        const st = L.st;

        if (st.winner >= 0) {
          L.phase = "over";
          L.msg =
            st.winner === 0
              ? "You win! All four of your tokens are home."
              : `${who(L, st.winner)} wins. Start a new game to try again.`;
          sync();
          return;
        }

        const pi = st.turn;
        const human = pi === 0;
        L.phase = human ? "roll" : "busy";
        L.roll = 0;
        L.legal = [];
        L.msg =
          (L.carry ? `${L.carry} ` : "") +
          (human
            ? "Your turn. Roll the dice."
            : `${who(L, pi)} is rolling…`);
        L.carry = "";
        sync();

        if (human) {
          await new Promise<void>((res) => {
            L.waitRoll = res;
          });
          if (
            !mountedRef.current ||
            breakOverRef.current ||
            !runtimeRef.current ||
            runtimeRef.current.id !== id
          ) {
            return;
          }
        } else {
          const ok = await sleep(800);
          if (!ok || !runtimeRef.current || runtimeRef.current.id !== id) {
            return;
          }
        }

        L.phase = "busy";
        sync();
        const roll = await rollAnim(id);
        if (
          !roll ||
          !runtimeRef.current ||
          runtimeRef.current.id !== id ||
          breakOverRef.current
        ) {
          return;
        }

        if (LudoEngine.onRoll(st, roll) === "forfeit") {
          L.msg = `${who(L, pi)} rolled a third six in a row. Turn lost.`;
          sync();
          const ok = await sleep(1400);
          if (!ok || !runtimeRef.current || runtimeRef.current.id !== id) {
            return;
          }
          LudoEngine.advance(st, false);
          continue;
        }

        const legal = LudoEngine.legalMoves(st, pi, roll);
        if (!legal.length) {
          L.msg = `${who(L, pi)} rolled ${roll}. No move possible.`;
          sync();
          const ok = await sleep(1200);
          if (!ok || !runtimeRef.current || runtimeRef.current.id !== id) {
            return;
          }
          LudoEngine.advance(st, false);
          continue;
        }

        let ti: number;
        if (human && legal.length > 1) {
          L.phase = "pick";
          L.legal = legal;
          L.msg = `You rolled ${roll}. Choose a token to move.`;
          sync();
          ti = await new Promise<number>((res) => {
            L.waitPick = res;
          });
          if (
            !mountedRef.current ||
            breakOverRef.current ||
            !runtimeRef.current ||
            runtimeRef.current.id !== id
          ) {
            return;
          }
        } else {
          L.msg = `${who(L, pi)} rolled ${roll}.`;
          sync();
          const ok = await sleep(human ? 400 : 650);
          if (!ok || !runtimeRef.current || runtimeRef.current.id !== id) {
            return;
          }
          ti = human ? legal[0] : LudoEngine.aiChoose(st, pi, roll, legal);
        }

        L.phase = "busy";
        L.legal = [];
        sync();
        const res = await moveAnim(id, pi, ti, roll);
        if (!res || !runtimeRef.current || runtimeRef.current.id !== id) return;

        const extra = roll === 6 || res.caps.length > 0 || res.home;
        let note = `${who(L, pi)} rolled ${roll}.`;
        if (res.caps.length) {
          note += ` ${pi === 0 ? "You sent" : `${who(L, pi)} sent`} ${
            res.caps.length > 1 ? "tokens" : "a token"
          } back to base.`;
        } else if (res.home) {
          note += " A token made it home.";
        }
        if (extra && st.winner < 0) {
          note += pi === 0 ? " Roll again." : " It rolls again.";
        }
        L.carry = note;
        LudoEngine.advance(st, extra);
      }
    },
    [moveAnim, rollAnim, sleep, sync, who]
  );

  const startGame = useCallback(
    (n: 2 | 4) => {
      if (breakOverRef.current) return;
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
      const colors: LudoColorIndex[] = n === 4 ? [0, 1, 2, 3] : [0, 2];
      const id = ++uidRef.current;
      const runtime: LudoRuntime = {
        id,
        n,
        st: LudoEngine.newState(colors),
        phase: "busy",
        roll: 0,
        legal: [],
        msg: "",
        carry: "",
        waitRoll: null,
        waitPick: null,
      };
      runtimeRef.current = runtime;
      sync();
      void turnLoop(id);
    },
    [sync, turnLoop]
  );

  useEffect(() => {
    mountedRef.current = true;
    const timers = timersRef.current;
    startGame(2);
    return () => {
      mountedRef.current = false;
      runtimeRef.current = null;
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, [startGame]);

  const handleRollClick = () => {
    if (breakOver) return;
    const L = runtimeRef.current;
    if (!L || L.phase !== "roll" || !L.waitRoll) return;
    const r = L.waitRoll;
    L.waitRoll = null;
    L.phase = "busy";
    r();
  };

  const handlePickToken = (pi: number, ti: number) => {
    if (breakOver) return;
    const L = runtimeRef.current;
    if (!L || L.phase !== "pick" || !L.waitPick || pi !== 0) return;
    let choice: number | undefined;
    if (L.legal.includes(ti)) {
      choice = ti;
    } else if (L.st.tokens[0][ti] === -1) {
      choice = L.legal.find((x) => L.st.tokens[0][x] === -1);
    }
    if (choice === undefined) return;
    const r = L.waitPick;
    L.waitPick = null;
    r(choice);
  };

  const canSet = useMemo(() => {
    const set = new Set<number>();
    if (snap.phase === "pick" && !breakOver) {
      snap.legal.forEach((ti) => {
        set.add(ti);
        if (snap.tokens[0]?.[ti] === -1) {
          snap.tokens[0].forEach((p, j) => {
            if (p === -1) set.add(j);
          });
        }
      });
    }
    return set;
  }, [snap.phase, snap.legal, snap.tokens, breakOver]);

  const tokenItems = useMemo<TokenLayoutItem[]>(() => {
    const items: TokenLayoutItem[] = [];
    snap.colors.forEach((color, pi) => {
      snap.tokens[pi].forEach((p, ti) => {
        const [x, y] = tokenXY(color, p, ti);
        items.push({ pi, ti, color, p, x, y, s: p === 56 ? 0.62 : 1 });
      });
    });
    const groups = new Map<string, TokenLayoutItem[]>();
    items.forEach((it) => {
      if (it.p >= 0 && it.p < 56) {
        const k = `${it.x},${it.y}`;
        const existing = groups.get(k);
        if (existing) existing.push(it);
        else groups.set(k, [it]);
      }
    });
    groups.forEach((group) => {
      if (group.length > 1) {
        group.forEach((it, i) => {
          const a = (i * 2 * Math.PI) / group.length - Math.PI / 2;
          const rad = group.length === 2 ? 0.2 : 0.27;
          it.x += Math.cos(a) * rad;
          it.y += Math.sin(a) * rad;
          it.s = 0.72;
        });
      }
    });
    return items;
  }, [snap.colors, snap.tokens]);

  const dieValue = snap.roll || 5;
  const activeColor = snap.colors[snap.turn] ?? 0;
  const canRoll = snap.phase === "roll" && !breakOver;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3 mb-5">
        <div>
          <h3 className="text-lg font-bold text-[#1D1348] leading-snug">Ludo</h3>
          <p className="text-[13px] text-[#475467]">
            Roll, race and knock rivals back to base. You play red.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap gap-0.5 bg-[#F8F9FC] border border-[#ECEBF0] rounded-xl p-1"
          role="group"
          aria-label="Opponents"
        >
          {([2, 4] as const).map((count) => {
            const active = snap.n === count;
            return (
              <button
                key={count}
                type="button"
                disabled={breakOver}
                aria-pressed={active}
                onClick={() => startGame(count)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? "bg-white text-[#5160E7] font-semibold shadow-xs"
                    : "text-[#64748B] hover:text-[#101828]"
                }`}
              >
                {count === 2 ? "vs 1 Computer" : "vs 3 Computers"}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div className="relative w-full max-w-[580px] mx-auto">
          <svg
            className={styles.ludoSvg}
            viewBox="0 0 15 15"
            role="img"
            aria-label="Ludo board"
          >
            {/* Four home bases */}
            {([0, 1, 2, 3] as const).map((colorIdx) => {
              const [r0, c0] = BASE_ORIGIN[colorIdx];
              const fill = COLOR_HEX[colorIdx];
              return (
                <g key={colorIdx}>
                  <rect x={c0} y={r0} width={6} height={6} fill={fill} />
                  <rect
                    x={c0 + 1}
                    y={r0 + 1}
                    width={4}
                    height={4}
                    rx={0.5}
                    fill="#FFFFFF"
                  />
                  {[0, 1, 2, 3].map((k) => {
                    const [sx, sy] = slotXY(colorIdx, k);
                    return (
                      <circle
                        key={k}
                        cx={sx}
                        cy={sy}
                        r={0.55}
                        fill={fill}
                        opacity={0.3}
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* 52 shared track cells */}
            {LudoEngine.TRACK.map(([r, c], idx) => {
              const si = LudoEngine.START.indexOf(idx);
              const fill =
                si >= 0 ? COLOR_HEX[si as LudoColorIndex] : "#FFFFFF";
              return (
                <g key={`track-${idx}`}>
                  <rect
                    x={c}
                    y={r}
                    width={1}
                    height={1}
                    fill={fill}
                    stroke="#ECEBF0"
                    strokeWidth={0.05}
                  />
                  {LudoEngine.SAFE.has(idx) && (
                    <polygon
                      className={si >= 0 ? styles.starw : styles.starp}
                      points={starPts(c + 0.5, r + 0.5, 0.3, 0.12)}
                    />
                  )}
                </g>
              );
            })}

            {/* Colored home columns */}
            {LudoEngine.HOME.map((cells, colorIdx) =>
              cells.map(([r, c], cellIdx) => (
                <rect
                  key={`home-${colorIdx}-${cellIdx}`}
                  x={c}
                  y={r}
                  width={1}
                  height={1}
                  fill={COLOR_HEX[colorIdx as LudoColorIndex]}
                  opacity={0.85}
                  stroke="#ECEBF0"
                  strokeWidth={0.05}
                />
              ))
            )}

            {/* Center finish triangles */}
            <polygon points="6,6 7.5,7.5 6,9" fill={COLOR_HEX[0]} />
            <polygon points="6,6 9,6 7.5,7.5" fill={COLOR_HEX[1]} />
            <polygon points="9,6 9,9 7.5,7.5" fill={COLOR_HEX[2]} />
            <polygon points="6,9 9,9 7.5,7.5" fill={COLOR_HEX[3]} />

            {/* Animated tokens */}
            <g>
              {tokenItems.map((it) => {
                const can = it.pi === 0 && canSet.has(it.ti);
                return (
                  <g
                    key={`tok-${it.pi}-${it.ti}`}
                    className={`${styles.tok} ${can ? styles.tokCan : ""}`}
                    role="button"
                    tabIndex={can ? 0 : undefined}
                    aria-label={`${cap1(COLORS[it.color])} token ${it.ti + 1}`}
                    style={{
                      transform: `translate(${it.x}px, ${it.y}px) scale(${it.s})`,
                    }}
                    onClick={() => handlePickToken(it.pi, it.ti)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handlePickToken(it.pi, it.ti);
                      }
                    }}
                  >
                    <circle className={styles.tokRing} r={0.53} />
                    <circle
                      className={styles.tokBody}
                      r={0.38}
                      fill={COLOR_HEX[it.color]}
                    />
                    <circle className={styles.tokHi} cx={-0.1} cy={-0.1} r={0.15} />
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        <aside className="flex flex-col gap-3.5 min-w-0">
          <div
            className="bg-[#F2F4FF] border border-[#EEF0FF] text-[#1D1348] rounded-xl px-3.5 py-3 text-sm font-semibold min-h-[50px] flex items-center"
            role="status"
            aria-live="polite"
          >
            {snap.msg}
          </div>

          <div className="flex items-center gap-3.5">
            <button
              type="button"
              disabled={!canRoll}
              aria-label="Roll the dice"
              onClick={handleRollClick}
              className={`${styles.die} ${!snap.roll ? styles.dieIdle : ""}`}
              style={
                { "--die-c": COLOR_HEX[activeColor] } as React.CSSProperties
              }
            >
              {Array.from({ length: 9 }, (_, i) => (
                <i
                  key={i}
                  className={`${styles.diePip} ${
                    PIPS[dieValue].includes(i) ? styles.diePipOn : ""
                  }`}
                />
              ))}
            </button>
            <div className="text-[13px] text-[#64748B]">
              {canRoll
                ? "Tap the die to roll"
                : snap.phase === "pick" && !breakOver
                ? "Tap a glowing token"
                : ""}
            </div>
          </div>

          <ul className="list-none m-0 p-0 grid gap-1.5">
            {snap.colors.map((col, pi) => {
              const home = snap.tokens[pi].filter((p) => p === 56).length;
              const name =
                pi === 0
                  ? "You"
                  : snap.colors.length === 2
                  ? "Computer"
                  : `Computer ${cap1(COLORS[col])}`;
              const active = snap.turn === pi && snap.phase !== "over";
              return (
                <li
                  key={`${col}-${pi}`}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[10px] border text-[13.5px] ${
                    active
                      ? "bg-[#F2F4FF] border-[#5160E7]"
                      : "bg-white border-[#ECEBF0]"
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ background: COLOR_HEX[col] }}
                  />
                  <span className="font-semibold text-[#101828] flex-1 min-w-0 truncate">
                    {name}
                  </span>
                  <span className="text-[#64748B] tabular-nums text-xs font-medium">
                    {home}/4 home
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              isDisabled={breakOver}
              onPress={() => startGame(snap.n)}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-5 h-9 text-[13px] font-semibold"
            >
              New game
            </Button>
          </div>

          <details className="text-[13px] text-[#475467]">
            <summary className="cursor-pointer font-semibold text-[#101828]">
              How to play
            </summary>
            <ul className="mt-2 pl-4 list-disc grid gap-1.5 leading-relaxed">
              <li>Roll a 6 to bring a token out of base.</li>
              <li>
                Land on a rival token to send it back to base. Stars and start
                squares are safe, and two tokens together can&apos;t be captured.
              </li>
              <li>
                A 6, a capture or getting a token home gives another roll. Three
                sixes in a row lose your turn.
              </li>
              <li>
                Move all four tokens up your colored lane and roll the exact
                number to get home.
              </li>
            </ul>
          </details>
        </aside>
      </div>
    </div>
  );
}

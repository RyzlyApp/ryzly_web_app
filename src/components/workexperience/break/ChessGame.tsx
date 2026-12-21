"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@heroui/react";
import {
  ChessDifficulty,
  ChessEngine,
  ChessGameStatus,
  ChessMove,
  ChessState,
  PieceType,
  PromoPiece,
} from "./engines/chessEngine";
import styles from "./breakGames.module.css";

interface ChessGameProps {
  breakOver: boolean;
}

interface ChessMoveRecord {
  m: ChessMove;
  san: string;
  cap: string;
}

interface ChessGameState {
  id: number;
  mode: ChessDifficulty;
  states: ChessState[];
  moves: ChessMoveRecord[];
  sel: number;
  busy: boolean;
  promo: ChessMove[] | null;
  legal: ChessMove[];
  st: ChessGameStatus;
  checkSq: number;
}

const FILES = "abcdefgh";
const GLYPHS: Record<PieceType, string> = {
  k: "♚",
  q: "♛",
  r: "♜",
  b: "♝",
  n: "♞",
  p: "♟",
};
const NAMES: Record<PieceType, string> = {
  k: "king",
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
  p: "pawn",
};

const MODES: ReadonlyArray<{ mode: ChessDifficulty; label: string }> = [
  { mode: 1, label: "Easy" },
  { mode: 2, label: "Medium" },
  { mode: 3, label: "Hard" },
  { mode: 0, label: "2 players" },
];

const PROMO_CHOICES: readonly PromoPiece[] = ["q", "r", "b", "n"];

function buildDerivedState(
  id: number,
  mode: ChessDifficulty,
  states: ChessState[],
  moves: ChessMoveRecord[],
  sel = -1,
  busy = false,
  promo: ChessMove[] | null = null
): ChessGameState {
  const s = states[states.length - 1];
  const legalMoves = ChessEngine.legal(s);
  const st = ChessEngine.status(s, states.map(ChessEngine.key));
  const checkSq = ChessEngine.inCheck(s)
    ? s.b.indexOf(s.turn === "w" ? "K" : "k")
    : -1;
  return {
    id,
    mode,
    states,
    moves,
    sel,
    busy,
    promo,
    legal: legalMoves,
    st,
    checkSq,
  };
}

export default function ChessGame({ breakOver }: ChessGameProps) {
  const uidRef = useRef(1);
  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moveListRef = useRef<HTMLOListElement | null>(null);
  const breakOverRef = useRef(breakOver);

  const [game, setGame] = useState<ChessGameState>(() =>
    buildDerivedState(1, 2, [ChessEngine.initial()], [])
  );

  useEffect(() => {
    breakOverRef.current = breakOver;
    if (breakOver && aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, [breakOver]);

  useEffect(() => {
    return () => {
      if (aiTimerRef.current) {
        clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const el = moveListRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [game.moves.length]);

  const current = game.states[game.states.length - 1];

  // Schedule computer reply whenever it's black's turn in AI mode
  useEffect(() => {
    if (breakOver || game.st.over || game.mode === 0 || current.turn !== "b") {
      return;
    }
    const gameId = game.id;
    const mode = game.mode;
    const snapshot = current;
    const legalNow = game.legal;

    setGame((prev) =>
      prev.id === gameId && !prev.busy ? { ...prev, busy: true } : prev
    );

    const timer = setTimeout(() => {
      aiTimerRef.current = null;
      if (breakOverRef.current) return;
      const move = ChessEngine.bestMove(snapshot, mode);
      setGame((prev) => {
        if (prev.id !== gameId || breakOverRef.current) return prev;
        if (!move) return { ...prev, busy: false };
        const text = ChessEngine.san(snapshot, move, legalNow);
        const nextBoard = ChessEngine.apply(snapshot, move);
        const nextStates = [...prev.states, nextBoard];
        const nextMoves = [...prev.moves, { m: move, san: text, cap: nextBoard.cap }];
        return buildDerivedState(prev.id, prev.mode, nextStates, nextMoves, -1, false, null);
      });
    }, 450);

    aiTimerRef.current = timer;
    return () => {
      clearTimeout(timer);
      if (aiTimerRef.current === timer) aiTimerRef.current = null;
    };
  }, [breakOver, current, game.id, game.legal, game.mode, game.st.over]);

  const startNewGame = useCallback((mode: ChessDifficulty) => {
    if (breakOverRef.current) return;
    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    const id = ++uidRef.current;
    setGame(buildDerivedState(id, mode, [ChessEngine.initial()], []));
  }, []);

  const commitMove = useCallback((m: ChessMove) => {
    if (breakOverRef.current) return;
    setGame((prev) => {
      const s = prev.states[prev.states.length - 1];
      const text = ChessEngine.san(s, m, prev.legal);
      const nextBoard = ChessEngine.apply(s, m);
      const nextStates = [...prev.states, nextBoard];
      const nextMoves = [...prev.moves, { m, san: text, cap: nextBoard.cap }];
      return buildDerivedState(prev.id, prev.mode, nextStates, nextMoves, -1, false, null);
    });
  }, []);

  const isHumanTurn =
    !breakOver &&
    !game.st.over &&
    !game.busy &&
    !game.promo &&
    (game.mode === 0 || current.turn === "w");

  const handleSquareClick = (i: number) => {
    if (!isHumanTurn) return;
    const p = current.b[i];
    if (game.sel >= 0) {
      const candidates = game.legal.filter(
        (m) => m.from === game.sel && m.to === i
      );
      if (candidates.length) {
        if (candidates[0].promo) {
          setGame((prev) => ({ ...prev, promo: candidates }));
          return;
        }
        commitMove(candidates[0]);
        return;
      }
    }
    const nextSel =
      p && ChessEngine.colorOf(p) === current.turn && i !== game.sel ? i : -1;
    setGame((prev) => ({ ...prev, sel: nextSel }));
  };

  const handlePromoPick = (choice: PromoPiece | "cancel") => {
    if (breakOver || !game.promo) return;
    if (choice === "cancel") {
      setGame((prev) => ({ ...prev, promo: null, sel: -1 }));
      return;
    }
    const move = game.promo.find((m) => m.promo === choice);
    if (move) commitMove(move);
  };

  const handleUndo = () => {
    if (breakOver || game.busy || game.promo || game.moves.length === 0) return;
    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    const id = ++uidRef.current;
    setGame((prev) => {
      const nextStates = prev.states.slice(0, -1);
      const nextMoves = prev.moves.slice(0, -1);
      if (
        prev.mode > 0 &&
        nextStates[nextStates.length - 1].turn === "b" &&
        nextMoves.length > 0
      ) {
        nextStates.pop();
        nextMoves.pop();
      }
      return buildDerivedState(id, prev.mode, nextStates, nextMoves, -1, false, null);
    });
  };

  const lastMove = game.moves.length
    ? game.moves[game.moves.length - 1].m
    : null;

  const { takenByWhite, takenByBlack } = useMemo(() => {
    const byVal = (a: string, b: string) =>
      ChessEngine.VAL[b.toLowerCase() as PieceType] -
      ChessEngine.VAL[a.toLowerCase() as PieceType];
    return {
      takenByWhite: game.moves
        .map((m) => m.cap)
        .filter((x) => x && !ChessEngine.isW(x))
        .sort(byVal),
      takenByBlack: game.moves
        .map((m) => m.cap)
        .filter((x) => x && ChessEngine.isW(x))
        .sort(byVal),
    };
  }, [game.moves]);

  const movePairs = useMemo(() => {
    const rows: { num: number; white: string; black: string }[] = [];
    for (let i = 0; i < game.moves.length; i += 2) {
      rows.push({
        num: i / 2 + 1,
        white: game.moves[i].san,
        black: game.moves[i + 1]?.san ?? "",
      });
    }
    return rows;
  }, [game.moves]);

  const statusText = useMemo(() => {
    const vs = game.mode > 0;
    const st = game.st;
    if (st.over) {
      if (st.kind === "checkmate") {
        if (vs) {
          return st.winner === "w"
            ? "Checkmate. You win!"
            : "Checkmate. The computer wins.";
        }
        return `Checkmate. ${st.winner === "w" ? "White" : "Black"} wins.`;
      }
      const drawMap: Record<
        "stalemate" | "material" | "fifty" | "repetition",
        string
      > = {
        stalemate: "Stalemate. The game is a draw.",
        material: "Draw. Neither side can checkmate.",
        fifty: "Draw by the fifty-move rule.",
        repetition: "Draw by repetition.",
      };
      return drawMap[st.kind];
    }
    if (game.promo) return "Choose a piece for your pawn.";
    const chk = game.checkSq >= 0 ? " Check!" : "";
    if (vs) {
      return current.turn === "w"
        ? `Your move.${chk}`
        : "The computer is thinking…";
    }
    return `${current.turn === "w" ? "White" : "Black"} to move.${chk}`;
  }, [current.turn, game.checkSq, game.mode, game.promo, game.st]);

  const vsComputer = game.mode > 0;
  const canUndo =
    !breakOver && !game.busy && !game.promo && game.moves.length > 0;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3 mb-5">
        <div>
          <h3 className="text-lg font-bold text-[#1D1348] leading-snug">
            Chess
          </h3>
          <p className="text-[13px] text-[#475467]">
            Think a few moves ahead, or just move a piece and breathe.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap gap-0.5 bg-[#F8F9FC] border border-[#ECEBF0] rounded-xl p-1"
          role="group"
          aria-label="Opponent"
        >
          {MODES.map(({ mode, label }) => {
            const active = game.mode === mode;
            return (
              <button
                key={mode}
                type="button"
                disabled={breakOver}
                aria-pressed={active}
                onClick={() => startNewGame(mode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? "bg-white text-[#5160E7] font-semibold shadow-xs"
                    : "text-[#64748B] hover:text-[#101828]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div className="relative w-full max-w-[580px] mx-auto">
          <div className={styles.chessBoard}>
            {Array.from({ length: 64 }, (_, i) => {
              const r = i >> 3;
              const c = i & 7;
              const p = current.b[i];
              const isLast =
                lastMove !== null && (i === lastMove.from || i === lastMove.to);
              const sqClasses = [
                styles.sq,
                (r + c) % 2 ? styles.sqDark : styles.sqLight,
                i === game.sel ? styles.sqSel : "",
                isLast ? styles.sqLast : "",
                i === game.checkSq ? styles.sqChk : "",
              ]
                .filter(Boolean)
                .join(" ");

              const pieceType = p ? (p.toLowerCase() as PieceType) : null;
              const label = `${ChessEngine.sqName(i)}${
                pieceType
                  ? `, ${ChessEngine.isW(p) ? "white" : "black"} ${NAMES[pieceType]}`
                  : ", empty"
              }`;

              return (
                <button
                  key={i}
                  type="button"
                  disabled={breakOver}
                  className={sqClasses}
                  aria-label={label}
                  onClick={() => handleSquareClick(i)}
                >
                  {c === 0 && <i className={styles.rk}>{8 - r}</i>}
                  {r === 7 && <i className={styles.fl}>{FILES[c]}</i>}
                  {pieceType && (
                    <span
                      className={`${styles.pc} ${
                        ChessEngine.isW(p) ? styles.pcWhite : styles.pcBlack
                      }`}
                    >
                      {GLYPHS[pieceType]}
                      {"\uFE0E"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Pawn promotion overlay */}
          {game.promo && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#1D1348]/45 rounded-xl z-10 p-3">
              <div className="bg-white rounded-2xl p-4 flex flex-col items-center gap-3 shadow-lg border border-[#ECEBF0]">
                <p className="text-sm font-semibold text-[#1D1348] m-0">
                  Promote pawn to
                </p>
                <div className="flex gap-2">
                  {PROMO_CHOICES.map((k) => (
                    <button
                      key={k}
                      type="button"
                      disabled={breakOver}
                      aria-label={NAMES[k]}
                      onClick={() => handlePromoPick(k)}
                      className="w-14 h-14 rounded-xl border-[1.5px] border-[#ECEBF0] hover:border-[#5160E7] bg-[#EDEFFB] grid place-items-center cursor-pointer transition-colors"
                    >
                      <span
                        className={`${styles.pc} ${
                          current.turn === "w" ? styles.pcWhite : styles.pcBlack
                        }`}
                        style={{ fontSize: 38 }}
                      >
                        {GLYPHS[k]}
                        {"\uFE0E"}
                      </span>
                    </button>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="bordered"
                  size="sm"
                  onPress={() => handlePromoPick("cancel")}
                  className="border-[#ECEBF0] text-[#101828] rounded-full px-4 font-semibold"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-3.5 min-w-0">
          <div
            className="bg-[#F2F4FF] border border-[#EEF0FF] text-[#1D1348] rounded-xl px-3.5 py-3 text-sm font-semibold min-h-[50px] flex items-center"
            role="status"
            aria-live="polite"
          >
            {statusText}
          </div>

          <div className="flex items-center justify-between gap-2.5 text-xs text-[#64748B] min-h-[30px]">
            <span>{vsComputer ? "You captured" : "White captured"}</span>
            <div className="flex flex-wrap justify-end text-xl leading-none">
              {takenByWhite.length ? (
                takenByWhite.map((p, idx) => (
                  <span key={`${p}-${idx}`} className={styles.captBlack}>
                    {GLYPHS[p.toLowerCase() as PieceType]}
                    {"\uFE0E"}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#64748B]">nothing yet</span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2.5 text-xs text-[#64748B] min-h-[30px]">
            <span>{vsComputer ? "Computer captured" : "Black captured"}</span>
            <div className="flex flex-wrap justify-end text-xl leading-none">
              {takenByBlack.length ? (
                takenByBlack.map((p, idx) => (
                  <span key={`${p}-${idx}`} className={styles.captWhite}>
                    {GLYPHS[p.toLowerCase() as PieceType]}
                    {"\uFE0E"}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#64748B]">nothing yet</span>
              )}
            </div>
          </div>

          <ol
            ref={moveListRef}
            aria-label="Move list"
            className="list-none m-0 p-0 max-h-[200px] overflow-auto border border-[#ECEBF0] rounded-xl text-[13px] tabular-nums bg-white"
          >
            {movePairs.length === 0 ? (
              <li className="px-3 py-2.5 text-[#64748B]">
                Moves will appear here.
              </li>
            ) : (
              movePairs.map((row, idx) => (
                <li
                  key={row.num}
                  className={`grid grid-cols-[36px_1fr_1fr] px-3 py-1.5 ${
                    idx % 2 === 1 ? "bg-[#F8F9FC]" : "bg-white"
                  }`}
                >
                  <span className="text-[#64748B]">{row.num}.</span>
                  <span className="text-[#101828] font-medium">{row.white}</span>
                  <span className="text-[#101828] font-medium">{row.black}</span>
                </li>
              ))
            )}
          </ol>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              isDisabled={breakOver}
              onPress={() => startNewGame(game.mode)}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-5 h-9 text-[13px] font-semibold"
            >
              New game
            </Button>
            <Button
              type="button"
              variant="bordered"
              isDisabled={!canUndo}
              onPress={handleUndo}
              className="border-[#ECEBF0] bg-white hover:border-[#5160E7] text-[#101828] rounded-full px-5 h-9 text-[13px] font-semibold"
            >
              Undo
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import LudoGame from "./LudoGame";
import WhotGame from "./WhotGame";
import ChessGame from "./ChessGame";
import BreakOverModal from "./BreakOverModal";
import styles from "./breakGames.module.css";

interface WorkExperienceBreakProps {
  workexperienceId?: string;
}

type BreakGameId = "ludo" | "whot" | "chess";

const GAMES: readonly BreakGameId[] = ["ludo", "whot", "chess"];
// The break is 30 minutes, counted from when the tab opens. Switching or restarting games never resets it.
const BREAK_SECONDS = 30 * 60;
const LOW_TIME_SECONDS = 60;

const isGameId = (value: string): value is BreakGameId =>
  (GAMES as readonly string[]).includes(value);

const formatSeconds = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

export default function WorkExperienceBreak({
  workexperienceId,
}: WorkExperienceBreakProps) {
  const router = useRouter();
  const [activeGame, setActiveGame] = useState<BreakGameId>("ludo");
  const [secondsLeft, setSecondsLeft] = useState<number>(BREAK_SECONDS);
  const [breakOver, setBreakOver] = useState<boolean>(false);
  const startTimeRef = useRef<number>(Date.now());

  // Sync optional URL hash (#ludo, #whot, #chess)
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.slice(1);
      if (isGameId(hash)) {
        setActiveGame(hash);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  // Continuous 30-minute countdown timer
  useEffect(() => {
    const tick = () => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const left = Math.max(0, BREAK_SECONDS - elapsed);
      setSecondsLeft(left);
      if (left === 0) {
        setBreakOver(true);
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, []);

  const handleSelectGame = useCallback((game: BreakGameId) => {
    setActiveGame(game);
    try {
      window.history.replaceState(null, "", `#${game}`);
    } catch {
      // hash update is optional
    }
  }, []);

  const handleBackToWork = useCallback(() => {
    try {
      document.dispatchEvent(new CustomEvent("ryzly:break-ended"));
    } catch {
      // listener error must not block routing
    }
    const target = workexperienceId
      ? `/dashboard/workexperience/${workexperienceId}/work`
      : "/dashboard/workexperience";
    router.push(target);
  }, [router, workexperienceId]);

  const isLow = secondsLeft <= LOW_TIME_SECONDS;
  const barPercent = (secondsLeft / BREAK_SECONDS) * 100;

  return (
    <div
      className={`${styles.scope} w-full max-w-[1080px] mx-auto flex flex-col gap-5 font-inter`}
    >
      {/* Intro & 30-Minute Break Timer */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-[26px] font-bold text-[#1D1348] tracking-tight">
            Take a Break
          </h1>
          <p className="text-xs sm:text-sm text-[#475467] max-w-[54ch]">
            You get 30 minutes. Pick a game, play, then head back to work when
            the timer runs out.
          </p>
        </div>

        <div
          role="timer"
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] border transition-colors ${
            isLow
              ? "bg-[#FFFBEB] border-[#F59E0B] text-[#475467]"
              : "bg-white border-[#ECEBF0] text-[#64748B]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full ${
              isLow ? "bg-[#F59E0B]" : "bg-[#10B981]"
            }`}
          />
          <span>Break ends in</span>
          <strong
            className={`font-semibold tabular-nums ${
              isLow ? "text-[#F59E0B]" : "text-[#0F172A]"
            }`}
          >
            {formatSeconds(secondsLeft)}
          </strong>
          <span
            aria-hidden="true"
            className={`w-16 h-1.5 rounded-full overflow-hidden ${
              isLow ? "bg-[#FEF3C7]" : "bg-[#ECEBF0]"
            }`}
          >
            <span
              className={`block h-full rounded-full transition-[width] duration-200 ease-linear ${
                isLow ? "bg-[#F59E0B]" : "bg-[#10B981]"
              }`}
              style={{ width: `${barPercent}%` }}
            />
          </span>
        </div>
      </section>

      {/* 3-Game Picker */}
      <div
        className="grid grid-cols-3 gap-2 sm:gap-3"
        role="group"
        aria-label="Choose a game"
      >
        <button
          type="button"
          disabled={breakOver}
          aria-pressed={activeGame === "ludo"}
          onClick={() => handleSelectGame("ludo")}
          className={`flex flex-col sm:flex-row items-center sm:text-left text-center gap-2 sm:gap-3.5 rounded-2xl border-[1.5px] px-2 py-3 sm:px-4 sm:py-3.5 transition-colors cursor-pointer min-w-0 shadow-xs disabled:opacity-60 disabled:cursor-not-allowed ${
            activeGame === "ludo"
              ? "border-[#5160E7] bg-[#F2F4FF]"
              : "border-[#ECEBF0] bg-white hover:border-[#5160E7]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-12 h-12 shrink-0 rounded-xl grid place-items-center ${
              activeGame === "ludo" ? "bg-white" : "bg-[#F2F4FF]"
            }`}
          >
            <svg viewBox="0 0 30 30" className="w-[30px] h-[30px]">
              <circle cx="8" cy="8" r="5.5" fill="#E5534B" />
              <circle cx="22" cy="8" r="5.5" fill="#2FA66A" />
              <circle cx="8" cy="22" r="5.5" fill="#3E7BE0" />
              <circle cx="22" cy="22" r="5.5" fill="#F2B21C" />
            </svg>
          </span>
          <span className="flex flex-col min-w-0">
            <strong className="text-[15px] font-semibold text-[#101828]">
              Ludo
            </strong>
            <small className="hidden sm:block text-xs text-[#64748B]">
              Race four tokens home
            </small>
          </span>
        </button>

        <button
          type="button"
          disabled={breakOver}
          aria-pressed={activeGame === "whot"}
          onClick={() => handleSelectGame("whot")}
          className={`flex flex-col sm:flex-row items-center sm:text-left text-center gap-2 sm:gap-3.5 rounded-2xl border-[1.5px] px-2 py-3 sm:px-4 sm:py-3.5 transition-colors cursor-pointer min-w-0 shadow-xs disabled:opacity-60 disabled:cursor-not-allowed ${
            activeGame === "whot"
              ? "border-[#5160E7] bg-[#F2F4FF]"
              : "border-[#ECEBF0] bg-white hover:border-[#5160E7]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-12 h-12 shrink-0 rounded-xl grid place-items-center ${
              activeGame === "whot" ? "bg-white" : "bg-[#F2F4FF]"
            }`}
          >
            <svg viewBox="0 0 30 30" className="w-[30px] h-[30px]">
              <rect
                x="6"
                y="2"
                width="18"
                height="26"
                rx="3.5"
                fill="#FFFFFF"
                stroke="#8F96E3"
                strokeWidth="1.5"
              />
              <path
                d="m15 8 1.9 4.5 4.8.4-3.7 3.1 1.1 4.7L15 18.2l-4.1 2.5 1.1-4.7-3.7-3.1 4.8-.4z"
                fill="#8B5CF6"
              />
            </svg>
          </span>
          <span className="flex flex-col min-w-0">
            <strong className="text-[15px] font-semibold text-[#101828]">
              Whot
            </strong>
            <small className="hidden sm:block text-xs text-[#64748B]">
              Empty your hand first
            </small>
          </span>
        </button>

        <button
          type="button"
          disabled={breakOver}
          aria-pressed={activeGame === "chess"}
          onClick={() => handleSelectGame("chess")}
          className={`flex flex-col sm:flex-row items-center sm:text-left text-center gap-2 sm:gap-3.5 rounded-2xl border-[1.5px] px-2 py-3 sm:px-4 sm:py-3.5 transition-colors cursor-pointer min-w-0 shadow-xs disabled:opacity-60 disabled:cursor-not-allowed ${
            activeGame === "chess"
              ? "border-[#5160E7] bg-[#F2F4FF]"
              : "border-[#ECEBF0] bg-white hover:border-[#5160E7]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-12 h-12 shrink-0 rounded-xl grid place-items-center ${
              activeGame === "chess" ? "bg-white" : "bg-[#F2F4FF]"
            }`}
          >
            <span className="text-[30px] leading-none text-[#5160E7]">
              {"♞\uFE0E"}
            </span>
          </span>
          <span className="flex flex-col min-w-0">
            <strong className="text-[15px] font-semibold text-[#101828]">
              Chess
            </strong>
            <small className="hidden sm:block text-xs text-[#64748B]">
              Play the computer or a friend
            </small>
          </span>
        </button>
      </div>

      {/* Game Containers — kept mounted while hidden so switching games preserves state */}
      <section
        aria-label="Ludo"
        hidden={activeGame !== "ludo"}
        className="bg-white border border-[#ECEBF0] rounded-[20px] p-3.5 sm:p-5 shadow-xs"
      >
        <LudoGame breakOver={breakOver} />
      </section>

      <section
        aria-label="Whot"
        hidden={activeGame !== "whot"}
        className="bg-white border border-[#ECEBF0] rounded-[20px] p-3.5 sm:p-5 shadow-xs"
      >
        <WhotGame breakOver={breakOver} />
      </section>

      <section
        aria-label="Chess"
        hidden={activeGame !== "chess"}
        className="bg-white border border-[#ECEBF0] rounded-[20px] p-3.5 sm:p-5 shadow-xs"
      >
        <ChessGame breakOver={breakOver} />
      </section>

      {/* Non-dismissable modal when 30-minute break expires */}
      <BreakOverModal isOpen={breakOver} onBackToWork={handleBackToWork} />
    </div>
  );
}

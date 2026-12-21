"use client";

import React, { useState, useRef, useEffect, useId } from "react";
import WaveSurfer from "wavesurfer.js";
import { RiPlayFill, RiPauseFill, RiDeleteBinLine } from "react-icons/ri";
import { formatAudioDuration } from "@/hook/useVoiceRecorder";

interface StandupAudioPlayerProps {
  src?: string | null;
  duration?: string;
  peaks?: number[];
  onDelete?: () => void;
  className?: string;
}

const AUDIO_PLAY_EVENT = "ryzly:standup-audio-play";

const FALLBACK_PEAKS = [
  0.35, 0.58, 0.82, 0.45, 0.68, 0.92, 0.52, 0.74, 0.3, 0.6, 0.9, 0.48, 0.7,
  0.84, 0.38, 0.55, 0.76, 0.62, 0.4, 0.82, 0.56, 0.72, 0.44, 0.64,
  0.5, 0.78, 0.42, 0.88, 0.6, 0.36, 0.7, 0.48,
];

const parseDurationSeconds = (durationStr?: string): number | null => {
  if (!durationStr) return null;
  const parts = durationStr.split(":").map((part) => Number(part));
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 2) {
    const total = parts[0] * 60 + parts[1];
    return total > 0 ? total : null;
  }
  return null;
};

export default function StandupAudioPlayer({
  src,
  duration,
  peaks,
  onDelete,
  className = "",
}: StandupAudioPlayerProps) {
  const playerId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);

  // Pause this player if another StandupAudioPlayer starts playing
  useEffect(() => {
    const handleOtherPlay = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      if (customEvent.detail !== playerId && wavesurferRef.current) {
        wavesurferRef.current.pause();
      }
    };

    window.addEventListener(AUDIO_PLAY_EVENT, handleOtherPlay);
    return () => {
      window.removeEventListener(AUDIO_PLAY_EVENT, handleOtherPlay);
    };
  }, [playerId]);

  // Mount and manage WaveSurfer lifecycle whenever src or container changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !src) {
      setIsPlaying(false);
      setCurrentTime(0);
      setAudioDuration(0);
      return;
    }

    let isCancelled = false;
    let fallbackAudioEl: HTMLAudioElement | null = null;
    let removeFallbackListeners: (() => void) | null = null;
    let activeWs: WaveSurfer | null = null;

    setIsPlaying(false);
    setCurrentTime(0);
    setAudioDuration(0);

    const parsedFallbackDuration = parseDurationSeconds(duration) || 30;
    const waveOptions = {
      waveColor: "#C7CEFB",
      progressColor: "#5160E7",
      cursorWidth: 0,
      barWidth: 3,
      barGap: 3,
      barRadius: 999,
      barMinHeight: 4,
      height: 28,
      normalize: true,
      dragToSeek: true,
    };

    const bindEvents = (ws: WaveSurfer, allowMediaFallback: boolean) => {
      ws.on("ready", (dur: number) => {
        if (isCancelled) return;
        if (Number.isFinite(dur) && dur > 0) {
          setAudioDuration(dur);
        }
      });

      ws.on("decode", (dur: number) => {
        if (isCancelled) return;
        if (Number.isFinite(dur) && dur > 0) {
          setAudioDuration(dur);
        }
      });

      ws.on("play", () => {
        if (isCancelled) return;
        window.dispatchEvent(
          new CustomEvent(AUDIO_PLAY_EVENT, { detail: playerId })
        );
        setIsPlaying(true);
      });

      ws.on("pause", () => {
        if (isCancelled) return;
        setIsPlaying(false);
      });

      ws.on("timeupdate", (time: number) => {
        if (isCancelled) return;
        setCurrentTime(time);
        const dur = ws.getDuration();
        if (Number.isFinite(dur) && dur > 0) {
          setAudioDuration((prev) => (prev === 0 ? dur : prev));
        }
      });

      ws.on("finish", () => {
        if (isCancelled) return;
        setIsPlaying(false);
        setCurrentTime(0);
      });

      ws.on("error", () => {
        if (isCancelled || !allowMediaFallback) return;

        // Graceful fallback if remote S3 URL restricts fetch() via CORS
        try {
          ws.destroy();
        } catch {
          // Ignore destroy errors during fallback switch
        }
        container.innerHTML = "";

        const audio = document.createElement("audio");
        audio.src = src;
        audio.preload = "metadata";
        fallbackAudioEl = audio;

        const resolvedPeaks =
          peaks && peaks.length > 0 ? peaks : FALLBACK_PEAKS;

        const fallbackWs = WaveSurfer.create({
          container,
          media: audio,
          peaks: [resolvedPeaks],
          duration: parsedFallbackDuration,
          ...waveOptions,
        });

        const syncRealDuration = () => {
          if (isCancelled) return;
          const realDur = audio.duration;
          if (Number.isFinite(realDur) && realDur > 0) {
            setAudioDuration(realDur);
            fallbackWs.setOptions({ duration: realDur });
          }
        };

        audio.addEventListener("loadedmetadata", syncRealDuration);
        audio.addEventListener("durationchange", syncRealDuration);
        removeFallbackListeners = () => {
          audio.removeEventListener("loadedmetadata", syncRealDuration);
          audio.removeEventListener("durationchange", syncRealDuration);
        };

        activeWs = fallbackWs;
        wavesurferRef.current = fallbackWs;
        bindEvents(fallbackWs, false);
      });
    };

    // Decode the actual audio stream directly so WaveSurfer renders true audio bars
    const ws = WaveSurfer.create({
      container,
      url: src,
      ...waveOptions,
    });

    activeWs = ws;
    wavesurferRef.current = ws;
    bindEvents(ws, true);

    return () => {
      isCancelled = true;
      if (removeFallbackListeners) {
        removeFallbackListeners();
        removeFallbackListeners = null;
      }
      if (fallbackAudioEl) {
        fallbackAudioEl.pause();
        fallbackAudioEl.src = "";
        fallbackAudioEl = null;
      }
      if (activeWs) {
        try {
          activeWs.destroy();
        } catch {
          // Ignore AbortError on React StrictMode cleanup
        }
        activeWs = null;
      }
      wavesurferRef.current = null;
    };
  }, [src, peaks, duration, playerId]);

  const togglePlayback = () => {
    const ws = wavesurferRef.current;
    if (!src || !ws) {
      setIsPlaying((prev) => !prev);
      return;
    }

    ws.playPause().catch(() => {
      setIsPlaying(false);
    });
  };

  const displayTime =
    src && (isPlaying || currentTime > 0)
      ? formatAudioDuration(currentTime)
      : src && audioDuration > 0 && Number.isFinite(audioDuration)
      ? formatAudioDuration(audioDuration)
      : duration || (src ? "0:00" : "0:42");

  return (
    <div
      className={`bg-[#F2F4FF] rounded-2xl p-3 sm:p-3.5 flex items-center justify-between gap-3 transition-all ${className}`}
    >
      <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
        {/* Circular Play / Pause Button */}
        <button
          type="button"
          onClick={togglePlayback}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#5160E7] text-white flex items-center justify-center shrink-0 hover:bg-[#5160E7]/90 transition-transform active:scale-95 shadow-xs cursor-pointer"
          aria-label={isPlaying ? "Pause audio" : "Play audio"}
        >
          {isPlaying ? (
            <RiPauseFill size={18} className="translate-x-0" />
          ) : (
            <RiPlayFill size={18} className="translate-x-0.5" />
          )}
        </button>

        {/* WaveSurfer Waveform Container */}
        {src ? (
          <div
            ref={containerRef}
            className="flex-1 min-w-0 w-full min-h-[28px] cursor-pointer"
            aria-label="Audio waveform"
          />
        ) : (
          <div
            className="flex items-center gap-1 sm:gap-1.5 h-7 overflow-hidden"
            aria-label="Audio waveform"
          >
            {FALLBACK_PEAKS.map((p, i) => (
              <span
                key={i}
                style={{ height: `${Math.round(8 + p * 18)}px` }}
                className="w-1 rounded-full bg-[#5160E7]"
              />
            ))}
          </div>
        )}
      </div>

      {/* Right: Timestamp & Optional Delete Button */}
      <div className="flex items-center gap-3 shrink-0">
        <span className="text-xs sm:text-sm font-medium text-[#3A3A3C] tabular-nums">
          {displayTime}
        </span>

        {onDelete && (
          <button
            type="button"
            onClick={() => {
              wavesurferRef.current?.pause();
              setIsPlaying(false);
              onDelete();
            }}
            className="p-1 text-[#F04438] hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            title="Delete recording"
            aria-label="Delete recording"
          >
            <RiDeleteBinLine size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

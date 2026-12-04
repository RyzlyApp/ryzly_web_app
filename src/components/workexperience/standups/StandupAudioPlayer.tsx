"use client";

import React, { useState, useRef, useEffect, useId } from "react";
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

const FALLBACK_WAVEFORM_HEIGHTS = [
  12, 18, 24, 14, 20, 26, 16, 22, 10, 18, 26, 14, 20, 24, 12, 16, 22, 18, 12,
  24, 16, 22,
];

export default function StandupAudioPlayer({
  src,
  duration = "0:42",
  peaks,
  onDelete,
  className = "",
}: StandupAudioPlayerProps) {
  const playerId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);

  const waveformHeights =
    peaks && peaks.length > 0
      ? peaks.map((p) => Math.round(8 + Math.min(1, Math.max(0.15, p)) * 18))
      : FALLBACK_WAVEFORM_HEIGHTS;

  // Pause this player if another StandupAudioPlayer starts playing
  useEffect(() => {
    const handleOtherPlay = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      if (customEvent.detail !== playerId && audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    };

    window.addEventListener(AUDIO_PLAY_EVENT, handleOtherPlay);
    return () => {
      window.removeEventListener(AUDIO_PLAY_EVENT, handleOtherPlay);
    };
  }, [playerId]);

  // Reset state whenever src changes & clean up audio on unmount
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setAudioDuration(0);

    const audio = audioRef.current;
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, [src]);

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!src || !audio) {
      // Backwards-compatible fallback when rendered without a real audio src
      setIsPlaying((prev) => !prev);
      return;
    }

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    window.dispatchEvent(new CustomEvent(AUDIO_PLAY_EVENT, { detail: playerId }));
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleSeek = (barIndex: number) => {
    const audio = audioRef.current;
    if (!src || !audio || !audioDuration || !Number.isFinite(audioDuration)) {
      return;
    }
    const ratio = barIndex / waveformHeights.length;
    const targetTime = ratio * audioDuration;
    audio.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  const progressRatio =
    audioDuration > 0 && Number.isFinite(audioDuration)
      ? Math.min(1, currentTime / audioDuration)
      : 0;

  const displayTime =
    src && (isPlaying || currentTime > 0)
      ? formatAudioDuration(currentTime)
      : src && audioDuration > 0 && Number.isFinite(audioDuration)
      ? formatAudioDuration(audioDuration)
      : duration;

  return (
    <div
      className={`bg-[#F2F4FF] rounded-2xl p-3 sm:p-3.5 flex items-center justify-between transition-all ${className}`}
    >
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              setAudioDuration(dur);
            }
          }}
          onTimeUpdate={(e) => {
            setCurrentTime(e.currentTarget.currentTime);
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0 && audioDuration === 0) {
              setAudioDuration(dur);
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
          onPause={() => setIsPlaying(false)}
        />
      )}

      <div className="flex items-center gap-3 sm:gap-4 overflow-hidden">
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

        {/* Interactive Waveform Bars */}
        <div
          className="flex items-center gap-1 sm:gap-1.5 h-7 overflow-hidden"
          role="group"
          aria-label="Audio waveform"
        >
          {waveformHeights.map((h, i) => {
            const barRatio = (i + 1) / waveformHeights.length;
            const hasStarted = Boolean(src) && (isPlaying || currentTime > 0);
            const isPlayed = !hasStarted || barRatio <= progressRatio + 0.04;

            return (
              <button
                key={i}
                type="button"
                onClick={() => handleSeek(i)}
                disabled={!src}
                aria-label={`Seek audio to ${Math.round(
                  (i / waveformHeights.length) * 100
                )}%`}
                style={{ height: `${h}px` }}
                className={`w-1 rounded-full transition-all duration-150 ${
                  src ? "cursor-pointer" : "cursor-default"
                } ${
                  isPlayed
                    ? "bg-[#5160E7]"
                    : "bg-[#5160E7]/30 hover:bg-[#5160E7]/55"
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Right: Timestamp & Optional Delete Button */}
      <div className="flex items-center gap-3 shrink-0 ml-2">
        <span className="text-xs sm:text-sm font-medium text-[#3A3A3C] tabular-nums">
          {displayTime}
        </span>

        {onDelete && (
          <button
            type="button"
            onClick={() => {
              if (audioRef.current) {
                audioRef.current.pause();
              }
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

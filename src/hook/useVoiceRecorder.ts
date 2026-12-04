"use client";

import { useState, useRef, useCallback, useEffect } from "react";

export interface RecordedVoiceNote {
  file: File;
  blobUrl: string;
  durationSeconds: number;
  durationFormatted: string;
  peaks: number[];
}

export type RecorderStatus =
  | "idle"
  | "requesting"
  | "recording"
  | "paused"
  | "error";

interface UseVoiceRecorderOptions {
  maxDurationSeconds?: number;
  barCount?: number;
  playbackBarCount?: number;
}

export function formatAudioDuration(
  totalSeconds: number,
  padMinutes = false
): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  const minStr = padMinutes ? mins.toString().padStart(2, "0") : mins.toString();
  return `${minStr}:${secs.toString().padStart(2, "0")}`;
}

const getSupportedMimeType = (): string => {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return (
    candidates.find((mime) => {
      try {
        return MediaRecorder.isTypeSupported(mime);
      } catch {
        return false;
      }
    }) || ""
  );
};

const getExtensionForMime = (mimeType: string): string => {
  if (mimeType.includes("mp4")) return "m4a";
  if (mimeType.includes("ogg")) return "ogg";
  return "webm";
};

const downsamplePeaks = (samples: number[], targetCount: number): number[] => {
  if (samples.length === 0) {
    return Array.from({ length: targetCount }, (_, i) =>
      Number((0.35 + ((i * 7) % 5) * 0.12).toFixed(2))
    );
  }

  const bucketSize = samples.length / targetCount;
  const result: number[] = [];

  for (let i = 0; i < targetCount; i++) {
    const start = Math.floor(i * bucketSize);
    const end = Math.max(start + 1, Math.floor((i + 1) * bucketSize));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end && j < samples.length; j++) {
      sum += samples[j];
      count++;
    }
    const avg = count > 0 ? sum / count : 0.25;
    result.push(Math.min(1, Math.max(0.18, Number(avg.toFixed(2)))));
  }

  return result;
};

const createIdleLevels = (barCount: number): number[] =>
  Array.from({ length: barCount }, () => 0.18);

export function useVoiceRecorder({
  maxDurationSeconds = 180,
  barCount = 11,
  playbackBarCount = 24,
}: UseVoiceRecorderOptions = {}) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [seconds, setSeconds] = useState<number>(0);
  const [levels, setLevels] = useState<number[]>(() => createIdleLevels(barCount));
  const [error, setError] = useState<string | null>(null);
  const [reachedMaxDuration, setReachedMaxDuration] = useState<boolean>(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const samplesRef = useRef<number[]>([]);
  const secondsRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const mimeTypeRef = useRef<string>("");

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const releaseMediaResources = useCallback(() => {
    stopTimer();
    stopAnimation();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    analyserRef.current = null;
  }, [stopAnimation, stopTimer]);

  const startAnimationLoop = useCallback(() => {
    stopAnimation();

    const tick = (now: number) => {
      const analyser = analyserRef.current;
      if (!analyser) return;

      // Update React bar levels at ~20fps for smooth animation without excess renders
      if (now - lastFrameTimeRef.current >= 50) {
        lastFrameTimeRef.current = now;
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(dataArray);

        // Focus on primary speech frequency bins
        const usableBins = Math.min(44, dataArray.length);
        const step = Math.max(1, Math.floor(usableBins / barCount));
        const nextLevels: number[] = [];
        let overallSum = 0;

        for (let i = 0; i < barCount; i++) {
          let sum = 0;
          let count = 0;
          for (let j = i * step; j < (i + 1) * step && j < usableBins; j++) {
            sum += dataArray[j];
            count++;
          }
          const normalized = count > 0 ? sum / count / 255 : 0;
          const boosted = Math.min(1, Math.max(0.16, normalized * 1.45));
          nextLevels.push(boosted);
          overallSum += boosted;
        }

        setLevels(nextLevels);
        samplesRef.current.push(overallSum / barCount);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [barCount, stopAnimation]);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = setInterval(() => {
      secondsRef.current += 1;
      const next = secondsRef.current;
      setSeconds(next);

      if (next >= maxDurationSeconds) {
        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state === "recording") {
          try {
            recorder.pause();
          } catch {
            // Ignore pause errors on browsers that restrict pause
          }
        }
        stopTimer();
        stopAnimation();
        setReachedMaxDuration(true);
        setStatus("paused");
      }
    }, 1000);
  }, [maxDurationSeconds, stopAnimation, stopTimer]);

  const discardRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder) {
      recorder.onstop = null;
      recorder.ondataavailable = null;
      if (recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // Ignore stop errors during cleanup
        }
      }
      mediaRecorderRef.current = null;
    }

    releaseMediaResources();
    chunksRef.current = [];
    samplesRef.current = [];
    secondsRef.current = 0;
    setSeconds(0);
    setLevels(createIdleLevels(barCount));
    setReachedMaxDuration(false);
    setError(null);
    setStatus("idle");
  }, [barCount, releaseMediaResources]);

  const startRecording = useCallback(async () => {
    discardRecording();
    setError(null);

    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Voice recording is not supported in this browser. Please use a modern browser over HTTPS."
      );
      setStatus("error");
      return;
    }

    setStatus("requesting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioContext = new AudioCtx();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;

      const mimeType = getSupportedMimeType();
      mimeTypeRef.current = mimeType;

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      samplesRef.current = [];
      secondsRef.current = 0;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);

      setSeconds(0);
      setReachedMaxDuration(false);
      setStatus("recording");
      startTimer();
      startAnimationLoop();
    } catch (err) {
      releaseMediaResources();
      const message =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Please allow microphone access in your browser settings and try again."
          : err instanceof DOMException && err.name === "NotFoundError"
          ? "No microphone was found on your device."
          : "Unable to access your microphone. Please check your device settings.";
      setError(message);
      setStatus("error");
    }
  }, [discardRecording, releaseMediaResources, startAnimationLoop, startTimer]);

  const pauseRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== "recording") return;
    try {
      recorder.pause();
      stopTimer();
      stopAnimation();
      setStatus("paused");
    } catch {
      // Some environments do not support pause
    }
  }, [stopAnimation, stopTimer]);

  const resumeRecording = useCallback(() => {
    if (secondsRef.current >= maxDurationSeconds) return;
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== "paused") return;
    try {
      if (audioContextRef.current?.state === "suspended") {
        audioContextRef.current.resume().catch(() => {});
      }
      recorder.resume();
      setStatus("recording");
      startTimer();
      startAnimationLoop();
    } catch {
      // Ignore resume error
    }
  }, [maxDurationSeconds, startAnimationLoop, startTimer]);

  const stopAndSave = useCallback((): Promise<RecordedVoiceNote | null> => {
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state === "inactive") {
        releaseMediaResources();
        setStatus("idle");
        resolve(null);
        return;
      }

      const finalSeconds = Math.max(1, secondsRef.current);
      const collectedSamples = [...samplesRef.current];

      recorder.onstop = () => {
        const finalMimeType =
          recorder.mimeType || mimeTypeRef.current || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMimeType });
        const ext = getExtensionForMime(finalMimeType);
        const file = new File([blob], `standup-blocker-${Date.now()}.${ext}`, {
          type: finalMimeType,
        });
        const blobUrl = URL.createObjectURL(blob);
        const peaks = downsamplePeaks(collectedSamples, playbackBarCount);

        mediaRecorderRef.current = null;
        chunksRef.current = [];
        samplesRef.current = [];
        secondsRef.current = 0;
        releaseMediaResources();
        setSeconds(0);
        setLevels(createIdleLevels(barCount));
        setReachedMaxDuration(false);
        setStatus("idle");

        resolve({
          file,
          blobUrl,
          durationSeconds: finalSeconds,
          durationFormatted: formatAudioDuration(finalSeconds),
          peaks,
        });
      };

      try {
        recorder.stop();
      } catch {
        releaseMediaResources();
        setStatus("idle");
        resolve(null);
      }
    });
  }, [barCount, playbackBarCount, releaseMediaResources]);

  useEffect(() => {
    return () => {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        try {
          recorder.stop();
        } catch {
          // Ignore unmount stop error
        }
      }
      releaseMediaResources();
    };
  }, [releaseMediaResources]);

  return {
    status,
    seconds,
    levels,
    error,
    reachedMaxDuration,
    maxDurationSeconds,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopAndSave,
    discardRecording,
  };
}

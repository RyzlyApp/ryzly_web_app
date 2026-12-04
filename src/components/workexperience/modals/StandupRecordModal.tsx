"use client";

import React, { useEffect, useState } from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  Button,
} from "@heroui/react";
import { RiDeleteBinLine, RiErrorWarningLine } from "react-icons/ri";
import {
  useVoiceRecorder,
  formatAudioDuration,
  RecordedVoiceNote,
} from "@/hook/useVoiceRecorder";

interface StandupRecordModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSaveVoiceNote: (voiceNote: RecordedVoiceNote) => void;
}

export default function StandupRecordModal({
  isOpen,
  onOpenChange,
  onSaveVoiceNote,
}: StandupRecordModalProps) {
  const [isSaving, setIsSaving] = useState(false);

  const {
    status,
    seconds,
    levels,
    error,
    reachedMaxDuration,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopAndSave,
    discardRecording,
  } = useVoiceRecorder({
    maxDurationSeconds: 180,
    barCount: 11,
    playbackBarCount: 24,
  });

  // Start recording automatically when modal opens; clean up on close
  useEffect(() => {
    if (isOpen) {
      startRecording();
    } else {
      discardRecording();
    }
  }, [isOpen, startRecording, discardRecording]);

  const handleModalOpenChange = (open: boolean) => {
    if (!open) {
      discardRecording();
    }
    onOpenChange(open);
  };

  const handleDiscard = () => {
    discardRecording();
    onOpenChange(false);
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    const voiceNote = await stopAndSave();
    setIsSaving(false);

    if (voiceNote) {
      onSaveVoiceNote(voiceNote);
      onOpenChange(false);
    }
  };

  const isPaused = status === "paused";
  const isRequesting = status === "requesting";
  const isError = status === "error";

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={handleModalOpenChange}
      placement="center"
      backdrop="blur"
      size="xl"
      classNames={{
        base: "bg-white rounded-3xl border border-gray-100 shadow-xl font-inter",
        closeButton: "top-5 right-5 text-gray-400 hover:text-gray-700 cursor-pointer",
      }}
    >
      <ModalContent>
        {() => (
          <>
            {/* Header: Title */}
            <ModalHeader className="pb-2">
              <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348] tracking-tight">
                {isError
                  ? "Microphone Unavailable"
                  : isPaused
                  ? "Recording Paused"
                  : isRequesting
                  ? "Connecting Microphone..."
                  : "Recording"}
              </h2>
            </ModalHeader>

            {/* Body: Waveform & Timer & Actions */}
            <ModalBody className="py-4 flex flex-col items-center">
              {isError ? (
                <div className="w-full flex flex-col items-center gap-4 py-4">
                  <div className="w-full p-4 rounded-2xl bg-[#FEF3F2] border border-[#FEE4E2] flex items-start gap-3 text-left">
                    <RiErrorWarningLine
                      size={20}
                      className="text-[#F04438] shrink-0 mt-0.5"
                    />
                    <p className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
                      {error}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <Button
                      type="button"
                      variant="bordered"
                      onPress={handleDiscard}
                      className="border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-xs h-auto min-h-[40px]"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onPress={() => startRecording()}
                      className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-xs h-auto min-h-[40px]"
                    >
                      Try Again
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Live Waveform Visualizer */}
                  <div className="flex items-center justify-center gap-1.5 h-12 w-full my-2">
                    {levels.map((level, idx) => {
                      const heightPx = Math.round(10 + level * 34);
                      return (
                        <span
                          key={idx}
                          style={{ height: `${heightPx}px` }}
                          className={`w-1 sm:w-1.5 rounded-full bg-[#5160E7] transition-[height] duration-75 ${
                            isPaused || isRequesting ? "opacity-60" : "opacity-100"
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* Timer Display */}
                  <div className="text-2xl sm:text-3xl font-bold text-[#5160E7] tracking-wide">
                    {formatAudioDuration(seconds, true)}
                  </div>

                  <p className="text-[11px] sm:text-xs text-[#64748B] mb-6 mt-1">
                    {reachedMaxDuration
                      ? "Maximum recording limit (03:00) reached."
                      : "Maximum duration: 03:00"}
                  </p>

                  {/* Bottom Control Actions */}
                  <div className="w-full flex items-center gap-3 pt-2">
                    {isPaused ? (
                      /* ================= PAUSED STATE ================= */
                      <>
                        {/* Discard / Delete Red Trash Icon */}
                        <button
                          type="button"
                          onClick={handleDiscard}
                          className="p-2.5 text-[#F04438] hover:bg-red-50 rounded-full transition-colors cursor-pointer shrink-0"
                          title="Discard recording"
                          aria-label="Discard recording"
                        >
                          <RiDeleteBinLine size={22} />
                        </button>

                        <div className="flex items-center gap-2.5 sm:gap-3 ml-auto">
                          {/* Continue Recording Button */}
                          {!reachedMaxDuration && (
                            <Button
                              type="button"
                              variant="bordered"
                              onPress={resumeRecording}
                              className="border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
                            >
                              Continue Recording
                            </Button>
                          )}

                          {/* Save and Attach Voice Note Button */}
                          <Button
                            type="button"
                            isLoading={isSaving}
                            onPress={handleSave}
                            className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
                          >
                            Save and Attach Voice Note
                          </Button>
                        </div>
                      </>
                    ) : (
                      /* ================= ACTIVE RECORDING STATE ================= */
                      <div className="w-full flex items-center justify-center gap-2.5 sm:gap-3">
                        {/* Pause Recording Button */}
                        <Button
                          type="button"
                          variant="bordered"
                          isDisabled={isRequesting}
                          onPress={pauseRecording}
                          className="border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
                        >
                          Pause Recording
                        </Button>

                        {/* Save and Attach Voice Note Button */}
                        <Button
                          type="button"
                          isLoading={isSaving}
                          isDisabled={isRequesting}
                          onPress={handleSave}
                          className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
                        >
                          Save and Attach Voice Note
                        </Button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </ModalBody>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}

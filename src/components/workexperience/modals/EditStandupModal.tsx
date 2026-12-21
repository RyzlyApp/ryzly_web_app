"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Select,
  SelectItem,
} from "@heroui/react";
import { addToast } from "@heroui/toast";
import { RiMicLine, RiErrorWarningLine } from "react-icons/ri";
import StandupAudioPlayer from "../standups/StandupAudioPlayer";
import StandupRecordModal from "./StandupRecordModal";
import { RecordedVoiceNote } from "@/hook/useVoiceRecorder";
import {
  useUpdateStandup,
  getStandupStageId,
} from "@/hook/useWorkExperience";
import type {
  IStandup,
  IWorkExperienceStage,
} from "@/helper/model/workExperience";

export interface EditStandupModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  standupId?: string;
  standup: IStandup | null;
  stages: IWorkExperienceStage[];
  currentStageId?: string | null;
}

const extractErrorMessage = (error: unknown): string => {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object") {
    const err = error as {
      message?: string | string[];
      error?: string | { message?: string };
      response?: { data?: { message?: string | string[]; error?: string } };
    };
    const respMsg = err.response?.data?.message ?? err.message;
    if (Array.isArray(respMsg) && respMsg.length > 0) return String(respMsg[0]);
    if (typeof respMsg === "string" && respMsg.trim()) return respMsg;
    if (typeof err.response?.data?.error === "string") {
      return err.response.data.error;
    }
    if (typeof err.error === "string" && err.error.trim()) return err.error;
    if (
      err.error &&
      typeof err.error === "object" &&
      typeof err.error.message === "string"
    ) {
      return err.error.message;
    }
  }
  return "Failed to update standup. Please try again.";
};

export default function EditStandupModal({
  isOpen,
  onOpenChange,
  standupId,
  standup,
  stages,
  currentStageId,
}: EditStandupModalProps) {
  const updateStandupMutation = useUpdateStandup();

  const selectableStages = useMemo(() => {
    const unlockedStages = stages.filter((s) => s.progress !== "LOCKED");
    return unlockedStages.length > 0 ? unlockedStages : stages;
  }, [stages]);

  const fallbackStageId = selectableStages[0]?._id || "";

  const [selectedStageId, setSelectedStageId] = useState("");
  const [previousWork, setPreviousWork] = useState("");
  const [nextWork, setNextWork] = useState("");
  const [isBlocked, setIsBlocked] = useState<"no" | "yes">("no");
  const [existingVoiceUrl, setExistingVoiceUrl] = useState<string>("");
  const [newVoiceNote, setNewVoiceNote] = useState<RecordedVoiceNote | null>(
    null
  );
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && standup) {
      const initialStage =
        getStandupStageId(standup) || currentStageId || fallbackStageId;
      setSelectedStageId(initialStage);
      setPreviousWork(standup.previousWork || "");
      setNextWork(standup.nextWork || "");
      setIsBlocked(standup.hasBlockers ? "yes" : "no");
      setExistingVoiceUrl(standup.blockerVoiceMessage?.url || "");
      setNewVoiceNote(null);
      setValidationError(null);
    }
  }, [isOpen, standup, currentStageId, fallbackStageId]);

  useEffect(() => {
    const currentUrl = newVoiceNote?.blobUrl;
    return () => {
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [newVoiceNote?.blobUrl]);

  const handleSave = async () => {
    const targetStandupId = standupId || standup?._id || "";
    if (!targetStandupId) return;
    setValidationError(null);

    const trimmedPrevious = previousWork.trim();
    const trimmedNext = nextWork.trim();
    const hasBlockers = isBlocked === "yes";

    if (!trimmedPrevious) {
      setValidationError("Please share what you worked on previously.");
      return;
    }

    if (!trimmedNext) {
      setValidationError("Please share what you plan to work on next.");
      return;
    }

    const formData = new FormData();
    if (selectedStageId) {
      formData.append("stageId", selectedStageId);
    }
    formData.append("previousWork", trimmedPrevious);
    formData.append("nextWork", trimmedNext);
    formData.append("hasBlockers", String(hasBlockers));

    if (newVoiceNote?.file) {
      formData.append("blockerVoiceMessage", newVoiceNote.file);
    }

    try {
      await updateStandupMutation.mutateAsync({
        id: targetStandupId,
        formData,
      });

      addToast({
        title: "Standup Updated",
        description: "Your standup changes have been saved.",
        color: "success",
      });
      onOpenChange(false);
    } catch (error) {
      const msg = extractErrorMessage(error);
      setValidationError(msg);
      addToast({
        title: "Update Failed",
        description: msg,
        color: "danger",
      });
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        placement="center"
        backdrop="blur"
        size="2xl"
        scrollBehavior="inside"
        classNames={{
          base: "bg-white rounded-3xl border border-gray-100 shadow-2xl font-inter",
          closeButton:
            "top-5 right-5 text-[#64748B] hover:text-[#1D1348] hover:bg-gray-100 rounded-full p-1.5 cursor-pointer",
        }}
      >
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1 px-6 pt-6 pb-2">
                <h2 className="text-xl font-bold text-[#1D1348] tracking-tight">
                  Edit Standup
                </h2>
                <p className="text-xs sm:text-sm font-normal text-[#475467]">
                  Update your progress, next steps, stage, or blocker status.
                </p>
              </ModalHeader>

              <ModalBody className="px-6 py-4 flex flex-col gap-5">
                {validationError && (
                  <div className="p-3 bg-[#FEF3F2] border border-[#FEE4E2] rounded-xl text-xs font-semibold text-[#F04438] flex items-center gap-2">
                    <RiErrorWarningLine size={16} className="shrink-0" />
                    <span>{validationError}</span>
                  </div>
                )}

                {selectableStages.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs sm:text-sm font-semibold text-[#1D1348]">
                      Work Stage
                    </label>
                    <Select
                      aria-label="Work Stage"
                      placeholder="Select stage"
                      selectedKeys={selectedStageId ? [selectedStageId] : []}
                      onSelectionChange={(keys) => {
                        const chosen = Array.from(keys)[0] as string;
                        setSelectedStageId(chosen || "");
                      }}
                      variant="bordered"
                      classNames={{
                        trigger:
                          "bg-white border-gray-200 rounded-2xl min-h-[44px] hover:border-[#5160E7]",
                        value: "text-xs sm:text-sm text-[#101828] font-medium",
                      }}
                    >
                      {selectableStages.map((stage, idx) => {
                        const label = `Stage ${idx + 1}: ${stage.title}`;
                        return (
                          <SelectItem key={stage._id} textValue={label}>
                            {label}
                            {stage._id === currentStageId ? " (Current)" : ""}
                          </SelectItem>
                        );
                      })}
                    </Select>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="edit-standup-previous"
                    className="text-xs sm:text-sm font-semibold text-[#1D1348]"
                  >
                    What did you work on?
                  </label>
                  <textarea
                    id="edit-standup-previous"
                    rows={3}
                    value={previousWork}
                    onChange={(e) => {
                      setPreviousWork(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder="Share what you worked on previously..."
                    className="w-full border border-gray-200 rounded-2xl p-3.5 text-xs sm:text-sm text-[#1C1C1E] placeholder-gray-400 focus:outline-none focus:border-[#5160E7] focus:ring-1 focus:ring-[#5160E7] transition-all resize-y"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="edit-standup-next"
                    className="text-xs sm:text-sm font-semibold text-[#1D1348]"
                  >
                    What are you working on next?
                  </label>
                  <textarea
                    id="edit-standup-next"
                    rows={3}
                    value={nextWork}
                    onChange={(e) => {
                      setNextWork(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder="Share what you plan to work on next..."
                    className="w-full border border-gray-200 rounded-2xl p-3.5 text-xs sm:text-sm text-[#1C1C1E] placeholder-gray-400 focus:outline-none focus:border-[#5160E7] focus:ring-1 focus:ring-[#5160E7] transition-all resize-y"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-[#1D1348]">
                    Are you facing any blockers?
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIsBlocked("no");
                        if (validationError) setValidationError(null);
                      }}
                      className={`flex items-center gap-3 p-3 rounded-2xl border transition-all text-left cursor-pointer ${
                        isBlocked === "no"
                          ? "border-[#5160E7] bg-[#F2F4FF]/50"
                          : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isBlocked === "no"
                            ? "border-[#5160E7] bg-white"
                            : "border-gray-300 bg-white"
                        }`}
                      >
                        {isBlocked === "no" && (
                          <div className="w-2 h-2 rounded-full bg-[#5160E7]" />
                        )}
                      </div>
                      <span className="text-xs sm:text-sm font-semibold text-[#1C1C1E]">
                        No blockers
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsBlocked("yes");
                        if (validationError) setValidationError(null);
                      }}
                      className={`flex items-center gap-3 p-3 rounded-2xl border transition-all text-left cursor-pointer ${
                        isBlocked === "yes"
                          ? "border-[#5160E7] bg-[#F2F4FF]/50"
                          : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isBlocked === "yes"
                            ? "border-[#5160E7] bg-white"
                            : "border-gray-300 bg-white"
                        }`}
                      >
                        {isBlocked === "yes" && (
                          <div className="w-2 h-2 rounded-full bg-[#5160E7]" />
                        )}
                      </div>
                      <span className="text-xs sm:text-sm font-semibold text-[#1C1C1E]">
                        Yes, I&apos;m blocked
                      </span>
                    </button>
                  </div>
                </div>

                {/* Voice Note section (available whether blocked or not) */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-semibold text-[#1D1348]">
                      Voice note
                    </span>
                    {(newVoiceNote || existingVoiceUrl) && (
                      <button
                        type="button"
                        onClick={() => setIsRecordModalOpen(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5160E7] hover:underline cursor-pointer"
                      >
                        <RiMicLine size={14} />
                        <span>Record replacement</span>
                      </button>
                    )}
                  </div>

                  {newVoiceNote ? (
                    <StandupAudioPlayer
                      src={newVoiceNote.blobUrl}
                      duration={newVoiceNote.durationFormatted}
                      peaks={newVoiceNote.peaks}
                      onDelete={() => setNewVoiceNote(null)}
                    />
                  ) : existingVoiceUrl ? (
                    <StandupAudioPlayer
                      src={existingVoiceUrl}
                      onDelete={() => setExistingVoiceUrl("")}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsRecordModalOpen(true)}
                      className="w-full border-2 border-dashed border-[#5160E7] rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer bg-white hover:bg-[#F2F4FF]/30 transition-all group"
                    >
                      <div className="w-10 h-10 rounded-full bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                        <RiMicLine size={20} />
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-[#1C1C1E]">
                        Record a voice note
                      </span>
                      <span className="text-[11px] sm:text-xs text-[#3A3A3C] mt-0.5">
                        Optional, up to 3 minutes
                      </span>
                    </button>
                  )}
                </div>
              </ModalBody>

              <ModalFooter className="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
                <Button
                  type="button"
                  variant="bordered"
                  isDisabled={updateStandupMutation.isPending}
                  onPress={onClose}
                  className="bg-white border border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-5 py-2 text-xs sm:text-sm font-semibold h-auto min-h-[40px]"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  isLoading={updateStandupMutation.isPending}
                  isDisabled={updateStandupMutation.isPending}
                  onPress={handleSave}
                  className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-6 py-2 text-xs sm:text-sm font-semibold shadow-xs h-auto min-h-[40px]"
                >
                  Save Changes
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <StandupRecordModal
        isOpen={isRecordModalOpen}
        onOpenChange={setIsRecordModalOpen}
        onSaveVoiceNote={(recorded) => {
          setNewVoiceNote(recorded);
          setValidationError(null);
        }}
      />
    </>
  );
}

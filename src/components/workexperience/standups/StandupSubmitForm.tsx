"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Button,
  Accordion,
  AccordionItem,
  Select,
  SelectItem,
} from "@heroui/react";
import { addToast } from "@heroui/toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  RiArrowLeftLine,
  RiBriefcaseLine,
  RiMicLine,
  RiLightbulbLine,
  RiCheckLine,
  RiErrorWarningLine,
} from "react-icons/ri";
import StandupAudioPlayer from "./StandupAudioPlayer";
import { StandupRecordModal } from "../modals";
import { RecordedVoiceNote } from "@/hook/useVoiceRecorder";
import httpService from "@/helper/services/httpService";
import {
  useWorkExperienceProgress,
  deriveExperienceProgress,
} from "@/hook/useWorkExperience";

interface StandupSubmitFormProps {
  workexperienceId?: string;
  stageName?: string;
}

const extractErrorMessage = (error: unknown): string => {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object") {
    const errObj = error as {
      message?: string | string[];
      error?: string | { message?: string };
    };
    if (Array.isArray(errObj.message) && errObj.message.length > 0) {
      return String(errObj.message[0]);
    }
    if (typeof errObj.message === "string" && errObj.message.trim()) {
      return errObj.message;
    }
    if (typeof errObj.error === "string" && errObj.error.trim()) {
      return errObj.error;
    }
    if (
      errObj.error &&
      typeof errObj.error === "object" &&
      typeof errObj.error.message === "string"
    ) {
      return errObj.error.message;
    }
  }
  return "Failed to submit standup. Please try again.";
};

export default function StandupSubmitForm({
  workexperienceId = "",
  stageName,
}: StandupSubmitFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: progressData } = useWorkExperienceProgress(workexperienceId);
  const progress = useMemo(
    () => deriveExperienceProgress(progressData),
    [progressData]
  );

  const unlockedStages = useMemo(
    () => progress.activeStages.filter((stage) => stage.progress !== "LOCKED"),
    [progress.activeStages]
  );
  const selectableStages =
    unlockedStages.length > 0 ? unlockedStages : progress.activeStages;

  const [selectedStageId, setSelectedStageId] = useState<string>("");

  const activeStageId =
    selectedStageId &&
    selectableStages.some((stage) => stage._id === selectedStageId)
      ? selectedStageId
      : progress.currentStage?._id || selectableStages[0]?._id || "";

  const activeStageIndex = progress.activeStages.findIndex(
    (stage) => stage._id === activeStageId
  );
  const activeStageObj =
    progress.activeStages.find((stage) => stage._id === activeStageId) ||
    progress.currentStage;

  const resolvedStageName =
    stageName ||
    (activeStageObj
      ? `Stage ${activeStageIndex >= 0 ? activeStageIndex + 1 : 1}: ${
          activeStageObj.title
        }`
      : "Standup Update");

  const [previousWork, setPreviousWork] = useState("");
  const [nextWork, setNextWork] = useState("");
  const [isBlocked, setIsBlocked] = useState<"no" | "yes">("no");

  const [voiceNote, setVoiceNote] = useState<RecordedVoiceNote | null>(null);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  // Revoke object URL when replaced or on unmount
  useEffect(() => {
    const currentUrl = voiceNote?.blobUrl;
    return () => {
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [voiceNote?.blobUrl]);

  const submitStandupMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await httpService.post("/standups", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data;
    },
    onSuccess: (res) => {
      const successMsg =
        (res && typeof res === "object" && "message" in res && typeof res.message === "string"
          ? res.message
          : null) || "Standup submitted successfully!";

      setValidationError(null);
      setSubmittedMessage(successMsg);

      addToast({
        title: "Standup Submitted",
        description: successMsg,
        color: "success",
      });

      queryClient.invalidateQueries({
        queryKey: ["standups", workexperienceId],
      });
      queryClient.invalidateQueries({
        queryKey: ["my-standups"],
      });
      queryClient.invalidateQueries({
        queryKey: ["team-standups", workexperienceId],
      });

      setTimeout(() => {
        router.push(`/dashboard/workexperience/${workexperienceId}/standups`);
      }, 1200);
    },
    onError: (error: unknown) => {
      const message = extractErrorMessage(error);
      setValidationError(message);
      addToast({
        title: "Submission Failed",
        description: message,
        color: "danger",
      });
    },
  });

  const handleSaveVoiceNote = (recorded: RecordedVoiceNote) => {
    setVoiceNote(recorded);
    setValidationError(null);
  };

  const handleDeleteVoiceNote = () => {
    setVoiceNote(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedPrevious = previousWork.trim();
    const trimmedNext = nextWork.trim();
    const hasBlockers = isBlocked === "yes";

    if (!workexperienceId) {
      setValidationError("Work experience identifier is missing.");
      return;
    }

    if (!trimmedPrevious) {
      setValidationError("Please share what you worked on previously.");
      return;
    }

    if (!trimmedNext) {
      setValidationError("Please share what you plan to work on next.");
      return;
    }

    const formData = new FormData();
    formData.append("workExperienceId", workexperienceId);
    if (activeStageId) {
      formData.append("stageId", activeStageId);
    }
    formData.append("previousWork", trimmedPrevious);
    formData.append("nextWork", trimmedNext);
    formData.append("hasBlockers", String(hasBlockers));

    if (voiceNote?.file) {
      formData.append("blockerVoiceMessage", voiceNote.file);
    }

    submitStandupMutation.mutate(formData);
  };

  return (
    <div className="w-full flex flex-col gap-6 font-inter">
      {/* 1. Top Navigation: Back to Standups link */}
      <div className="flex items-center justify-between">
        <Link
          href={`/dashboard/workexperience/${workexperienceId}/standups`}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#5160E7] hover:underline transition-colors group"
        >
          <RiArrowLeftLine
            size={18}
            className="group-hover:-translate-x-0.5 transition-transform"
          />
          <span>Back to Standups</span>
        </Link>
      </div>

      {/* 2. Header: Title, Description & Stage Pill */}
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1D1348] tracking-tight">
          Submit Standup
        </h1>
        <p className="text-xs sm:text-sm text-[#3A3A3C]">
          Share a quick update on your progress, next steps, and any blockers.
          Record a voice note if you&apos;re blocked or want to add extra context.
        </p>

        <div className="pt-1">
          <span className="inline-flex items-center gap-1.5 bg-[#F2F4FF] text-[#5160E7] text-xs font-semibold px-3 py-1 rounded-full border border-[#EEF0FF]">
            <RiBriefcaseLine size={13} />
            <span>{resolvedStageName}</span>
          </span>
        </div>
      </div>

      {/* Validation / API Error Banner */}
      {validationError && (
        <div className="p-3.5 bg-[#FEF3F2] border border-[#FEE4E2] rounded-xl text-xs font-semibold text-[#F04438] flex items-center gap-2">
          <RiErrorWarningLine size={16} className="shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Success banner if submitted */}
      {submittedMessage && (
        <div className="p-3.5 bg-[#E8FAF0] border border-[#A6F4C5] rounded-xl text-xs font-semibold text-[#10B981] flex items-center gap-2">
          <RiCheckLine size={16} className="shrink-0" />
          <span>{submittedMessage}</span>
        </div>
      )}

      {/* 3. Main Two-Column Layout */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2"
      >
        {/* Left Column: Form Card */}
        <div className="lg:col-span-8 w-full bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 flex flex-col gap-7 shadow-xs">
          {/* Stage Selector (auto-defaults to user's current stage) */}
          {selectableStages.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold text-[#1C1C1E]">
                  Stage
                </span>
                {activeStageId === progress.currentStage?._id && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F2F4FF] text-[#5160E7]">
                    Current Stage
                  </span>
                )}
              </div>
              <Select
                aria-label="Select work experience stage"
                placeholder="Select stage"
                selectedKeys={activeStageId ? [activeStageId] : []}
                onSelectionChange={(keys) => {
                  const chosen = Array.from(keys)[0] as string;
                  setSelectedStageId(chosen || "");
                }}
                variant="bordered"
                classNames={{
                  trigger:
                    "bg-white border-gray-200 rounded-2xl min-h-[46px] hover:border-[#5160E7]",
                  value: "text-xs sm:text-sm font-medium text-[#1C1C1E]",
                }}
              >
                {selectableStages.map((stage) => {
                  const stageIdx = progress.activeStages.findIndex(
                    (s) => s._id === stage._id
                  );
                  const label = `Stage ${stageIdx >= 0 ? stageIdx + 1 : 1}: ${
                    stage.title
                  }`;
                  return (
                    <SelectItem key={stage._id} textValue={label}>
                      {label}
                      {stage._id === progress.currentStage?._id
                        ? " (Current)"
                        : ""}
                    </SelectItem>
                  );
                })}
              </Select>
            </div>
          )}

          {/* Question 1: What did you work on? */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full border-2 border-[#5160E7] text-[#5160E7] flex items-center justify-center font-bold text-sm shrink-0">
                1
              </span>
              <h3 className="text-sm sm:text-base font-bold text-[#1C1C1E]">
                What did you work on?
              </h3>
            </div>

            <textarea
              rows={4}
              value={previousWork}
              onChange={(e) => {
                setPreviousWork(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Share what you worked on previously..."
              className="w-full border border-gray-200 rounded-2xl p-4 text-xs sm:text-sm text-[#1C1C1E] placeholder-gray-400 focus:outline-none focus:border-[#5160E7] focus:ring-1 focus:ring-[#5160E7] transition-all resize-y"
            />
          </div>

          {/* Question 2: What are you working on next? */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full border-2 border-[#5160E7] text-[#5160E7] flex items-center justify-center font-bold text-sm shrink-0">
                2
              </span>
              <h3 className="text-sm sm:text-base font-bold text-[#1C1C1E]">
                What are you working on next?
              </h3>
            </div>

            <textarea
              rows={4}
              value={nextWork}
              onChange={(e) => {
                setNextWork(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Share what you plan to work on next..."
              className="w-full border border-gray-200 rounded-2xl p-4 text-xs sm:text-sm text-[#1C1C1E] placeholder-gray-400 focus:outline-none focus:border-[#5160E7] focus:ring-1 focus:ring-[#5160E7] transition-all resize-y"
            />
          </div>

          {/* Question 3: Are you facing any blockers? */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full border-2 border-[#5160E7] text-[#5160E7] flex items-center justify-center font-bold text-sm shrink-0">
                3
              </span>
              <h3 className="text-sm sm:text-base font-bold text-[#1C1C1E]">
                Are you facing any blockers?
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Option A: No blockers */}
              <button
                type="button"
                onClick={() => {
                  setIsBlocked("no");
                  if (validationError) setValidationError(null);
                }}
                className={`flex items-center gap-3 p-3.5 rounded-2xl border transition-all text-left cursor-pointer ${
                  isBlocked === "no"
                    ? "border-[#5160E7] bg-[#F2F4FF]/50 shadow-xs"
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

              {/* Option B: Yes, I'm blocked */}
              <button
                type="button"
                onClick={() => {
                  setIsBlocked("yes");
                  if (validationError) setValidationError(null);
                }}
                className={`flex items-center gap-3 p-3.5 rounded-2xl border transition-all text-left cursor-pointer ${
                  isBlocked === "yes"
                    ? "border-[#5160E7] bg-[#F2F4FF]/50 shadow-xs"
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

          {/* Voice Note Section (available whether blocked or not) */}
          <div className="pt-1 flex flex-col gap-2">
            {voiceNote ? (
              /* Recorded Voice Note State */
              <StandupAudioPlayer
                src={voiceNote.blobUrl}
                duration={voiceNote.durationFormatted}
                peaks={voiceNote.peaks}
                onDelete={handleDeleteVoiceNote}
              />
            ) : (
              /* Unrecorded Voice Note State */
              <button
                type="button"
                onClick={() => setIsRecordModalOpen(true)}
                className="w-full border-2 border-dashed border-[#5160E7] rounded-2xl p-7 sm:p-8 flex flex-col items-center justify-center text-center cursor-pointer bg-white hover:bg-[#F2F4FF]/30 transition-all group"
              >
                <div className="w-12 h-12 rounded-full bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
                  <RiMicLine size={24} />
                </div>
                <span className="text-xs sm:text-sm font-bold text-[#1C1C1E]">
                  Or record a voice note
                </span>
                <span className="text-[11px] sm:text-xs text-[#3A3A3C] mt-0.5">
                  Record standup (optional, up to 3 minutes)
                </span>
              </button>
            )}
          </div>

          {/* Action CTA: Submit Standup */}
          <div className="flex items-center ml-auto pt-2">
            <Button
              type="submit"
              isLoading={submitStandupMutation.isPending}
              isDisabled={submitStandupMutation.isPending}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-10 py-3 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[44px]"
            >
              Submit Standup
            </Button>
          </div>
        </div>

        {/* Right Column: Tips & Example Standup */}
        <aside className="lg:col-span-4 w-full flex flex-col gap-6">
          {/* Card 1: Standup tips */}
          <div className="bg-[#F2F4FF] rounded-3xl border border-[#5160E7] p-6 flex flex-col gap-3.5 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="text-[#5160E7]">
                <RiLightbulbLine size={20} />
              </div>
              <h4 className="text-sm sm:text-base font-bold text-[#1C1C1E]">
                Standup tips
              </h4>
            </div>

            <div className="flex flex-col gap-2.5 text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
              <p>Keep it short (2–3 minutes or a few lines).</p>
              <p>Focus on progress, next steps, and blockers.</p>
              <p>Use a voice note if that&apos;s faster.</p>
            </div>
          </div>

          {/* Card 2: Example standup (Collapsible Accordion) */}
          <Accordion
            showDivider={false}
            className="p-0"
            defaultExpandedKeys={["example-standup"]}
            itemClasses={{
              base: "bg-white rounded-3xl border border-gray-100 p-6 shadow-xs",
              trigger:
                "p-0 flex items-center justify-between w-full text-left cursor-pointer",
              title: "text-sm sm:text-base font-bold text-[#1C1C1E]",
              indicator: "text-[#64748B]",
              content: "pt-3.5 pb-0 px-0",
            }}
          >
            <AccordionItem
              key="example-standup"
              aria-label="Example standup"
              title="Example standup"
            >
              <div className="bg-[#F8F9FC] rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 border border-gray-100/80">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-[#10B981] tracking-wide">
                    Worked on
                  </span>
                  <p className="text-xs text-[#3A3A3C] leading-relaxed">
                    Reviewed feedback and updated the design rationale.
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-[#5160E7] tracking-wide">
                    Next
                  </span>
                  <p className="text-xs text-[#3A3A3C] leading-relaxed">
                    Incorporate final changes and prepare for resubmission.
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-[#F59E0B] tracking-wide">
                    Blockers
                  </span>
                  <p className="text-xs text-[#3A3A3C] leading-relaxed">
                    Waiting for clarification on the target user segment.
                  </p>
                </div>
              </div>
            </AccordionItem>
          </Accordion>
        </aside>
      </form>

      {/* Standup Voice Recording Modal */}
      <StandupRecordModal
        isOpen={isRecordModalOpen}
        onOpenChange={setIsRecordModalOpen}
        onSaveVoiceNote={handleSaveVoiceNote}
      />
    </div>
  );
}

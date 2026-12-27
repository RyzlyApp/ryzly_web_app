"use client";

import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
  ChangeEvent,
  DragEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import moment from "moment";
import { Button, Skeleton } from "@heroui/react";
import { addToast } from "@heroui/toast";
import type { IWorkExperienceTaskSubmission } from "@/helper/model/workExperience";
import {
  RiUploadCloud2Line,
  RiAlignLeft,
  RiAlignCenter,
  RiAlignRight,
  RiListUnordered,
  RiListOrdered,
  RiLink,
  RiBold,
  RiItalic,
  RiUnderline,
  RiStrikethrough,
  RiFileTextLine,
  RiDeleteBinLine,
  RiCheckLine,
  RiErrorWarningLine,
  RiExternalLinkLine,
} from "react-icons/ri";
import { TaskSubmittedModal } from "../modals";
import {
  useSingleTask,
  useWorkExperienceProgress,
  useExperienceSubmissions,
  resolveTaskStageId,
  useResolvedTalentId,
  useSubmitTaskSubmission,
  useResubmitTaskSubmission,
  uploadTaskSubmissionFile,
  fetchSignedUrl,
} from "@/hook/useWorkExperience";

export type SubmissionMode = "draft" | "revise";

interface WorkTaskSubmissionProps {
  workexperienceId: string;
  workId: string;
  submissionId?: string;
  isResubmit?: boolean;
  initialMode?: SubmissionMode;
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
  return "Failed to submit task. Please try again.";
};

export default function WorkTaskSubmission({
  workexperienceId,
  workId,
  submissionId,
  isResubmit = false,
  initialMode,
}: WorkTaskSubmissionProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { talentId: currentUserId, isUserLoading } = useResolvedTalentId();

  const { data: task, isLoading: isTaskLoading } = useSingleTask(workId);
  const { data: progressData, isLoading: isProgressLoading } =
    useWorkExperienceProgress(workexperienceId);
  const submitMutation = useSubmitTaskSubmission();
  const resubmitMutation = useResubmitTaskSubmission();

  const stageId = useMemo(
    () => resolveTaskStageId(task, progressData, workId),
    [task, progressData, workId]
  );
  const isStageReady = Boolean(stageId) || (!isTaskLoading && !isProgressLoading);

  const {
    data: submissionsData,
    isLoading: isSubmissionsLoading,
  } = useExperienceSubmissions({
    workExperienceId: workexperienceId,
    stageId: stageId || undefined,
    taskId: workId,
    talentId: currentUserId,
    enabled: Boolean(workexperienceId && workId && currentUserId && isStageReady),
  });

  const latestSubmission = useMemo<IWorkExperienceTaskSubmission | null>(() => {
    // Strictly use /work-experience/admin/experiences/{id}/submissions filtered by talentId + taskId.
    // Never fall back to admin task.submissions (which contains other talents' submissions).
    if (!submissionsData || submissionsData.submissions.length === 0) {
      return null;
    }
    if (submissionId) {
      const matchedByParam = submissionsData.submissions.find(
        (sub) => (sub._id || sub.id) === submissionId
      );
      if (matchedByParam) return matchedByParam;
    }
    return submissionsData.submissions[0] ?? null;
  }, [submissionsData, submissionId]);

  const latestHistoryEntry = useMemo(() => {
    const history = latestSubmission?.gradingHistory;
    if (!Array.isArray(history) || history.length === 0) return null;
    return history[history.length - 1];
  }, [latestSubmission]);

  const resolvedPassed =
    typeof latestSubmission?.passed === "boolean"
      ? latestSubmission.passed
      : latestHistoryEntry?.passed;

  const isNeedsImprovement = Boolean(
    latestSubmission && resolvedPassed === false
  );
  const isPassedTask = Boolean(
    latestSubmission && !isNeedsImprovement && resolvedPassed === true
  );

  const resolvedSubmissionId =
    submissionId || latestSubmission?._id || latestSubmission?.id || "";

  const submissionBaseUrl = `/dashboard/workexperience/${workexperienceId}/work/${workId}/submission`;
  const resubmitWithParamUrl = resolvedSubmissionId
    ? `${submissionBaseUrl}?submissionId=${encodeURIComponent(
        resolvedSubmissionId
      )}`
    : `/dashboard/workexperience/${workexperienceId}/work/${workId}/resubmit`;

  const [isEditingSubmission, setIsEditingSubmission] = useState(false);

  const mode: SubmissionMode =
    isResubmit || Boolean(submissionId) || isEditingSubmission
      ? "revise"
      : initialMode || "draft";

  const [isSubmittedModalOpen, setIsSubmittedModalOpen] = useState(false);

  // Form fields aligned with { description, file, link }
  const [description, setDescription] = useState("");
  const [link, setLink] = useState("");
  const [existingFileKey, setExistingFileKey] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);

  const [activeAlign, setActiveAlign] = useState<"left" | "center" | "right">("left");
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const draftStorageKey = `ryzly_task_draft_${currentUserId || "anon"}_${workId}`;

  // Hydrate initial values from this talent's submission or their own saved local draft
  useEffect(() => {
    const activeSubmissionId = latestSubmission?._id || latestSubmission?.id;
    const targetServerKey = `${currentUserId}:${workId}:server:${
      activeSubmissionId || "latest"
    }`;
    const targetDraftKey = `${currentUserId}:${workId}:draft`;

    if (latestSubmission) {
      if (hydratedKey !== targetServerKey) {
        setDescription(latestSubmission.description || "");
        setLink(latestSubmission.link || "");
        setExistingFileKey(latestSubmission.file || "");
        setHydratedKey(targetServerKey);
      }
      return;
    }

    if (hydratedKey === targetDraftKey) return;

    setDescription("");
    setLink("");
    setExistingFileKey("");
    setSelectedFile(null);
    setIsEditingSubmission(false);

    if (typeof window !== "undefined" && currentUserId) {
      try {
        const raw = localStorage.getItem(draftStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            description?: string;
            link?: string;
          };
          if (parsed.description) setDescription(parsed.description);
          if (parsed.link) setLink(parsed.link);
        }
      } catch {
        // Ignore storage read errors
      }
    }
    setHydratedKey(targetDraftKey);
  }, [currentUserId, workId, latestSubmission, draftStorageKey, hydratedKey]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
      setStatusMessage(null);
      setErrorMessage(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setSelectedFile(e.dataTransfer.files[0]);
      setStatusMessage(null);
      setErrorMessage(null);
    }
  };

  const handleOpenExistingFile = async (overrideKey?: string) => {
    const targetKey = overrideKey ?? existingFileKey;
    if (!targetKey) return;
    const resolvedUrl = await fetchSignedUrl(targetKey);
    if (resolvedUrl) {
      window.open(resolvedUrl, "_blank", "noopener,noreferrer");
    } else {
      addToast({
        title: "File Unavailable",
        description: "Unable to fetch the signed file URL right now.",
        color: "danger",
      });
    }
  };

  const handleSaveDraft = () => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(
          draftStorageKey,
          JSON.stringify({ description, link })
        );
      } catch {
        // Ignore storage write errors
      }
    }
    setErrorMessage(null);
    setStatusMessage("Draft saved successfully!");
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const isSubmitting =
    isUploading || submitMutation.isPending || resubmitMutation.isPending;

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setErrorMessage(null);
    setStatusMessage(null);

    const trimmedDescription = description.trim();
    const trimmedLink = link.trim();

    if (!trimmedDescription && !trimmedLink && !selectedFile && !existingFileKey) {
      setErrorMessage(
        "Please provide a description, upload a file, or add a link before submitting."
      );
      return;
    }

    try {
      // Step 1: If a local file is selected, upload it via POST /upload/file
      // and use the returned key/URL in the submission payload.
      let resolvedFileValue = existingFileKey;
      if (selectedFile) {
        setIsUploading(true);
        resolvedFileValue = await uploadTaskSubmissionFile(selectedFile);
        setIsUploading(false);

        if (!resolvedFileValue) {
          throw new Error("File upload did not return a valid file reference.");
        }
      }

      const payload = {
        description: trimmedDescription,
        file: resolvedFileValue || "",
        link: trimmedLink,
      };

      // Step 2: Submit (POST /work-experience/tasks/{id}/submissions)
      // or Resubmit (PATCH /work-experience/submissions/{submissionId})
      if (mode === "revise") {
        if (!resolvedSubmissionId) {
          throw new Error(
            "Unable to find the submission ID for resubmission. Please reload and try again."
          );
        }
        await resubmitMutation.mutateAsync({
          id: resolvedSubmissionId,
          payload,
        });
      } else {
        await submitMutation.mutateAsync({
          taskId: workId,
          payload,
        });
      }

      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // Ignore storage cleanup errors
        }
      }

      if (resolvedFileValue) {
        setExistingFileKey(resolvedFileValue);
      }
      setSelectedFile(null);
      setIsEditingSubmission(false);

      if (submissionId) {
        router.replace(submissionBaseUrl);
      }

      setIsSubmittedModalOpen(true);
      setStatusMessage(
        mode === "revise"
          ? "Task resubmitted successfully!"
          : "Task submitted successfully!"
      );
      addToast({
        title: mode === "revise" ? "Task Resubmitted" : "Task Submitted",
        description:
          mode === "revise"
            ? "Your updated submission has been sent for review."
            : "Your work has been submitted successfully.",
        color: "success",
      });
    } catch (err) {
      setIsUploading(false);
      const msg = extractErrorMessage(err);
      setErrorMessage(msg);
      addToast({
        title: "Submission Failed",
        description: msg,
        color: "danger",
      });
    }
  };

  const latestHistoryFeedback = useMemo(() => {
    const history = latestSubmission?.gradingHistory;
    if (!Array.isArray(history) || history.length === 0) return "";
    return history[history.length - 1]?.feedback || "";
  }, [latestSubmission]);

  const revisionInstructions =
    latestSubmission?.revisionInstructions &&
    latestSubmission.revisionInstructions.length > 0
      ? latestSubmission.revisionInstructions
      : latestSubmission?.improvements &&
        latestSubmission.improvements.length > 0
      ? latestSubmission.improvements
      : latestSubmission?.feedback || latestHistoryFeedback
      ? [latestSubmission?.feedback || latestHistoryFeedback]
      : [];

  const existingFileName = existingFileKey
    ? existingFileKey.split("/").pop() || existingFileKey
    : "";

  const waitingForSubmissions = Boolean(
    currentUserId && (!isStageReady || isSubmissionsLoading)
  );
  const isInitialLoading =
    !latestSubmission &&
    (isUserLoading ||
      waitingForSubmissions ||
      isTaskLoading ||
      isProgressLoading);

  if (isInitialLoading) {
    return (
      <div className="w-full flex flex-col gap-6 font-inter bg-white px-6 py-6 rounded-3xl border border-gray-100 shadow-xs">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-44 rounded-lg" />
          <Skeleton className="h-4 w-72 rounded-md" />
        </div>
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }

  // Show Submission Details whenever a submission already exists (and not revising/editing)
  if (latestSubmission && mode !== "revise") {
    const submittedFileKey = latestSubmission.file || existingFileKey || "";
    const submittedFileName = submittedFileKey
      ? submittedFileKey.split("/").pop() || submittedFileKey
      : "";
    const submittedDateText = latestSubmission.createdAt
      ? moment(latestSubmission.createdAt).format("MMM D, YYYY • h:mm A")
      : "";
    const statusPill = isPassedTask
      ? { label: "Passed", className: "bg-[#E8FAF0] text-[#10B981]" }
      : isNeedsImprovement
      ? {
          label: "Needs Improvement",
          className: "bg-[#FFFBEB] text-[#B54708] border border-[#FEF3C7]",
        }
      : { label: "Pending Review", className: "bg-[#F2F4FF] text-[#5160E7]" };

    return (
      <div className="w-full flex flex-col gap-6 font-inter bg-white px-6 py-6 rounded-3xl border border-gray-100 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="text-base sm:text-lg font-bold text-[#1D1348]">
              Submission Details
            </h3>
            <p className="text-xs sm:text-sm text-[#475467]">
              {isPassedTask
                ? "Your submission has been reviewed and passed."
                : isNeedsImprovement
                ? "Your submission needs revision. Review the feedback and resubmit."
                : submittedDateText
                ? `Submitted on ${submittedDateText} • Awaiting review.`
                : "Your submission has been received and is awaiting review."}
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${statusPill.className}`}
          >
            {statusPill.label}
          </span>
        </div>

        {submittedFileKey && (
          <div className="flex flex-col gap-2.5">
            <span className="text-xs sm:text-sm font-semibold text-[#1C1C1E]">
              Uploaded File
            </span>
            <div className="bg-[#F2F4FF] border border-[#EEF0FF] rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleOpenExistingFile(submittedFileKey)}
                className="flex items-center gap-3 min-w-0 text-left hover:underline cursor-pointer"
              >
                <RiFileTextLine size={24} className="text-[#5160E7] shrink-0" />
                <span className="text-xs sm:text-sm font-semibold text-[#1D1348] truncate">
                  {submittedFileName}
                </span>
                <RiExternalLinkLine
                  size={15}
                  className="text-[#5160E7] shrink-0"
                />
              </button>
            </div>
          </div>
        )}

        {latestSubmission.link && (
          <div className="flex flex-col gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#1D1348]">
              Submission Link
            </span>
            <a
              href={latestSubmission.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2.5 border border-gray-200 rounded-2xl px-4 py-3 bg-white hover:border-[#5160E7] transition-all text-xs sm:text-sm text-[#5160E7] font-medium break-all"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <RiLink size={16} className="text-[#64748B] shrink-0" />
                <span className="truncate">{latestSubmission.link}</span>
              </span>
              <RiExternalLinkLine size={15} className="shrink-0" />
            </a>
          </div>
        )}

        {latestSubmission.description && (
          <div className="flex flex-col gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#1D1348]">
              Description
            </span>
            <div className="border border-gray-200 rounded-2xl p-4 bg-white text-xs sm:text-sm text-[#101828] leading-relaxed whitespace-pre-wrap">
              {latestSubmission.description}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <Button
            as={Link}
            href={`/dashboard/workexperience/${workexperienceId}/work/${workId}/feedback`}
            variant={isPassedTask ? "solid" : "bordered"}
            className={
              isPassedTask
                ? "bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-8 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
                : "bg-white border border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
            }
          >
            View Feedback
          </Button>

          {isNeedsImprovement && (
            <Button
              as={Link}
              href={resubmitWithParamUrl}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-8 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
            >
              Revise &amp; Resubmit
            </Button>
          )}

          {!isPassedTask && !isNeedsImprovement && (
            <Button
              type="button"
              onPress={() => {
                if (resolvedSubmissionId) {
                  router.push(resubmitWithParamUrl);
                } else {
                  setIsEditingSubmission(true);
                }
              }}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-8 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
            >
              Edit Submission
            </Button>
          )}
        </div>

        <TaskSubmittedModal
          isOpen={isSubmittedModalOpen}
          onOpenChange={setIsSubmittedModalOpen}
          workexperienceId={workexperienceId}
        />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-6 font-inter bg-white px-6 py-6 rounded-3xl border border-gray-100 shadow-xs">
      {/* 1. Top Header Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-base sm:text-lg font-bold text-[#1D1348]">
            {mode === "revise" ? "Revise & Resubmit" : "Submit Task"}
          </h3>
          <p className="text-xs sm:text-sm text-[#475467]">
            {mode === "revise"
              ? "Update your submission based on the feedback, then resubmit for review."
              : "You must fill in one or more of the items below"}
          </p>
        </div>
      </div>

      {/* Error banner */}
      {errorMessage && (
        <div className="p-3 bg-[#FEF3F2] border border-[#FEE4E2] rounded-xl text-xs font-semibold text-[#F04438] flex items-center gap-2 transition-all">
          <RiErrorWarningLine size={16} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Status banner */}
      {statusMessage && (
        <div className="p-3 bg-[#E8FAF0] border border-[#A6F4C5] rounded-xl text-xs font-semibold text-[#10B981] flex items-center gap-2 transition-all">
          <RiCheckLine size={16} className="shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* 2. REVISE & RESUBMIT MODE: Amber Revision Instructions Card */}
      {mode === "revise" && revisionInstructions.length > 0 && (
        <div className="bg-[#FFFBEB] border border-[#FEF3C7] rounded-3xl p-5 sm:p-6 flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm sm:text-lg font-bold text-[#0F172A]">
              Revision Instructions
            </h4>

            <Button
              as={Link}
              href={`/dashboard/workexperience/${workexperienceId}/work/${workId}/feedback`}
              variant="bordered"
              className="bg-white border-[#ECEBF0] text-[#1D1348] rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold hover:bg-gray-50 transition-colors h-auto min-h-[32px]"
            >
              View Full Feedback
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            {revisionInstructions.map((instruction, idx) => (
              <p
                key={idx}
                className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed"
              >
                {instruction}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* 3. EXISTING UPLOADED FILE (resolved via /upload/signed-url/{key} on click) */}
      {existingFileKey && (
        <div className="flex flex-col gap-2.5">
          <span className="text-xs sm:text-sm font-semibold text-[#1C1C1E]">
            Uploaded File
          </span>

          <div className="bg-[#F2F4FF] border border-[#EEF0FF] rounded-2xl p-3.5 sm:p-4 flex items-center justify-between transition-all gap-3">
            <button
              type="button"
              onClick={() => handleOpenExistingFile()}
              className="flex items-center gap-3 min-w-0 text-left hover:underline cursor-pointer"
            >
              <RiFileTextLine size={24} className="text-[#5160E7] shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-[#1D1348] truncate">
                {existingFileName}
              </span>
              <RiExternalLinkLine size={15} className="text-[#5160E7] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setExistingFileKey("")}
              className="text-[#F04438] hover:bg-red-50 p-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
              title="Remove file"
            >
              <RiDeleteBinLine size={20} />
            </button>
          </div>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.zip"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 4. DROPZONE / FILE UPLOAD */}
      <div className="flex flex-col gap-2">
        <span className="text-xs sm:text-sm font-semibold text-[#1C1C1E]">
          {mode === "revise" ? "Upload New File" : "Upload Files"}
        </span>

        <div
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          className={`border-2 border-dashed rounded-3xl p-8 sm:p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all bg-white ${
            isDragging
              ? "border-[#5160E7] bg-[#F2F4FF]/50"
              : "border-[#5160E7] hover:bg-[#F2F4FF]/20"
          }`}
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center mb-3 transition-transform hover:scale-105">
            <RiUploadCloud2Line size={26} />
          </div>

          <span className="text-sm sm:text-base font-semibold text-[#101828]">
            Click to upload or drag and drop
          </span>
          <span className="text-xs sm:text-sm text-[#475467] mt-1">
            PDF, DOCX, PNG, JPG (max 50MB)
          </span>
        </div>

        {/* Selected local file ready to upload */}
        {selectedFile && (
          <div className="bg-white rounded-xl border border-gray-200 p-3 flex items-center justify-between mt-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <RiFileTextLine size={18} className="text-[#5160E7] shrink-0" />
              <span className="text-xs sm:text-sm font-medium text-[#101828] truncate">
                {selectedFile.name} (
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="p-1 text-gray-400 hover:text-[#F04438] rounded cursor-pointer shrink-0"
              title="Remove selected file"
            >
              <RiDeleteBinLine size={16} />
            </button>
          </div>
        )}
      </div>

      {/* 5. LINK INPUT (for payload.link) */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="submission-link"
          className="text-xs sm:text-sm font-semibold text-[#1D1348]"
        >
          Submission Link
        </label>
        <div className="flex items-center gap-2.5 border border-gray-200 rounded-2xl px-4 py-3 bg-white focus-within:border-[#5160E7] focus-within:ring-1 focus-within:ring-[#5160E7] transition-all">
          <RiLink size={16} className="text-[#64748B] shrink-0" />
          <input
            id="submission-link"
            type="url"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="https://github.com/... or https://figma.com/..."
            className="w-full text-xs sm:text-sm text-[#101828] placeholder-gray-400 focus:outline-none bg-transparent"
          />
        </div>
      </div>

      {/* 6. DESCRIPTION SECTION WITH FORMATTING TOOLBAR */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="submission-description"
          className="text-xs sm:text-sm font-semibold text-[#1D1348]"
        >
          Description
        </label>

        <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white focus-within:border-[#5160E7] focus-within:ring-1 focus-within:ring-[#5160E7] transition-all">
          {/* Formatting Toolbar */}
          <div className="border-b border-gray-100 p-2 sm:p-2.5 flex items-center flex-wrap gap-1 sm:gap-2 text-[#64748B] bg-white">
            <button
              type="button"
              onClick={() => setActiveAlign("left")}
              className={`p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer ${
                activeAlign === "left" ? "text-[#5160E7] bg-[#F2F4FF]" : ""
              }`}
              title="Align Left"
            >
              <RiAlignLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => setActiveAlign("center")}
              className={`p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer ${
                activeAlign === "center" ? "text-[#5160E7] bg-[#F2F4FF]" : ""
              }`}
              title="Align Center"
            >
              <RiAlignCenter size={16} />
            </button>
            <button
              type="button"
              onClick={() => setActiveAlign("right")}
              className={`p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer ${
                activeAlign === "right" ? "text-[#5160E7] bg-[#F2F4FF]" : ""
              }`}
              title="Align Right"
            >
              <RiAlignRight size={16} />
            </button>

            <div className="w-px h-4 bg-gray-200 mx-1" />

            <button
              type="button"
              className="p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer"
              title="Bullet List"
            >
              <RiListUnordered size={16} />
            </button>
            <button
              type="button"
              className="p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer"
              title="Numbered List"
            >
              <RiListOrdered size={16} />
            </button>
            <button
              type="button"
              className="p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer"
              title="Insert Link"
            >
              <RiLink size={16} />
            </button>

            <div className="w-px h-4 bg-gray-200 mx-1" />

            <button
              type="button"
              onClick={() => setIsBold(!isBold)}
              className={`p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer ${
                isBold ? "text-[#5160E7] bg-[#F2F4FF]" : ""
              }`}
              title="Bold"
            >
              <RiBold size={16} />
            </button>
            <button
              type="button"
              onClick={() => setIsItalic(!isItalic)}
              className={`p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer ${
                isItalic ? "text-[#5160E7] bg-[#F2F4FF]" : ""
              }`}
              title="Italic"
            >
              <RiItalic size={16} />
            </button>
            <button
              type="button"
              onClick={() => setIsUnderline(!isUnderline)}
              className={`p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer ${
                isUnderline ? "text-[#5160E7] bg-[#F2F4FF]" : ""
              }`}
              title="Underline"
            >
              <RiUnderline size={16} />
            </button>
            <button
              type="button"
              className="p-1.5 rounded-lg hover:text-[#1D1348] hover:bg-gray-100 transition-colors cursor-pointer"
              title="Strikethrough"
            >
              <RiStrikethrough size={16} />
            </button>
          </div>

          {/* Textarea */}
          <textarea
            id="submission-description"
            rows={6}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Enter your task submission description..."
            className={`w-full p-4 text-xs sm:text-sm text-[#101828] placeholder-gray-400 focus:outline-none resize-y ${
              activeAlign === "center"
                ? "text-center"
                : activeAlign === "right"
                ? "text-right"
                : "text-left"
            } ${isBold ? "font-bold" : "font-normal"} ${
              isItalic ? "italic" : ""
            } ${isUnderline ? "underline" : ""}`}
          />
        </div>
      </div>

      {/* 7. BOTTOM ACTIONS */}
      {mode === "revise" ? (
        /* Revise / Edit Mode */
        <div className="flex items-center justify-end gap-3 pt-2">
          {(isEditingSubmission || Boolean(submissionId)) && (
            <Button
              type="button"
              variant="bordered"
              isDisabled={isSubmitting}
              onPress={() => {
                setIsEditingSubmission(false);
                if (submissionId) {
                  router.replace(submissionBaseUrl);
                }
              }}
              className="border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[44px]"
            >
              Cancel
            </Button>
          )}
          <Button
            type="button"
            isLoading={isSubmitting}
            isDisabled={isSubmitting}
            onPress={handleSubmit}
            className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-10 py-3 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[44px]"
          >
            {isEditingSubmission || (Boolean(submissionId) && !isNeedsImprovement)
              ? "Update Submission"
              : "Resubmit Task"}
          </Button>
        </div>
      ) : (
        /* Draft Mode: Save Draft (left) + Submit Task (right) */
        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="bordered"
            isDisabled={isSubmitting}
            onPress={handleSaveDraft}
            className="border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
          >
            Save Draft
          </Button>

          <Button
            type="button"
            isLoading={isSubmitting}
            isDisabled={isSubmitting}
            onPress={handleSubmit}
            className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-8 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px]"
          >
            Submit Task
          </Button>
        </div>
      )}

      {/* 8. Task Submitted Modal */}
      <TaskSubmittedModal
        isOpen={isSubmittedModalOpen}
        onOpenChange={setIsSubmittedModalOpen}
        workexperienceId={workexperienceId}
      />
    </div>
  );
}

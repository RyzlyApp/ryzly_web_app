"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Button,
  Popover,
  PopoverTrigger,
  PopoverContent,
  Skeleton,
} from "@heroui/react";
import {
  RiCheckboxCircleFill,
  RiRecordCircleFill,
  RiRadioButtonLine,
  RiLock2Line,
  RiMore2Fill,
  RiCheckLine,
  RiFlashlightFill,
} from "react-icons/ri";
import {
  RequestCertificateModal,
  EarlyPaymentDiscountModal,
  UnlockExperienceModal,
} from "../modals";
import {
  useWorkExperienceProgress,
  deriveExperienceProgress,
  formatExperiencePrice,
  formatDiscountedExperiencePrice,
} from "@/hook/useWorkExperience";
import type {
  IWorkExperienceStage,
  IWorkExperienceTask,
  StageProgress,
  TaskStatus,
} from "@/helper/model/workExperience";

interface WorkExperienceWorkProps {
  workexperienceId: string;
  isAllCompleted?: boolean;
}

const getStageStatusMeta = (progress?: StageProgress) => {
  switch (progress) {
    case "COMPLETED":
      return {
        label: "Completed",
        pillClass: "bg-[#E8FAF0] text-[#10B981]",
        isLocked: false,
      };
    case "IN_PROGRESS":
      return {
        label: "In Progress",
        pillClass: "bg-[#F2F4FF] text-[#5160E7]",
        isLocked: false,
      };
    case "LOCKED":
      return {
        label: "Locked",
        pillClass: "bg-gray-100 text-[#64748B]",
        isLocked: true,
      };
    case "TODO":
    default:
      return {
        label: "To Do",
        pillClass: "bg-gray-100 text-[#64748B]",
        isLocked: false,
      };
  }
};

const getTaskGradeMeta = (
  task: IWorkExperienceTask,
  stageLocked: boolean
): {
  label: string;
  pillClass: string;
  effectiveStatus: TaskStatus;
  hasSubmission: boolean;
} => {
  const hasSubmission = Boolean(
    task.latestSubmission ||
      (Array.isArray(task.submissions) && task.submissions.length > 0)
  );
  const effectiveStatus: TaskStatus =
    task.gradeStatus ||
    (task.latestSubmission?.passed === false
      ? "NEEDS_IMPROVEMENT"
      : task.latestSubmission?.passed === true ||
        task.isCompleted ||
        task.completed ||
        task.status === "completed"
      ? "PASSED"
      : "PENDING");

  if (stageLocked) {
    return {
      label: "Locked",
      pillClass: "bg-gray-100 text-[#64748B]",
      effectiveStatus,
      hasSubmission,
    };
  }

  switch (effectiveStatus) {
    case "PASSED":
      return {
        label: "Passed",
        pillClass: "bg-[#E8FAF0] text-[#10B981]",
        effectiveStatus,
        hasSubmission,
      };
    case "NEEDS_IMPROVEMENT":
      return {
        label: "Needs Improvement",
        pillClass: "bg-[#FFFBEB] text-[#B54708] border border-[#FEF3C7]",
        effectiveStatus,
        hasSubmission,
      };
    case "PENDING":
    default:
      return hasSubmission
        ? {
            label: "Pending Review",
            pillClass: "bg-[#F2F4FF] text-[#5160E7]",
            effectiveStatus: "PENDING",
            hasSubmission: true,
          }
        : {
            label: "Pending",
            pillClass: "bg-gray-100 text-[#64748B]",
            effectiveStatus: "PENDING",
            hasSubmission: false,
          };
  }
};

export default function WorkExperienceWork({
  workexperienceId,
  isAllCompleted: isAllCompletedProp = false,
}: WorkExperienceWorkProps) {
  const router = useRouter();
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [isEarlyPayModalOpen, setIsEarlyPayModalOpen] = useState(false);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [lockedStageTitle, setLockedStageTitle] = useState<string | undefined>(
    undefined
  );

  const { data: progressData, isLoading: isProgressLoading } =
    useWorkExperienceProgress(workexperienceId);

  const experience = progressData?.workExperience ?? null;

  const derived = useMemo(
    () => deriveExperienceProgress(progressData),
    [progressData]
  );

  const stages = derived.activeStages;
  const isAllCompleted = isAllCompletedProp || derived.isAllCompleted;

  // Default to currentStage (or first unlocked stage / first stage)
  const activeStageId = useMemo(() => {
    if (
      selectedStageId &&
      stages.some(
        (stage) =>
          stage._id === selectedStageId && stage.progress !== "LOCKED"
      )
    ) {
      return selectedStageId;
    }
    if (
      progressData?.currentStage?._id &&
      stages.some((stage) => stage._id === progressData.currentStage?._id)
    ) {
      return progressData.currentStage._id;
    }
    const firstUnlocked = stages.find((stage) => stage.progress !== "LOCKED");
    return firstUnlocked?._id ?? stages[0]?._id ?? null;
  }, [selectedStageId, stages, progressData?.currentStage?._id]);

  const activeStage: IWorkExperienceStage | null =
    stages.find((stage) => stage._id === activeStageId) || stages[0] || null;

  const isActiveStageLocked = activeStage?.progress === "LOCKED";
  const tasksToDisplay: IWorkExperienceTask[] = Array.isArray(
    activeStage?.tasks
  )
    ? activeStage.tasks
    : [];

  const handleStageSelect = (stage: IWorkExperienceStage) => {
    if (stage.progress === "LOCKED") {
      setLockedStageTitle(stage.title);
      setIsUnlockModalOpen(true);
      return;
    }
    setSelectedStageId(stage._id);
  };

  const handleLockedAction = (stageTitle?: string) => {
    setLockedStageTitle(stageTitle);
    setIsUnlockModalOpen(true);
  };

  const totalDurationWeeks = useMemo(
    () =>
      stages.reduce(
        (acc, stage) => acc + (typeof stage.duration === "number" ? stage.duration : 0),
        0
      ),
    [stages]
  );

  const discountedPriceText = formatDiscountedExperiencePrice(
    experience?.pricing,
    10
  );
  const fullPriceText = formatExperiencePrice(experience?.pricing);

  return (
    <div className="w-full flex flex-col gap-8 font-inter">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl md:text-3xl font-bold text-[#1D1348] tracking-tight">
            My Work
          </h2>
          <p className="text-xs sm:text-sm text-[#475467]">
            Complete staged, real-world tasks to build your experience and
            skills.
          </p>
        </div>

        {/* Early-bird 10% savings shortcut when Stage 1 is still free and later stages are locked */}
        {!isProgressLoading && derived.isEarlyPaymentEligible && (
          <Button
            type="button"
            onPress={() => setIsEarlyPayModalOpen(true)}
            startContent={<RiFlashlightFill size={16} />}
            className="bg-[#F2F4FF] hover:bg-[#EEF0FF] border border-[#EEF0FF] text-[#5160E7] rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors h-auto min-h-[40px] w-fit"
          >
            Pay Early &amp; Save 10%
            {discountedPriceText ? ` (${discountedPriceText})` : ""}
          </Button>
        )}
      </div>

      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ================= LEFT COLUMN: Work Stages Stepper ================= */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-gray-100 p-6 flex flex-col shadow-xs">
          <div className="flex flex-col mb-6">
            <h3 className="text-base font-bold text-[#1D1348]">Work Stages</h3>
            <span className="text-xs text-[#475467] mt-0.5">
              {stages.length} {stages.length === 1 ? "stage" : "stages"} •
              Self-paced
            </span>
          </div>

          {isProgressLoading ? (
            <div className="flex flex-col gap-4">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="flex items-center justify-between gap-3 p-2"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <Skeleton className="w-5 h-5 rounded-full shrink-0" />
                    <Skeleton className="h-4 w-3/4 rounded-lg" />
                  </div>
                  <Skeleton className="h-5 w-16 rounded-full shrink-0" />
                </div>
              ))}
            </div>
          ) : stages.length === 0 ? (
            <p className="text-xs sm:text-sm text-[#475467] py-4">
              No stages available for this work experience yet.
            </p>
          ) : (
            <div className="flex flex-col">
              {stages.map((stage, idx) => {
                const isSelected = stage._id === activeStageId;
                const stageProgress: StageProgress = stage.progress || "TODO";
                const meta = getStageStatusMeta(stageProgress);
                const isLast = idx === stages.length - 1;

                return (
                  <div key={stage._id} className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => handleStageSelect(stage)}
                      aria-label={
                        meta.isLocked
                          ? `${stage.title} (Locked — click to unlock)`
                          : `${stage.title} (${meta.label})`
                      }
                      className={`w-full text-left flex items-center justify-between gap-3 p-2.5 rounded-xl transition-all cursor-pointer ${
                        isSelected && !meta.isLocked
                          ? "bg-[#F2F4FF]"
                          : meta.isLocked
                          ? "hover:bg-[#F2F4FF]/40 opacity-85"
                          : "hover:bg-gray-50/80"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {stageProgress === "COMPLETED" ? (
                          <RiCheckboxCircleFill
                            size={20}
                            className="text-[#10B981] shrink-0"
                          />
                        ) : stageProgress === "IN_PROGRESS" ? (
                          <RiRecordCircleFill
                            size={20}
                            className="text-[#5160E7] shrink-0"
                          />
                        ) : stageProgress === "LOCKED" ? (
                          <RiLock2Line
                            size={19}
                            className="text-[#64748B] shrink-0"
                          />
                        ) : (
                          <RiRadioButtonLine
                            size={20}
                            className="text-[#3A3A3C] shrink-0"
                          />
                        )}

                        <span
                          className={`text-xs sm:text-sm truncate ${
                            isSelected && !meta.isLocked
                              ? "font-bold text-[#5160E7]"
                              : stageProgress === "COMPLETED"
                              ? "font-medium text-[#1C1C1E]"
                              : stageProgress === "LOCKED"
                              ? "font-medium text-[#64748B]"
                              : "text-[#3A3A3C]"
                          }`}
                        >
                          {stage.title}
                        </span>
                      </div>

                      {/* Stage Progress Status Pill */}
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${meta.pillClass}`}
                      >
                        {meta.isLocked && <RiLock2Line size={12} />}
                        <span>{meta.label}</span>
                      </span>
                    </button>

                    {/* Vertical connecting line */}
                    {!isLast && (
                      <div className="w-0.5 h-6 bg-gray-200 ml-5 my-0.5" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ================= RIGHT COLUMN: Stage Tasks & Banners ================= */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Completed Success Banner */}
          {isAllCompleted ? (
            <div className="bg-[#E8FAF0]/60 border border-[#A6F4C5] rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-start gap-6 shadow-xs">
              <div className="w-16 h-16 rounded-full bg-[#10B981] text-white flex items-center justify-center text-3xl shrink-0 shadow-sm">
                <RiCheckLine size={32} />
              </div>

              <div className="flex flex-col gap-2 w-full text-center sm:text-left">
                <h3 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                  Work Experience Completed!
                </h3>
                <p className="text-xs sm:text-sm text-[#475467] leading-relaxed max-w-xl">
                  You&apos;ve successfully completed all stages and tasks for
                  this work experience.
                </p>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-3">
                  <Button
                    variant="bordered"
                    className="bg-white border border-[#ECEBF0] text-[#1D1348] rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold hover:bg-gray-50 transition-colors shadow-xs h-auto min-h-[40px]"
                  >
                    Share with Friends
                  </Button>

                  <Button
                    type="button"
                    onPress={() => setIsCertModalOpen(true)}
                    className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px] cursor-pointer"
                  >
                    Request Certificate
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            /* Active Stage Header & Progress */
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-2">
              <div className="flex flex-col gap-1.5 max-w-lg">
                {isProgressLoading ? (
                  <>
                    <Skeleton className="h-6 w-56 rounded-lg" />
                    <Skeleton className="h-4 w-80 rounded-lg mt-1" />
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-xl font-bold text-[#1D1348] tracking-tight">
                        {activeStage?.title || ""}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                      {activeStage?.description || ""}
                    </p>
                  </>
                )}
              </div>

              {/* <div className="flex flex-col gap-1 sm:w-56 shrink-0">
                <div className="flex items-center justify-between text-xs font-semibold text-[#1D1348]">
                  <span>
                    {passedTasksCount} of {totalTasks}{" "}
                    {totalTasks === 1 ? "task" : "tasks"} passed
                  </span>
                  <span>{stageCompletionPercent}%</span>
                </div>
                <div className="w-full h-2 bg-[#EBEBF5] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#5160E7] rounded-full transition-all duration-300"
                    style={{ width: `${stageCompletionPercent}%` }}
                  />
                </div>
              </div> */}
            </div>
          )}

          {/* Tasks in this Stage */}
          <div className="flex flex-col gap-4">
            <h4 className="text-base font-bold text-[#1D1348]">
              Tasks in this stage
            </h4>

            {isProgressLoading ? (
              <div className="flex flex-col gap-3">
                {[1, 2].map((item) => (
                  <div
                    key={item}
                    className="bg-white rounded-2xl border border-gray-100 p-5 flex items-center justify-between gap-4 shadow-xs"
                  >
                    <div className="flex flex-col gap-2 flex-1">
                      <Skeleton className="h-4 w-48 rounded-lg" />
                      <Skeleton className="h-3.5 w-3/4 rounded-lg" />
                    </div>
                    <Skeleton className="h-6 w-20 rounded-full shrink-0" />
                  </div>
                ))}
              </div>
            ) : tasksToDisplay.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center shadow-xs">
                <p className="text-xs sm:text-sm text-[#475467]">
                  {activeStage?.progress === "COMPLETED"
                    ? "This stage is completed."
                    : "No tasks have been added to this stage yet."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {tasksToDisplay.map((task, idx) => {
                  const taskId = task._id || task.id || String(idx);
                  const taskUrl = `/dashboard/workexperience/${workexperienceId}/work/${taskId}`;
                  const gradeMeta = getTaskGradeMeta(task, isActiveStageLocked);

                  const getActionItems = () => {
                    if (isActiveStageLocked) {
                      return [
                        {
                          key: "unlock_stage",
                          label: "Unlock Stage",
                          href: "",
                        },
                      ];
                    }
                    if (gradeMeta.effectiveStatus === "PASSED") {
                      return [
                        {
                          key: "view_submission",
                          label: "View Submission",
                          href: `${taskUrl}/submission`,
                        },
                        {
                          key: "view_feedback",
                          label: "View Feedback",
                          href: `${taskUrl}/feedback`,
                        },
                        {
                          key: "view_details",
                          label: "View Details",
                          href: taskUrl,
                        },
                      ];
                    }
                    if (gradeMeta.effectiveStatus === "NEEDS_IMPROVEMENT") {
                      const taskSubmissionId =
                        task.latestSubmission?._id ||
                        task.latestSubmission?.id ||
                        "";
                      return [
                        {
                          key: "view_feedback",
                          label: "View Feedback",
                          href: `${taskUrl}/feedback`,
                        },
                        {
                          key: "resubmit_task",
                          label: "Resubmit Task",
                          href: taskSubmissionId
                            ? `${taskUrl}/submission?submissionId=${encodeURIComponent(
                                taskSubmissionId
                              )}`
                            : `${taskUrl}/resubmit`,
                        },
                        {
                          key: "view_details",
                          label: "View Details",
                          href: taskUrl,
                        },
                      ];
                    }
                    if (gradeMeta.hasSubmission) {
                      return [
                        {
                          key: "view_submission",
                          label: "View Submission",
                          href: `${taskUrl}/submission`,
                        },
                        {
                          key: "view_feedback",
                          label: "View Feedback",
                          href: `${taskUrl}/feedback`,
                        },
                        {
                          key: "view_details",
                          label: "View Details",
                          href: taskUrl,
                        },
                      ];
                    }
                    return [
                      {
                        key: "view_details",
                        label: "View Details",
                        href: taskUrl,
                      },
                      {
                        key: "submit_task",
                        label: "Submit Task",
                        href: `${taskUrl}/submission`,
                      },
                    ];
                  };

                  const actionItems = getActionItems();

                  return (
                    <div
                      key={taskId}
                      className="bg-white rounded-2xl border border-gray-100 p-5 flex items-center justify-between gap-4 shadow-xs hover:border-gray-200 transition-all"
                    >
                      {/* Task Info */}
                      {isActiveStageLocked ? (
                        <button
                          type="button"
                          onClick={() => handleLockedAction(activeStage?.title)}
                          className="flex items-start gap-3 flex-1 text-left group cursor-pointer"
                        >
                          <div className="w-8 h-8 rounded-full bg-gray-100 text-[#64748B] flex items-center justify-center shrink-0 mt-0.5">
                            <RiLock2Line size={16} />
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-sm sm:text-base font-bold text-[#101828] group-hover:text-[#5160E7] transition-colors">
                              {task.title}
                            </span>
                            <span className="text-xs sm:text-sm text-[#475467] line-clamp-2">
                              {task.description}
                            </span>
                          </div>
                        </button>
                      ) : (
                        <Link
                          href={taskUrl}
                          className="flex flex-col gap-1 flex-1 group"
                        >
                          <span className="text-sm sm:text-base font-bold text-[#101828] group-hover:text-[#5160E7] transition-colors">
                            {task.title}
                          </span>
                          <span className="text-xs sm:text-sm text-[#475467] line-clamp-2">
                            {task.description}
                          </span>
                        </Link>
                      )}

                      {/* Task Status Pill & More Actions */}
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${gradeMeta.pillClass}`}
                        >
                          {isActiveStageLocked && <RiLock2Line size={12} />}
                          <span>{gradeMeta.label}</span>
                        </span>

                        <Popover
                          placement="bottom-end"
                          offset={6}
                          showArrow={false}
                        >
                          <PopoverTrigger>
                            <button
                              type="button"
                              aria-label="More task options"
                              className="p-1.5 text-gray-400 hover:text-[#1D1348] hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                            >
                              <RiMore2Fill size={18} />
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="p-1.5 min-w-[160px] bg-white rounded-xl border border-gray-100 shadow-md">
                            <div className="flex flex-col w-full py-0.5">
                              {actionItems.map((action) => (
                                <button
                                  key={action.key}
                                  type="button"
                                  onClick={() => {
                                    if (action.key === "unlock_stage") {
                                      handleLockedAction(activeStage?.title);
                                      return;
                                    }
                                    router.push(action.href);
                                  }}
                                  className="w-full text-left px-3 py-2 text-xs sm:text-sm font-medium text-[#1D1348] hover:text-[#5160E7] hover:bg-[#F2F4FF] rounded-lg transition-colors cursor-pointer"
                                >
                                  {action.label}
                                </button>
                              ))}
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Help Box: "Need help with this stage?" */}
          <div className="rounded-2xl border border-[#5160E7] bg-[#F2F4FF] p-5 sm:p-6 mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h5 className="font-bold text-sm sm:text-base text-[#1D1348]">
                Need help with this stage?
              </h5>
              <p className="text-xs sm:text-sm text-[#475467]">
                Check the resources, review examples or ask your team in
                Messages.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                as={Link}
                href={`/dashboard/workexperience/${workexperienceId}/resources`}
                variant="bordered"
                className="bg-white border border-[#ECEBF0] text-[#1D1348] rounded-full px-5 py-2 text-xs sm:text-sm font-semibold hover:bg-gray-50 transition-colors shadow-xs h-auto min-h-[38px]"
              >
                View Resources
              </Button>

              <Button
                as={Link}
                href={`/dashboard/workexperience/${workexperienceId}/messages`}
                variant="bordered"
                className="bg-white border border-[#ECEBF0] text-[#1D1348] rounded-full px-5 py-2 text-xs sm:text-sm font-semibold hover:bg-gray-50 transition-colors shadow-xs h-auto min-h-[38px]"
              >
                Ask a Question
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Request Certificate Modal */}
      <RequestCertificateModal
        isOpen={isCertModalOpen}
        onOpenChange={setIsCertModalOpen}
        details={{
          workExperience: experience?.type?.name || "Work Experience",
          industry: experience?.industry?.name || "",
          experienceLevel: experience?.level?.beginnerName || "Beginner",
          duration:
            totalDurationWeeks > 0
              ? `${totalDurationWeeks} ${
                  totalDurationWeeks === 1 ? "week" : "weeks"
                }`
              : undefined,
          issuanceFee: fullPriceText || "₦5,000",
        }}
      />

      {/* Early-Bird 10% Discount Payment Modal */}
      <EarlyPaymentDiscountModal
        isOpen={isEarlyPayModalOpen}
        onOpenChange={setIsEarlyPayModalOpen}
        workExperienceId={workexperienceId}
        pricing={experience?.pricing}
      />

      {/* Unlock Full Work Experience Modal (Locked Stage / Stage 2+) */}
      <UnlockExperienceModal
        isOpen={isUnlockModalOpen}
        onOpenChange={setIsUnlockModalOpen}
        workExperienceId={workexperienceId}
        pricing={experience?.pricing}
        lockedStageTitle={lockedStageTitle}
      />
    </div>
  );
}

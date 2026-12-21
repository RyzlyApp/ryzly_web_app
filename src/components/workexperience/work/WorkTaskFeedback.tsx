"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import moment from "moment";
import { Avatar, Button, Skeleton } from "@heroui/react";
import { RiCheckLine, RiTimeLine } from "react-icons/ri";
import {
  useSingleTask,
  useWorkExperienceProgress,
} from "@/hook/useWorkExperience";
import type {
  IGradingHistoryEntry,
  IWorkExperienceTaskSubmission,
  TaskStatus,
} from "@/helper/model/workExperience";

export type TaskFeedbackStatus = "needs_improvement" | "passed";

interface WorkTaskFeedbackProps {
  workexperienceId: string;
  workId: string;
  initialStatus?: TaskFeedbackStatus;
  feedback?: string | null;
  submission?: IWorkExperienceTaskSubmission | null;
  gradeStatus?: TaskStatus;
  passed?: boolean;
  gradingHistory?: IGradingHistoryEntry[];
  isLoading?: boolean;
  reviewerName?: string;
  reviewerRole?: string;
}

export default function WorkTaskFeedback({
  workexperienceId,
  workId,
  feedback: feedbackProp,
  submission: submissionProp,
  gradeStatus: gradeStatusProp,
  passed: passedProp,
  gradingHistory: gradingHistoryProp,
  isLoading: isLoadingProp,
  reviewerName = "Manager",
  reviewerRole = "Reviewer",
}: WorkTaskFeedbackProps) {
  const [copied, setCopied] = useState(false);

  const hasPassedDataProps =
    submissionProp !== undefined ||
    feedbackProp !== undefined ||
    gradeStatusProp !== undefined ||
    gradingHistoryProp !== undefined;

  const { data: task, isLoading: isTaskLoading } = useSingleTask(
    hasPassedDataProps ? null : workId
  );
  const { data: progressData, isLoading: isProgressLoading } =
    useWorkExperienceProgress(hasPassedDataProps ? undefined : workexperienceId);
  const isLoading =
    typeof isLoadingProp === "boolean"
      ? isLoadingProp
      : !hasPassedDataProps && isTaskLoading && isProgressLoading;

  const progressTask = useMemo(() => {
    const stages = progressData?.workExperience?.stages ?? [];
    for (const stage of stages) {
      const found = (stage.tasks ?? []).find(
        (t) => (t._id || t.id) === workId
      );
      if (found) return found;
    }
    return null;
  }, [progressData, workId]);

  const latestSubmission = useMemo(() => {
    if (submissionProp !== undefined) return submissionProp;
    if (progressTask?.latestSubmission) return progressTask.latestSubmission;
    const subs = task?.submissions;
    if (!Array.isArray(subs) || subs.length === 0) return null;
    return subs[subs.length - 1];
  }, [submissionProp, progressTask, task]);

  const gradingHistory = useMemo(() => {
    if (Array.isArray(gradingHistoryProp)) return gradingHistoryProp;
    return Array.isArray(latestSubmission?.gradingHistory)
      ? latestSubmission.gradingHistory
      : [];
  }, [gradingHistoryProp, latestSubmission]);

  const latestGradeEntry =
    gradingHistory.length > 0
      ? gradingHistory[gradingHistory.length - 1]
      : null;

  const gradeStatus =
    gradeStatusProp || progressTask?.gradeStatus || task?.gradeStatus;
  const normalizedStatus = (latestSubmission?.status || "").toLowerCase();
  const resolvedPassed =
    typeof passedProp === "boolean"
      ? passedProp
      : typeof latestSubmission?.passed === "boolean"
      ? latestSubmission.passed
      : latestGradeEntry?.passed;

  const isNeedsImprovement =
    gradeStatus === "NEEDS_IMPROVEMENT" ||
    resolvedPassed === false ||
    normalizedStatus === "needs_improvement" ||
    normalizedStatus === "revision_requested" ||
    normalizedStatus === "rejected";
  const isPassed =
    !isNeedsImprovement &&
    (gradeStatus === "PASSED" ||
      resolvedPassed === true ||
      normalizedStatus === "passed" ||
      normalizedStatus === "approved" ||
      normalizedStatus === "completed");

  const feedbackComment =
    feedbackProp ||
    latestSubmission?.feedback ||
    latestGradeEntry?.feedback ||
    latestSubmission?.reviewerComment ||
    "";
  const gradedAtLabel = latestGradeEntry?.gradedAt
    ? moment(latestGradeEntry.gradedAt).format("MMM D, YYYY • h:mm A")
    : latestSubmission?.updatedAt && (isPassed || isNeedsImprovement)
    ? moment(latestSubmission.updatedAt).format("MMM D, YYYY • h:mm A")
    : "";
  const hasFeedback = Boolean(feedbackComment || isNeedsImprovement || isPassed);

  const displayReviewerName =
    latestSubmission?.reviewer?.name ||
    (latestSubmission?.reviewer?.firstName
      ? `${latestSubmission.reviewer.firstName} ${
          latestSubmission.reviewer.lastName || ""
        }`.trim()
      : reviewerName);
  const displayReviewerRole = latestSubmission?.reviewer?.role || reviewerRole;
  const displayReviewerAvatar =
    latestSubmission?.reviewer?.avatarUrl ||
    latestSubmission?.reviewer?.profilePicture;

  const strengths = Array.isArray(latestSubmission?.strengths)
    ? latestSubmission.strengths
    : [];
  const improvements = Array.isArray(latestSubmission?.improvements)
    ? latestSubmission.improvements
    : Array.isArray(latestSubmission?.revisionInstructions)
    ? latestSubmission.revisionInstructions
    : [];
  const suggestion = latestSubmission?.suggestion || "";

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  if (isLoading) {
    return (
      <div className="w-full flex flex-col gap-6 font-inter">
        <Skeleton className="h-6 w-36 rounded-lg" />
        <Skeleton className="h-28 w-full rounded-3xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-6 font-inter">
      {/* 1. Header Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h3 className="text-base sm:text-lg font-bold text-[#1D1348]">
          Task Feedback
        </h3>
      </div>

      {!hasFeedback ? (
        /* Pending / No Feedback Yet State */
        <div className="bg-white rounded-3xl border border-gray-100 p-8 sm:p-10 shadow-xs flex flex-col items-center justify-center text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shadow-xs">
            <RiTimeLine size={24} />
          </div>
          <h4 className="text-base font-bold text-[#1D1348]">
            {latestSubmission ? "Awaiting Review" : "No feedback yet"}
          </h4>
          <p className="text-xs sm:text-sm text-[#475467] max-w-md leading-relaxed">
            {latestSubmission
              ? "Your submission has been received and is waiting for reviewer feedback."
              : "Submit your task first to receive feedback from your manager."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              as={Link}
              href={`/dashboard/workexperience/${workexperienceId}/work/${workId}/submission`}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold shadow-xs h-auto min-h-[40px]"
            >
              {latestSubmission ? "View Submission" : "Go to Submission"}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* 2. Feedback Status Banner */}
          {isNeedsImprovement ? (
            /* Needs Improvement Banner */
            <div className="bg-[#FFFAEB] border border-[#FFFAEB] rounded-3xl p-5 sm:p-6 flex items-center gap-4 shadow-xs">
              <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-full bg-[#EA580C] text-white flex items-center justify-center shrink-0 font-bold text-2xl">
                !
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-base sm:text-lg font-bold text-[#DC6803]">
                  Needs Improvement
                </span>
                <span className="text-xs sm:text-sm text-[#3A3A3C] font-normal leading-relaxed mt-0.5">
                  Your submission doesn&apos;t fully meet the task requirements. Review
                  the feedback below, make the necessary changes, and resubmit.
                </span>
              </div>
            </div>
          ) : (
            /* Passed Green Banner */
            <div className="bg-[#D1FADF] border border-[#D1FADF] rounded-3xl p-5 sm:p-6 flex items-center gap-4 shadow-xs">
              <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#039855]" />
                <span className="absolute -top-1 left-2 w-1 h-1 rounded-full bg-[#039855]" />
                <span className="absolute bottom-0 -left-1 w-1.5 h-1.5 rounded-full bg-[#039855]" />
                <div className="w-11 h-11 rounded-full bg-[#039855] text-white flex items-center justify-center shadow-xs">
                  <RiCheckLine size={24} className="stroke-[1.5]" />
                </div>
              </div>

              <div className="flex flex-col">
                <span className="text-lg sm:text-[22px] font-bold text-[#054F31]">
                  Passed
                </span>
                <span className="text-xs sm:text-sm text-[#039855] font-medium leading-relaxed mt-1">
                  Great work! Your submission meets the requirements for this task.
                </span>
              </div>
            </div>
          )}

          {/* 3. Reviewer Feedback Card */}
          {feedbackComment && (
            <div className="bg-white rounded-3xl border border-gray-100 p-5 sm:p-6 shadow-xs flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm sm:text-base font-bold text-[#101828]">
                  Reviewer Feedback
                </h4>
                {gradedAtLabel && (
                  <span className="text-xs text-[#64748B] font-medium">
                    {gradedAtLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <Avatar
                  name={displayReviewerName}
                  src={displayReviewerAvatar}
                  className="w-10 h-10 text-xs font-bold shrink-0 bg-[#F2F4FF] text-[#5160E7]"
                />
                <div className="flex flex-col">
                  <span className="text-xs sm:text-sm font-bold text-[#1C1C1E]">
                    {displayReviewerName}
                  </span>
                  <span className="text-xs text-[#3A3A3C] font-medium">
                    {displayReviewerRole}
                  </span>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
                {feedbackComment}
              </p>
            </div>
          )}

          {/* 3b. Previous Grading History (only shown when multiple review rounds exist) */}
          {gradingHistory.length > 1 && (
            <div className="bg-white rounded-3xl border border-gray-100 p-5 sm:p-6 shadow-xs flex flex-col gap-3">
              <h4 className="text-sm sm:text-base font-bold text-[#101828]">
                Grading History
              </h4>
              <div className="flex flex-col divide-y divide-gray-100">
                {[...gradingHistory].reverse().map((entry, idx) => (
                  <div
                    key={entry._id || idx}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          entry.passed
                            ? "bg-[#E8FAF0] text-[#10B981]"
                            : "bg-[#FFFBEB] text-[#B54708] border border-[#FEF3C7]"
                        }`}
                      >
                        {entry.passed ? "Passed" : "Needs Improvement"}
                      </span>
                      {(entry.gradedAt || entry.createdAt) && (
                        <span className="text-xs text-[#64748B]">
                          {moment(entry.gradedAt || entry.createdAt).format(
                            "MMM D, YYYY • h:mm A"
                          )}
                        </span>
                      )}
                    </div>
                    {entry.feedback && (
                      <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                        {entry.feedback}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Dual Insight Cards */}
          {(strengths.length > 0 || improvements.length > 0 || suggestion) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {strengths.length > 0 && (
                <div className="bg-[#FFFAEB] border border-[#FFFAEB] rounded-3xl p-5 sm:p-6 flex flex-col gap-3">
                  <h4 className="text-sm sm:text-base font-bold text-[#1D1348]">
                    What you did well
                  </h4>
                  <div className="flex flex-col gap-2.5">
                    {strengths.map((item, idx) => (
                      <p
                        key={idx}
                        className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed"
                      >
                        {item}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {(improvements.length > 0 || suggestion) && (
                <div className="bg-[#F2F4FF] border border-[#EEF0FF] rounded-3xl p-5 sm:p-6 flex flex-col gap-3">
                  <h4 className="text-sm sm:text-base font-bold text-[#101828]">
                    {isNeedsImprovement ? "What to Improve" : "A small suggestion"}
                  </h4>
                  {improvements.length > 0 ? (
                    <div className="flex flex-col gap-2.5">
                      {improvements.map((item, idx) => (
                        <p
                          key={idx}
                          className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed"
                        >
                          {item}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
                      {suggestion}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 5. Bottom Action CTA */}
          <div className="flex items-center justify-center pt-2 ml-auto">
            {isNeedsImprovement ? (
              <Button
                as={Link}
                href={
                  latestSubmission?._id || latestSubmission?.id
                    ? `/dashboard/workexperience/${workexperienceId}/work/${workId}/submission?submissionId=${encodeURIComponent(
                        latestSubmission._id || latestSubmission.id || ""
                      )}`
                    : `/dashboard/workexperience/${workexperienceId}/work/${workId}/resubmit`
                }
                className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-10 py-3 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[44px]"
              >
                Resubmit Task
              </Button>
            ) : (
              <Button
                type="button"
                onPress={handleShare}
                className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-8 py-3 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[44px]"
              >
                {copied ? "Link Copied!" : "Share Feedback with Friends"}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

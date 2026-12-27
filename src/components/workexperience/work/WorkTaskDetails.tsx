"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Button, Skeleton } from "@heroui/react";
import {
  useSingleTask,
  useWorkExperienceProgress,
  useExperienceSubmissions,
  resolveTaskStageId,
  useResolvedTalentId,
} from "@/hook/useWorkExperience";

interface WorkTaskDetailsProps {
  workexperienceId: string;
  workId: string;
}

export default function WorkTaskDetails({
  workexperienceId,
  workId,
}: WorkTaskDetailsProps) {
  const submissionUrl = `/dashboard/workexperience/${workexperienceId}/work/${workId}/submission`;
  const feedbackUrl = `/dashboard/workexperience/${workexperienceId}/work/${workId}/feedback`;
  const { data: task, isLoading } = useSingleTask(workId);
  const { data: progressData, isLoading: isProgressLoading } =
    useWorkExperienceProgress(workexperienceId);
  const { talentId } = useResolvedTalentId();

  const stageId = useMemo(
    () => resolveTaskStageId(task, progressData, workId),
    [task, progressData, workId]
  );
  const isStageReady = Boolean(stageId) || (!isLoading && !isProgressLoading);

  const { data: submissionsData } = useExperienceSubmissions({
    workExperienceId: workexperienceId,
    stageId: stageId || undefined,
    taskId: workId,
    talentId,
    enabled: Boolean(workexperienceId && workId && talentId && isStageReady),
  });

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
    if (!submissionsData || submissionsData.submissions.length === 0) {
      return null;
    }
    return submissionsData.submissions[0] ?? null;
  }, [submissionsData]);

  const overviewText =
    task?.overview || task?.description || progressTask?.description || "";
  const steps = Array.isArray(task?.steps) ? task.steps.filter(Boolean) : [];
  const deliverableText = task?.expectedDeliverable || task?.deliverable || "";
  const hasSubmission = Boolean(latestSubmission);
  const hasFeedback = Boolean(
    latestSubmission &&
      (latestSubmission.feedback ||
        typeof latestSubmission.passed === "boolean" ||
        (Array.isArray(latestSubmission.gradingHistory) &&
          latestSubmission.gradingHistory.length > 0))
  );

  if (isLoading) {
    return (
      <div className="w-full flex flex-col gap-6 font-inter bg-white p-5 rounded-3xl shadow-xs">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-32 rounded-lg" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-5/6 rounded-md" />
        </div>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-5 w-28 rounded-lg" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-4/5 rounded-md" />
        </div>
        <Skeleton className="h-20 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-8 font-inter bg-white p-5 rounded-3xl shadow-xs">
      {/* 1. Task Overview */}
      <div className="flex flex-col gap-2">
        <h3 className="text-base font-semibold text-[#1D1348]">Task Overview</h3>
        <p className="text-xs sm:text-sm text-[#1C1C1E] leading-relaxed">
          {overviewText || "No task description provided yet."}
        </p>
      </div>

      {/* 2. What to do (Numbered steps) */}
      {steps.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold text-[#1D1348]">What to do</h3>

          <div className="flex flex-col gap-3.5">
            {steps.map((step, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#F2F4FF] text-[#5160E7] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
                  {step}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Expected deliverable Callout */}
      {deliverableText && (
        <div className="bg-[#F2F4FF] rounded-2xl p-4 flex flex-col gap-1.5">
          <h4 className="text-sm font-bold text-[#1D1348]">
            Expected deliverable
          </h4>
          <p className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
            {deliverableText}
          </p>
        </div>
      )}

      {/* 4. Action Button */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        {hasFeedback && (
          <Button
            as={Link}
            href={feedbackUrl}
            variant="bordered"
            className="bg-white border border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[42px]"
          >
            View Feedback
          </Button>
        )}
        <Button
          as={Link}
          href={submissionUrl}
          className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-8 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[42px]"
        >
          {hasSubmission ? "View Submission" : "Submit Task"}
        </Button>
      </div>
    </div>
  );
}

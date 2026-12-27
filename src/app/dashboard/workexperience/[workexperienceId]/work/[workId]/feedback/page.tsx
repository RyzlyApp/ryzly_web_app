"use client";

import React, { useMemo } from "react";
import { useParams } from "next/navigation";
import { WorkTaskFeedback } from "@/components/workexperience";
import {
  useSingleTask,
  useWorkExperienceProgress,
  useExperienceSubmissions,
  resolveTaskStageId,
  useResolvedTalentId,
} from "@/hook/useWorkExperience";
import type {
  IWorkExperienceTaskSubmission,
  TaskStatus,
} from "@/helper/model/workExperience";

export default function WorkTaskFeedbackPage() {
  const params = useParams();
  const workexperienceId =
    (params?.workexperienceId as string) || "product-design";
  const workId = (params?.workId as string) || "task-1";

  const { talentId, isUserLoading } = useResolvedTalentId();
  const { data: task, isLoading: isTaskLoading } = useSingleTask(workId);
  const { data: progressData, isLoading: isProgressLoading } =
    useWorkExperienceProgress(workexperienceId);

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
    talentId,
    enabled: Boolean(workexperienceId && workId && talentId && isStageReady),
  });

  // Strictly use this talent's submissions for this task; empty means no submission yet
  const latestSubmission = useMemo<IWorkExperienceTaskSubmission | null>(() => {
    if (!submissionsData || submissionsData.submissions.length === 0) {
      return null;
    }
    return submissionsData.submissions[0] ?? null;
  }, [submissionsData]);

  const gradingHistory = useMemo(
    () =>
      Array.isArray(latestSubmission?.gradingHistory)
        ? latestSubmission.gradingHistory
        : [],
    [latestSubmission]
  );

  const latestGradeEntry =
    gradingHistory.length > 0
      ? gradingHistory[gradingHistory.length - 1]
      : null;

  const feedbackText = latestSubmission
    ? latestSubmission.feedback ||
      latestGradeEntry?.feedback ||
      latestSubmission.reviewerComment ||
      null
    : null;

  const resolvedPassed = latestSubmission
    ? typeof latestSubmission.passed === "boolean"
      ? latestSubmission.passed
      : latestGradeEntry?.passed
    : undefined;

  const resolvedGradeStatus: TaskStatus | undefined = !latestSubmission
    ? undefined
    : resolvedPassed === true
    ? "PASSED"
    : resolvedPassed === false
    ? "NEEDS_IMPROVEMENT"
    : "PENDING";

  const waitingForSubmissions = Boolean(
    talentId && (!isStageReady || isSubmissionsLoading)
  );
  const isPageLoading =
    !latestSubmission &&
    (isUserLoading ||
      waitingForSubmissions ||
      (isTaskLoading && isProgressLoading));

  return (
    <WorkTaskFeedback
      workexperienceId={workexperienceId}
      workId={workId}
      submission={latestSubmission}
      feedback={feedbackText}
      gradeStatus={resolvedGradeStatus}
      passed={resolvedPassed}
      gradingHistory={gradingHistory}
      isLoading={isPageLoading}
    />
  );
}

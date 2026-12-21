"use client";

import React, { useMemo } from "react";
import { useParams } from "next/navigation";
import { WorkTaskFeedback } from "@/components/workexperience";
import {
  useSingleTask,
  useWorkExperienceProgress,
} from "@/hook/useWorkExperience";
import type { IWorkExperienceTaskSubmission } from "@/helper/model/workExperience";

export default function WorkTaskFeedbackPage() {
  const params = useParams();
  const workexperienceId =
    (params?.workexperienceId as string) || "product-design";
  const workId = (params?.workId as string) || "task-1";

  const { data: task, isLoading: isTaskLoading } = useSingleTask(workId);
  const { data: progressData, isLoading: isProgressLoading } =
    useWorkExperienceProgress(workexperienceId);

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

  const latestSubmission = useMemo<IWorkExperienceTaskSubmission | null>(() => {
    if (
      progressTask?.latestSubmission &&
      typeof progressTask.latestSubmission === "object"
    ) {
      return progressTask.latestSubmission;
    }
    const rawSubs = task?.submissions;
    if (!Array.isArray(rawSubs) || rawSubs.length === 0) return null;

    const objectSubs = rawSubs.filter(
      (item): item is IWorkExperienceTaskSubmission =>
        typeof item === "object" && item !== null
    );
    if (objectSubs.length > 0) {
      return objectSubs[objectSubs.length - 1];
    }

    const lastEntry = rawSubs[rawSubs.length - 1];
    if (typeof lastEntry === "string" && lastEntry) {
      return { _id: lastEntry };
    }
    return null;
  }, [progressTask, task]);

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

  const feedbackText =
    latestSubmission?.feedback ||
    latestGradeEntry?.feedback ||
    latestSubmission?.reviewerComment ||
    null;

  return (
    <WorkTaskFeedback
      workexperienceId={workexperienceId}
      workId={workId}
      submission={latestSubmission}
      feedback={feedbackText}
      gradeStatus={progressTask?.gradeStatus || task?.gradeStatus}
      passed={latestSubmission?.passed ?? latestGradeEntry?.passed}
      gradingHistory={gradingHistory}
      isLoading={isTaskLoading && isProgressLoading}
    />
  );
}

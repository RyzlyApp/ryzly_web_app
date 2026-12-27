"use client";

import React, { ReactNode, useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { Tabs, Tab, Button, Skeleton } from "@heroui/react";
import { RiArrowLeftLine, RiLock2Line } from "react-icons/ri";
import {
  WorkTaskSidebar,
  UnlockExperienceModal,
} from "@/components/workexperience";
import {
  useSingleTask,
  useWorkExperienceProgress,
  useExperienceSubmissions,
  resolveTaskStageId,
  useResolvedTalentId,
  getActiveStageTasks,
  isTaskFinished,
} from "@/hook/useWorkExperience";
import type { IWorkExperienceTaskSubmission } from "@/helper/model/workExperience";

interface WorkTaskLayoutProps {
  children: ReactNode;
}

export default function WorkTaskLayout({ children }: WorkTaskLayoutProps) {
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();

  const workexperienceId = (params?.workexperienceId as string) || "";
  const workId = (params?.workId as string) || "";

  const basePath = `/dashboard/workexperience/${workexperienceId}/work/${workId}`;

  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [lockedStageTitle, setLockedStageTitle] = useState<string | undefined>(
    undefined
  );

  const { data: task, isLoading: isTaskLoading } = useSingleTask(workId);
  const { data: progressData, isLoading: isProgressLoading } =
    useWorkExperienceProgress(workexperienceId);
  const { talentId } = useResolvedTalentId();

  const stageId = useMemo(
    () => resolveTaskStageId(task, progressData, workId),
    [task, progressData, workId]
  );
  const isStageReady = Boolean(stageId) || (!isTaskLoading && !isProgressLoading);

  const { data: submissionsData, isLoading: isTaskSubmissionsLoading } =
    useExperienceSubmissions({
      workExperienceId: workexperienceId,
      stageId: stageId || undefined,
      taskId: workId,
      talentId,
      enabled: Boolean(workexperienceId && workId && talentId && isStageReady),
    });

  const { data: allSubmissionsData, isLoading: isAllSubmissionsLoading } =
    useExperienceSubmissions({
      workExperienceId: workexperienceId,
      talentId,
      enabled: Boolean(workexperienceId && talentId),
    });

  const submissionsByTaskId = useMemo(() => {
    const map = new Map<string, IWorkExperienceTaskSubmission>();
    const list = allSubmissionsData?.submissions ?? [];
    for (const sub of list) {
      const subTaskId =
        typeof sub.task === "string" ? sub.task : sub.task?._id || "";
      if (subTaskId && !map.has(subTaskId)) {
        map.set(subTaskId, sub);
      }
    }
    return map;
  }, [allSubmissionsData]);

  const experience = progressData?.workExperience ?? null;

  const {
    parentStage,
    prevTaskUrl,
    nextTaskUrl,
    hasNextTask,
    nextLockedStageTitle,
    firstUnfinishedPrevTask,
  } = useMemo(() => {
    const fallbackUrl = `/dashboard/workexperience/${workexperienceId}/work`;
    const allStages = (experience?.stages ?? []).filter(
      (s) => !s.isDeleted && !s.deleted
    );

    let foundStageIndex = -1;
    let foundTaskIndex = -1;

    for (let sIdx = 0; sIdx < allStages.length; sIdx++) {
      const sTasks = getActiveStageTasks(allStages[sIdx]);
      const tIdx = sTasks.findIndex((t) => (t._id || t.id) === workId);
      if (tIdx >= 0) {
        foundStageIndex = sIdx;
        foundTaskIndex = tIdx;
        break;
      }
    }

    if (foundStageIndex < 0) {
      return {
        parentStage: null,
        progressTask: null,
        prevTaskUrl: fallbackUrl,
        nextTaskUrl: fallbackUrl,
        hasNextTask: false,
        nextLockedStageTitle: undefined,
        firstUnfinishedPrevTask: null as { taskId: string; title: string } | null,
      };
    }

    const stage = allStages[foundStageIndex];
    const stageTasks = getActiveStageTasks(stage);
    const currentProgressTask = stageTasks[foundTaskIndex] || null;

    let unfinishedPrev: { taskId: string; title: string } | null = null;
    for (let sIdx = 0; sIdx <= foundStageIndex; sIdx++) {
      const checkStage = allStages[sIdx];
      if (checkStage.progress === "LOCKED") break;
      const checkTasks = getActiveStageTasks(checkStage);
      const upperBound =
        sIdx === foundStageIndex ? foundTaskIndex : checkTasks.length;
      for (let tIdx = 0; tIdx < upperBound; tIdx++) {
        const checkTask = checkTasks[tIdx];
        const checkTaskId = checkTask._id || checkTask.id || "";
        const checkSub = checkTaskId
          ? submissionsByTaskId.get(checkTaskId) ?? null
          : null;
        if (!isTaskFinished(checkTask, checkSub)) {
          unfinishedPrev = {
            taskId: checkTaskId,
            title: checkTask.title || "Previous Task",
          };
          break;
        }
      }
      if (unfinishedPrev) break;
    }

    const prevTaskInStage = stageTasks[foundTaskIndex - 1];
    const nextTaskInStage = stageTasks[foundTaskIndex + 1];

    let resolvedPrevUrl = fallbackUrl;
    if (prevTaskInStage) {
      resolvedPrevUrl = `/dashboard/workexperience/${workexperienceId}/work/${
        prevTaskInStage._id || prevTaskInStage.id
      }`;
    } else {
      for (let sIdx = foundStageIndex - 1; sIdx >= 0; sIdx--) {
        const prevStage = allStages[sIdx];
        const prevStageTasks = getActiveStageTasks(prevStage);
        if (prevStage.progress !== "LOCKED" && prevStageTasks.length > 0) {
          const lastPrevTask = prevStageTasks[prevStageTasks.length - 1];
          resolvedPrevUrl = `/dashboard/workexperience/${workexperienceId}/work/${
            lastPrevTask._id || lastPrevTask.id
          }`;
          break;
        }
      }
    }

    let resolvedNextUrl = fallbackUrl;
    let resolvedHasNext = false;
    let lockedNextTitle: string | undefined;

    if (nextTaskInStage) {
      resolvedNextUrl = `/dashboard/workexperience/${workexperienceId}/work/${
        nextTaskInStage._id || nextTaskInStage.id
      }`;
      resolvedHasNext = true;
    } else {
      for (let sIdx = foundStageIndex + 1; sIdx < allStages.length; sIdx++) {
        const nextStage = allStages[sIdx];
        if (nextStage.progress === "LOCKED") {
          lockedNextTitle = nextStage.title;
          break;
        }
        const nextStageTasks = getActiveStageTasks(nextStage);
        if (nextStageTasks.length > 0) {
          const firstNextTask = nextStageTasks[0];
          resolvedNextUrl = `/dashboard/workexperience/${workexperienceId}/work/${
            firstNextTask._id || firstNextTask.id
          }`;
          resolvedHasNext = true;
          break;
        }
      }
    }

    return {
      parentStage: stage,
      progressTask: currentProgressTask,
      prevTaskUrl: resolvedPrevUrl,
      nextTaskUrl: resolvedNextUrl,
      hasNextTask: resolvedHasNext,
      nextLockedStageTitle: lockedNextTitle,
      firstUnfinishedPrevTask: unfinishedPrev,
    };
  }, [experience, workexperienceId, workId, submissionsByTaskId]);

  const stageTitle =
    (typeof task?.stage === "object" && task.stage?.title) ||
    parentStage?.title ||
    "";

  // Determine active tab based on pathname
  const activeTabFromPath = pathname.endsWith("/feedback")
    ? "feedback"
    : pathname.endsWith("/submission") || pathname.endsWith("/resubmit")
    ? "submission"
    : "details";

  const [selectedTab, setSelectedTab] = useState<string>(activeTabFromPath);

  useEffect(() => {
    setSelectedTab(activeTabFromPath);
  }, [activeTabFromPath]);

  const handleTabChange = (key: string) => {
    setSelectedTab(key);
    if (key === "feedback") {
      router.push(`${basePath}/feedback`);
    } else if (key === "submission") {
      router.push(`${basePath}/submission`);
    } else {
      router.push(basePath);
    }
  };

  const latestSubmission = useMemo(() => {
    if (!submissionsData || submissionsData.submissions.length === 0) {
      return null;
    }
    return submissionsData.submissions[0] ?? null;
  }, [submissionsData]);

  const isResubmit = pathname.endsWith("/resubmit");

  const sidebarStatus = useMemo(() => {
    if (isResubmit) return "needs_improvement" as const;

    if (!latestSubmission) {
      return "pending" as const;
    }

    const history = Array.isArray(latestSubmission.gradingHistory)
      ? latestSubmission.gradingHistory
      : [];
    const latestHistoryEntry =
      history.length > 0 ? history[history.length - 1] : null;
    const resolvedPassed =
      typeof latestSubmission.passed === "boolean"
        ? latestSubmission.passed
        : latestHistoryEntry?.passed;

    if (resolvedPassed === false) {
      return "needs_improvement" as const;
    }
    if (resolvedPassed === true) {
      return "completed" as const;
    }

    const subStatus = (latestSubmission.status || "").toLowerCase();
    if (
      subStatus === "needs_improvement" ||
      subStatus === "revision_requested" ||
      subStatus === "rejected"
    ) {
      return "needs_improvement" as const;
    }
    if (
      subStatus === "passed" ||
      subStatus === "approved" ||
      subStatus === "completed"
    ) {
      return "completed" as const;
    }

    return "pending_review" as const;
  }, [isResubmit, latestSubmission]);

  const isCurrentTaskFinished = sidebarStatus === "completed";
  const hasAnyNextTarget = hasNextTask || Boolean(nextLockedStageTitle);
  const canProceedToNext = isCurrentTaskFinished && hasAnyNextTarget;
  const isBlockedByPreviousTask =
    !isProgressLoading &&
    !isTaskSubmissionsLoading &&
    !isAllSubmissionsLoading &&
    Boolean(firstUnfinishedPrevTask) &&
    !latestSubmission &&
    !isCurrentTaskFinished;

  return (
    <div className="w-full flex flex-col gap-6 font-inter">
      {/* 1. Top Navigation Bar: Back link & Prev/Next actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <Link
          href={`/dashboard/workexperience/${workexperienceId}/work`}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#5160E7] hover:underline transition-colors group"
        >
          <RiArrowLeftLine
            size={18}
            className="group-hover:-translate-x-0.5 transition-transform text-[#5160E7]"
          />
          <span>Back to My Work</span>
        </Link>

        <div className="flex items-center gap-3">
          <Button
            as={Link}
            href={prevTaskUrl}
            variant="bordered"
            className="border-[#ECEBF0] bg-white text-[#101828] hover:bg-gray-50 rounded-full px-5 py-2 text-xs sm:text-sm font-semibold transition-colors h-auto min-h-[38px]"
          >
            Previous Task
          </Button>

          {!canProceedToNext ? (
            <Button
              type="button"
              isDisabled
              title={
                hasAnyNextTarget
                  ? "Finish and pass the current task to unlock the next task"
                  : "No further tasks available"
              }
              startContent={
                hasAnyNextTarget ? <RiLock2Line size={14} /> : undefined
              }
              className="bg-[#1D1348]/40 text-white rounded-full px-6 py-2 text-xs sm:text-sm font-semibold h-auto min-h-[38px] cursor-not-allowed"
            >
              Next Task
            </Button>
          ) : nextLockedStageTitle ? (
            <Button
              type="button"
              onPress={() => {
                setLockedStageTitle(nextLockedStageTitle);
                setIsUnlockModalOpen(true);
              }}
              className="bg-[#1D1348] hover:bg-[#101828] text-white rounded-full px-6 py-2 text-xs sm:text-sm font-semibold transition-colors h-auto min-h-[38px]"
            >
              Next Task
            </Button>
          ) : (
            <Button
              as={Link}
              href={nextTaskUrl}
              className="bg-[#1D1348] hover:bg-[#101828] text-white rounded-full px-6 py-2 text-xs sm:text-sm font-semibold transition-colors h-auto min-h-[38px]"
            >
              Next Task
            </Button>
          )}
        </div>
      </div>

      {/* 2. Task Stage Breadcrumb & Header Title */}
      {isTaskLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-32 rounded-md" />
          <Skeleton className="h-7 w-72 rounded-lg" />
          <Skeleton className="h-4 w-96 max-w-full rounded-md" />
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {stageTitle && (
            <span className="text-xs sm:text-xs font-semibold text-[#64748B]">
              {stageTitle}
            </span>
          )}
          <h1 className="text-2xl sm:text-2xl font-bold text-[#1D1348] tracking-tight">
            {task?.title || "Task Details"}
          </h1>
          {task?.description && (
            <p className="text-xs sm:text-sm text-[#3A3A3C] mt-0.5">
              {task.description}
            </p>
          )}
        </div>
      )}

      {isBlockedByPreviousTask && firstUnfinishedPrevTask ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-8 sm:p-10 flex flex-col items-center text-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#F2F4FF] border border-[#EEF0FF] text-[#5160E7] flex items-center justify-center">
            <RiLock2Line size={24} />
          </div>
          <div className="flex flex-col gap-1.5 max-w-md">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1348]">
              Complete the previous task first
            </h2>
            <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
              You need to finish and pass{" "}
              <span className="font-semibold text-[#101828]">
                {firstUnfinishedPrevTask.title}
              </span>{" "}
              before you can work on this task.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
            <Button
              as={Link}
              href={`/dashboard/workexperience/${workexperienceId}/work/${firstUnfinishedPrevTask.taskId}`}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold h-auto min-h-[40px]"
            >
              Go to Previous Task
            </Button>
            <Button
              as={Link}
              href={`/dashboard/workexperience/${workexperienceId}/work`}
              variant="bordered"
              className="border-[#ECEBF0] bg-white text-[#101828] hover:bg-gray-50 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold h-auto min-h-[40px]"
            >
              Back to My Work
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* 3. Sub-Navigation Tabs */}
          <div className="w-full">
            <Tabs
              selectedKey={selectedTab}
              onSelectionChange={(key) => handleTabChange(String(key))}
              variant="underlined"
              aria-label="Task Sub-Navigation"
              classNames={{
                tabList: "gap-12 w-full p-0 px-6 rounded-3xl relative bg-white",
                cursor: "w-full bg-[#5160E7] h-0.5",
                tab: "max-w-fit px-0 py-3.5 h-auto text-xs sm:text-sm font-medium",
                tabContent:
                  "group-data-[selected=true]:font-bold group-data-[selected=true]:text-[#101828] text-[#475467]",
              }}
            >
              <Tab key="details" title="Task Details" />
              <Tab key="submission" title="Submission" />
              <Tab key="feedback" title="Feedback" />
            </Tabs>
          </div>

          {/* 4. Two-Column Layout: Left Content + Right Persistent Sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
            {/* Main Content Area */}
            <div className="lg:col-span-8 w-full">{children}</div>

            {/* Right Sidebar */}
            <aside className="lg:col-span-4 w-full">
              <WorkTaskSidebar
                status={sidebarStatus}
                dueText={task?.dueText || task?.dueDate}
                estimatedHours={task?.estimatedHours}
                resources={task?.resources}
                workexperienceId={workexperienceId}
                workId={workId}
              />
            </aside>
          </div>
        </>
      )}

      {/* Unlock Full Experience Modal when next stage is locked */}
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

"use client";

import React, { ReactNode, useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { Tabs, Tab, Button, Skeleton } from "@heroui/react";
import { RiArrowLeftLine } from "react-icons/ri";
import {
  WorkTaskSidebar,
  UnlockExperienceModal,
} from "@/components/workexperience";
import {
  useSingleTask,
  useWorkExperienceProgress,
} from "@/hook/useWorkExperience";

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
  const { data: progressData } = useWorkExperienceProgress(workexperienceId);

  const experience = progressData?.workExperience ?? null;

  const { parentStage, progressTask, prevTaskUrl, nextTaskUrl, nextLockedStageTitle } =
    useMemo(() => {
      const fallbackUrl = `/dashboard/workexperience/${workexperienceId}/work`;
      const allStages = experience?.stages ?? [];

      let foundStageIndex = -1;
      let foundTaskIndex = -1;

      for (let sIdx = 0; sIdx < allStages.length; sIdx++) {
        const sTasks = allStages[sIdx].tasks ?? [];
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
          nextLockedStageTitle: undefined,
        };
      }

      const stage = allStages[foundStageIndex];
      const stageTasks = stage.tasks ?? [];
      const currentProgressTask = stageTasks[foundTaskIndex] || null;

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
          if (
            prevStage.progress !== "LOCKED" &&
            prevStage.tasks &&
            prevStage.tasks.length > 0
          ) {
            const lastPrevTask = prevStage.tasks[prevStage.tasks.length - 1];
            resolvedPrevUrl = `/dashboard/workexperience/${workexperienceId}/work/${
              lastPrevTask._id || lastPrevTask.id
            }`;
            break;
          }
        }
      }

      let resolvedNextUrl = fallbackUrl;
      let lockedNextTitle: string | undefined;

      if (nextTaskInStage) {
        resolvedNextUrl = `/dashboard/workexperience/${workexperienceId}/work/${
          nextTaskInStage._id || nextTaskInStage.id
        }`;
      } else {
        for (let sIdx = foundStageIndex + 1; sIdx < allStages.length; sIdx++) {
          const nextStage = allStages[sIdx];
          if (nextStage.progress === "LOCKED") {
            lockedNextTitle = nextStage.title;
            break;
          }
          if (nextStage.tasks && nextStage.tasks.length > 0) {
            const firstNextTask = nextStage.tasks[0];
            resolvedNextUrl = `/dashboard/workexperience/${workexperienceId}/work/${
              firstNextTask._id || firstNextTask.id
            }`;
            break;
          }
        }
      }

      return {
        parentStage: stage,
        progressTask: currentProgressTask,
        prevTaskUrl: resolvedPrevUrl,
        nextTaskUrl: resolvedNextUrl,
        nextLockedStageTitle: lockedNextTitle,
      };
    }, [experience, workexperienceId, workId]);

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
    if (progressTask?.latestSubmission) return progressTask.latestSubmission;
    const subs = task?.submissions;
    if (!Array.isArray(subs) || subs.length === 0) return null;
    return subs[subs.length - 1];
  }, [progressTask, task]);

  const isResubmit = pathname.endsWith("/resubmit");

  const sidebarStatus = useMemo(() => {
    if (isResubmit) return "needs_improvement" as const;

    const gradeStatus = progressTask?.gradeStatus || task?.gradeStatus;
    if (gradeStatus === "NEEDS_IMPROVEMENT" || latestSubmission?.passed === false) {
      return "needs_improvement" as const;
    }
    if (gradeStatus === "PASSED" || latestSubmission?.passed === true) {
      return "completed" as const;
    }

    const subStatus = (latestSubmission?.status || "").toLowerCase();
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
      subStatus === "completed" ||
      task?.isCompleted ||
      task?.completed ||
      task?.status === "completed"
    ) {
      return "completed" as const;
    }
    if (latestSubmission) {
      return "pending_review" as const;
    }
    if (gradeStatus === "PENDING") {
      return "pending" as const;
    }
    return "in_progress" as const;
  }, [isResubmit, latestSubmission, progressTask, task]);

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

          {nextLockedStageTitle ? (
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

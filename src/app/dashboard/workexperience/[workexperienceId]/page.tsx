"use client";

import React, { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import moment from "moment";
import { useAtom } from "jotai";
import { userAtom } from "@/helper/atom/user";
import {
  WorkExperienceOverview,
  ActivityFeedItem,
  TeamUpdateItem,
  EarlyPaymentDiscountModal,
  UnlockExperienceModal,
} from "@/components/workexperience";
import {
  useWorkExperienceProgress,
  useTeamStandups,
  deriveExperienceProgress,
  formatDiscountedExperiencePrice,
} from "@/hook/useWorkExperience";
import { IStandup } from "@/helper/model/workExperience";

export default function WorkExperienceOverviewPage() {
  const params = useParams();
  const router = useRouter();
  const workexperienceId = params?.workexperienceId as string;

  const [isEarlyPayModalOpen, setIsEarlyPayModalOpen] = useState(false);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [lockedStageTitle, setLockedStageTitle] = useState<string | undefined>(
    undefined
  );

  const [userState] = useAtom(userAtom);
  const user = userState?.data;

  const { data: progressData } = useWorkExperienceProgress(workexperienceId);
  const { data: teamStandupsData } = useTeamStandups(workexperienceId);
  const experience = progressData?.workExperience ?? null;

  const progress = useMemo(
    () => deriveExperienceProgress(progressData),
    [progressData]
  );

  const recentActivity: ActivityFeedItem[] = useMemo(() => {
    const events: Array<{ timestamp: number; item: ActivityFeedItem }> = [];

    for (const stage of progress.activeStages) {
      for (const task of stage.tasks ?? []) {
        const submission = task.latestSubmission;
        if (!submission) continue;

        const taskTitle = task.title || "Task";
        const history = Array.isArray(submission.gradingHistory)
          ? submission.gradingHistory
          : [];

        if (history.length > 0) {
          for (const entry of history) {
            const gradedAt = entry.gradedAt || entry.createdAt || submission.updatedAt;
            const ts = gradedAt ? new Date(gradedAt).getTime() : 0;
            events.push({
              timestamp: ts,
              item: {
                id: `${entry._id || submission._id || task._id}-grade`,
                title: entry.passed
                  ? `Passed: ${taskTitle}`
                  : `Revision requested: ${taskTitle}`,
                subtitle: entry.feedback || stage.title,
                timeAgo: gradedAt ? moment(gradedAt).fromNow() : "",
              },
            });
          }
        } else if (typeof submission.passed === "boolean" || submission.feedback) {
          const tsDate = submission.updatedAt || submission.createdAt;
          events.push({
            timestamp: tsDate ? new Date(tsDate).getTime() : 0,
            item: {
              id: `${submission._id || task._id}-review`,
              title: submission.passed
                ? `Passed: ${taskTitle}`
                : `Reviewed: ${taskTitle}`,
              subtitle: submission.feedback || stage.title,
              timeAgo: tsDate ? moment(tsDate).fromNow() : "",
            },
          });
        }

        if (submission.createdAt) {
          events.push({
            timestamp: new Date(submission.createdAt).getTime(),
            item: {
              id: `${submission._id || task._id}-submitted`,
              title: `Submitted: ${taskTitle}`,
              subtitle: stage.title,
              timeAgo: moment(submission.createdAt).fromNow(),
            },
          });
        }
      }
    }

    return events
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 4)
      .map((entry) => entry.item);
  }, [progress.activeStages]);

  const teamUpdates: TeamUpdateItem[] = useMemo(() => {
    const rawStandups: IStandup[] =
      teamStandupsData?.standups && teamStandupsData.standups.length > 0
        ? teamStandupsData.standups
        : (teamStandupsData?.members ?? [])
            .map((m) => m.latestStandup)
            .filter((s): s is IStandup => Boolean(s));

    return rawStandups.slice(0, 3).map((standup) => {
      const talentObj =
        typeof standup.talent === "object" && standup.talent !== null
          ? standup.talent
          : null;
      const fullName = talentObj
        ? `${talentObj.firstName} ${talentObj.lastName}`.trim()
        : "Team Member";

      const message = standup.nextWork
        ? `${standup.previousWork} • Next: ${standup.nextWork}`
        : standup.previousWork;

      return {
        id: standup._id,
        name: fullName || "Team Member",
        role: talentObj?.role || "Team Member",
        avatarUrl: talentObj?.profilePicture,
        timeAgo: standup.createdAt ? moment(standup.createdAt).fromNow() : "",
        message,
      };
    });
  }, [teamStandupsData]);

  // Derive first name from authenticated user
  const userFirstName =
    user?.fullName?.split(" ")?.[0] || user?.firstName || "there";

  const targetWorkUrl = progress.currentTaskId
    ? `/dashboard/workexperience/${workexperienceId}/work/${progress.currentTaskId}`
    : `/dashboard/workexperience/${workexperienceId}/work`;

  const handleOpenCurrentTask = () => {
    if (progress.currentStageLocked) {
      setLockedStageTitle(progress.currentStage?.title);
      setIsUnlockModalOpen(true);
      return;
    }
    router.push(targetWorkUrl);
  };

  return (
    <div className="w-full flex flex-col gap-6 font-inter">
      {/* Tab Content: Overview View */}
      <WorkExperienceOverview
        userName={userFirstName}
        isEmpty={progress.completedStagesCount === 0}
        points={0}
        streakDays={0}
        overallCompletion={progress.progressPercentage}
        stages={progress.stages}
        currentTask={progress.currentTask}
        currentStageDetails={progress.currentStageDetails}
        recentActivity={recentActivity}
        teamUpdates={teamUpdates}
        showEarlyPaymentBanner={progress.isEarlyPaymentEligible}
        earlyDiscountPriceText={formatDiscountedExperiencePrice(
          experience?.pricing,
          10
        )}
        onOpenEarlyPayment={() => setIsEarlyPayModalOpen(true)}
        onLockedStageClick={(stage) => {
          setLockedStageTitle(stage.name);
          setIsUnlockModalOpen(true);
        }}
        onContinueTask={handleOpenCurrentTask}
        onViewTaskDetails={handleOpenCurrentTask}
        onViewAllTeamUpdates={() =>
          router.push(
            `/dashboard/workexperience/${workexperienceId}/standups?tab=team`
          )
        }
      />

      <EarlyPaymentDiscountModal
        isOpen={isEarlyPayModalOpen}
        onOpenChange={setIsEarlyPayModalOpen}
        workExperienceId={workexperienceId}
        pricing={experience?.pricing}
      />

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

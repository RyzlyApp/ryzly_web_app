"use client";

import React, { useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAtom } from "jotai";
import { userAtom } from "@/helper/atom/user";
import { WorkExperienceOverview } from "@/components/workexperience";
import {
  useSingleWorkExperience,
  deriveExperienceProgress,
} from "@/hook/useWorkExperience";

export default function WorkExperienceOverviewPage() {
  const params = useParams();
  const router = useRouter();
  const workexperienceId = params?.workexperienceId as string;

  const [userState] = useAtom(userAtom);
  const user = userState?.data;

  const { data: experience } = useSingleWorkExperience(workexperienceId);

  const progress = useMemo(
    () => deriveExperienceProgress(experience),
    [experience]
  );

  // Derive first name from authenticated user
  const userFirstName =
    user?.fullName?.split(" ")?.[0] || user?.firstName || "there";

  const targetWorkUrl = progress.currentTaskId
    ? `/dashboard/workexperience/${workexperienceId}/work/${progress.currentTaskId}`
    : `/dashboard/workexperience/${workexperienceId}/work`;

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
        recentActivity={[]}
        teamUpdates={[]}
        onContinueTask={() => router.push(targetWorkUrl)}
        onViewTaskDetails={() => router.push(targetWorkUrl)}
        onViewAllTeamUpdates={() =>
          router.push(`/dashboard/workexperience/${workexperienceId}/team`)
        }
      />
    </div>
  );
}

"use client";

import React, { use, Suspense } from "react";
import { WorkExperienceOnboardingFlow } from "@/components/workexperience";

interface WorkExperienceOnboardingPageProps {
  params: Promise<{
    workexperienceId: string;
  }>;
}

export default function WorkExperienceOnboardingPage({
  params,
}: WorkExperienceOnboardingPageProps) {
  const resolvedParams = use(params);
  const workexperienceId = resolvedParams.workexperienceId;

  return (
    <div className="w-full">
      <Suspense
        fallback={
          <div className="w-full min-h-[400px] flex items-center justify-center font-inter text-[#475467] text-sm">
            Loading onboarding...
          </div>
        }
      >
        <WorkExperienceOnboardingFlow workexperienceId={workexperienceId} />
      </Suspense>
    </div>
  );
}

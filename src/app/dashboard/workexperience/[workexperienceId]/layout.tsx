"use client";

import React, { ReactNode, useMemo, useState } from "react";
import { useParams, usePathname } from "next/navigation";
import {
  WorkExperienceHeader,
  WorkExperienceTabs,
  SwitchExperienceModal,
  ChangeIndustryModal,
  EarlyPaymentDiscountModal,
  EnrolledExperience,
} from "@/components/workexperience";
import {
  useWorkExperienceProgress,
  usePublishedWorkExperience,
  deriveExperienceProgress,
  formatExperiencePrice,
} from "@/hook/useWorkExperience";

interface WorkExperienceDetailLayoutProps {
  children: ReactNode;
}

export default function WorkExperienceDetailLayout({
  children,
}: WorkExperienceDetailLayoutProps) {
  const params = useParams();
  const pathname = usePathname();
  const workexperienceId = params?.workexperienceId as string;

  const [isSwitchModalOpen, setIsSwitchModalOpen] = useState(false);
  const [isChangeIndustryOpen, setIsChangeIndustryOpen] = useState(false);
  const [selectedIndustryOverride, setSelectedIndustryOverride] = useState<string | null>(null);
  const [dismissedEarlyPayId, setDismissedEarlyPayId] = useState<string | null>(null);

  const { data: progressData } = useWorkExperienceProgress(workexperienceId);
  const { data: publishedExperiences } = usePublishedWorkExperience();
  const experience = progressData?.workExperience ?? null;

  const progress = useMemo(
    () => deriveExperienceProgress(progressData),
    [progressData]
  );

  const experienceTitle = experience?.type?.name
    ? `${experience.type.name} Work Experience`
    : "";
  const companyName = experience?.company?.name?.trim() || "";
  const currentIndustry =
    selectedIndustryOverride || experience?.industry?.name || "";
  const isActive = experience ? experience.status === "published" : false;
  const accessFeeText = formatExperiencePrice(experience?.pricing);

  const switchableExperiences: EnrolledExperience[] | undefined = useMemo(() => {
    if (!publishedExperiences || publishedExperiences.length === 0) {
      return undefined;
    }
    return publishedExperiences.map((exp) => {
      const expProgress = deriveExperienceProgress(exp);
      return {
        id: exp._id,
        title: exp.type?.name
          ? `${exp.type.name} Work Experience`
          : "Work Experience",
        company: exp.company?.name?.trim() || "",
        industry: exp.industry?.name || "",
        stageNumber: expProgress.completedStagesCount,
        totalStages: expProgress.totalStages,
        progressPercentage: expProgress.progressPercentage,
        isCurrent: exp._id === workexperienceId,
      };
    });
  }, [publishedExperiences, workexperienceId]);

  // Check if we are inside a specific task route e.g. /work/[workId] or standalone submit / detail sub-pages
  const isTaskView =
    pathname.includes("/work/") &&
    Boolean(pathname.split("/work/")[1]?.split("/")[0]);
  const isStandupSubmit = pathname.includes("/standups/submit");
  const isPerformanceSubPage =
    pathname.includes("/performance/points") ||
    pathname.includes("/performance/salary");
  const isOnboarding = pathname.includes("/onboarding");

  if (isTaskView || isStandupSubmit || isPerformanceSubPage || isOnboarding) {
    return (
      <div className="w-full flex flex-col font-inter pt-6 px-4 sm:px-6 lg:px-[28px] pb-16">
        {children}
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-6 font-inter pt-[36px] px-[28px] pb-16">
      {/* Persistent Header Banner */}
      <WorkExperienceHeader
        title={experienceTitle}
        companyName={companyName}
        industryName={currentIndustry}
        isActive={isActive}
        currentStageNumber={progress.completedStagesCount}
        totalStages={progress.totalStages}
        progressPercentage={progress.progressPercentage}
        onSwitchExperience={() => setIsSwitchModalOpen(true)}
        onChangeIndustry={() => setIsChangeIndustryOpen(true)}
      />

      {/* Persistent Sub-Navigation Tabs with Route Navigation */}
      <WorkExperienceTabs workexperienceId={workexperienceId} />

      {/* Dynamic Tab Page Content */}
      <div className="w-full pt-2">{children}</div>

      {/* Switch Experience Modal */}
      <SwitchExperienceModal
        isOpen={isSwitchModalOpen}
        onOpenChange={setIsSwitchModalOpen}
        currentExperienceId={workexperienceId}
        experiences={switchableExperiences}
      />

      {/* Change Industry Modal with Nested Payment Step */}
      <ChangeIndustryModal
        isOpen={isChangeIndustryOpen}
        onOpenChange={setIsChangeIndustryOpen}
        workExperienceName={experience?.type?.name || ""}
        currentIndustryId={currentIndustry.toLowerCase()}
        accessFeeText={accessFeeText}
        onPaymentSuccess={(newIndustry) => setSelectedIndustryOverride(newIndustry)}
      />

      {/* Early-Bird 10% Discount Payment Modal — open until explicitly closed */}
      <EarlyPaymentDiscountModal
        isOpen={
          progress.isEarlyPaymentEligible &&
          dismissedEarlyPayId !== workexperienceId
        }
        onOpenChange={(open) => {
          if (!open) {
            setDismissedEarlyPayId(workexperienceId);
          }
        }}
        workExperienceId={workexperienceId}
        pricing={experience?.pricing}
        onTryFirstStageFree={() => setDismissedEarlyPayId(workexperienceId)}
        onPaymentSuccess={() => setDismissedEarlyPayId(workexperienceId)}
      />
    </div>
  );
}

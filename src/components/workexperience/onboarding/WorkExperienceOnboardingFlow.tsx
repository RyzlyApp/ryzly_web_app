"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Button, Avatar, Chip, Skeleton, Tabs, Tab } from "@heroui/react";
import {
  RiArrowLeftLine,
  RiBuilding4Line,
  RiBriefcaseLine,
  RiBarChart2Line,
  RiGiftLine,
  RiCheckLine,
  RiRecordCircleFill,
  RiFocus3Line,
  RiMessage3Line,
  RiLightbulbLine,
  RiMacbookLine,
  RiArrowRightLine,
  RiUserLine,
  RiBarChartBoxLine,
  RiBriefcase4Line,
  RiCursorLine,
  RiFileTextLine,
} from "react-icons/ri";
import { FiCalendar, FiCheck } from "react-icons/fi";
import {
  createTrackDetail,
  getTrackDetail,
} from "@/components/workexp/track-detail/trackData";
import JoinWorkExpModal from "@/components/workexp/track-detail/JoinWorkExpModal";
import {
  useSingleWorkExperience,
  useWorkExperienceProgress,
  useJoinedWorkExperiences,
  deriveExperienceProgress,
  useSignedUrl,
} from "@/hook/useWorkExperience";
import { EarlyPaymentDiscountModal } from "../modals";

const STAGE_ICONS = [
  RiUserLine,
  RiBarChartBoxLine,
  RiBriefcase4Line,
  RiCursorLine,
  RiFileTextLine,
];

export interface WorkExperienceOnboardingFlowProps {
  workexperienceId: string;
  programTitle?: string;
  programDescription?: string;
  companiesCount?: number;
}

export type OnboardingStep =
  | "intro"
  | "level"
  | "welcome"
  | "manager"
  | "workplace";

const normalizeCompare = (value?: string | null): string =>
  (value || "").trim().toLowerCase().replace(/\s+/g, " ");

const getCompanyInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "WE";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

export default function WorkExperienceOnboardingFlow({
  workexperienceId = "product-design",
}: WorkExperienceOnboardingFlowProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Derive step from searchParams (default to "intro")
  const rawStep = searchParams.get("step");
  const validSteps: OnboardingStep[] = [
    "intro",
    "level",
    "welcome",
    "manager",
    "workplace",
  ];
  const currentStep: OnboardingStep = validSteps.includes(
    rawStep as OnboardingStep
  )
    ? (rawStep as OnboardingStep)
    : "intro";

  const workspaceUrl = `/dashboard/workexperience/${workexperienceId}`;

  // Fetch live work experience and progress by ID
  const isObjectId = /^[a-f\d]{24}$/i.test(workexperienceId || "");
  const { data: experienceData, isLoading: isExperienceLoading } =
    useSingleWorkExperience(isObjectId ? workexperienceId : undefined);
  const { data: progressData, isLoading: isProgressLoading } =
    useWorkExperienceProgress(isObjectId ? workexperienceId : undefined);
  const { data: joinedExperiences = [] } = useJoinedWorkExperiences();

  const resolvedExperience =
    experienceData || progressData?.workExperience || null;
  const resolvedExperienceId = resolvedExperience?._id || workexperienceId;

  const isAlreadyJoined = useMemo(
    () =>
      joinedExperiences.some(
        (entry) => entry.workExperienceId?._id === resolvedExperienceId
      ),
    [joinedExperiences, resolvedExperienceId]
  );

  const progress = useMemo(
    () => deriveExperienceProgress(progressData),
    [progressData]
  );

  const trackDetail = useMemo(
    () =>
      createTrackDetail(resolvedExperience || getTrackDetail(workexperienceId)),
    [resolvedExperience, workexperienceId]
  );

  // Active non-deleted stages
  const activeStages = useMemo(
    () =>
      (trackDetail.stages || []).filter(
        (stage) => !stage.isDeleted && !stage.deleted
      ),
    [trackDetail.stages]
  );

  const totalWeeks = useMemo(
    () =>
      activeStages.reduce(
        (acc, stage) =>
          acc + (typeof stage.duration === "number" && stage.duration > 0 ? stage.duration : 1),
        0
      ),
    [activeStages]
  );

  const durationLabel =
    totalWeeks > 0
      ? `${totalWeeks} ${totalWeeks === 1 ? "week" : "weeks"}`
      : trackDetail.durationText || trackDetail.duration;

  // Resolve the single active experience level from the work experience payload
  const activeLevelInfo = useMemo(() => {
    const lvl = resolvedExperience?.level || trackDetail.level;
    const useAdvancedOnly =
      lvl?.beginnerEnabled === false && Boolean(lvl?.advancedEnabled);

    const key: "beginner" | "advanced" = useAdvancedOnly
      ? "advanced"
      : "beginner";
    const name = useAdvancedOnly
      ? lvl?.advancedName?.trim() || "Advanced"
      : lvl?.beginnerName?.trim() || "Beginner";
    const gains =
      (useAdvancedOnly ? lvl?.advancedGains : lvl?.beginnerGains)?.trim() ||
      trackDetail.whatTalents?.trim() ||
      trackDetail.description?.trim() ||
      "";

    return { key, name, gains };
  }, [resolvedExperience?.level, trackDetail]);

  // Signed URLs for cover image and company logo
  const coverKey = resolvedExperience?.coverImage || trackDetail.coverImage;
  const { data: signedCoverUrl } = useSignedUrl(coverKey);
  const heroImageSrc = signedCoverUrl || trackDetail.heroImage;

  const companyLogoKey =
    resolvedExperience?.company?.logo || trackDetail.company?.logo;
  const { data: signedCompanyLogoUrl } = useSignedUrl(companyLogoKey);

  const [activeSectionTab, setActiveSectionTab] = useState<string>(
    "intro-who-is-this-for"
  );
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isEarlyPayModalOpen, setIsEarlyPayModalOpen] = useState(false);

  // Deduplicated "What You'll Gain" entries (avoids repeating identical text or company description)
  const gainItems = useMemo(() => {
    const candidates: Array<{ title: string; description: string } | null> = [
      trackDetail.whatTalents?.trim()
        ? {
            title: "Practical experience",
            description: trackDetail.whatTalents.trim(),
          }
        : null,
      activeLevelInfo.gains
        ? {
            title: activeLevelInfo.name,
            description: activeLevelInfo.gains,
          }
        : null,
    ];

    const seen = new Set<string>();
    const unique: { title: string; description: string }[] = [];
    for (const item of candidates) {
      if (!item) continue;
      const key = normalizeCompare(item.description);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      unique.push(item);
    }
    return unique;
  }, [trackDetail.whatTalents, activeLevelInfo]);

  const visibleSectionTabs = useMemo(
    () =>
      [
        trackDetail.whoIsFor
          ? { id: "intro-who-is-this-for", label: "Who is this for" }
          : null,
        activeStages.length > 0
          ? { id: "intro-what-you-will-work-on", label: "What you will work on" }
          : null,
        gainItems.length > 0
          ? { id: "intro-what-youll-gain", label: "What you'll gain" }
          : null,
        trackDetail.careers.length > 0
          ? { id: "intro-careers", label: "Careers" }
          : null,
        trackDetail.skills.length > 0
          ? { id: "intro-skills", label: "Skills" }
          : null,
      ].filter(Boolean) as { id: string; label: string }[],
    [trackDetail, activeStages.length, gainItems.length]
  );

  const scrollToSection = (sectionId: string) => {
    setActiveSectionTab(sectionId);
    const elem = document.getElementById(sectionId);
    if (elem) {
      elem.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const navigateToStep = (
    step: OnboardingStep,
    level?: "beginner" | "advanced"
  ) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("step", step);
    if (level) {
      params.set("level", level);
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleFinishOnboarding = () => {
    if (progress.isEarlyPaymentEligible) {
      setIsEarlyPayModalOpen(true);
      return;
    }
    router.push(workspaceUrl);
  };

  const companyName = trackDetail.company?.name?.trim() || "";
  const companyDescription = trackDetail.company?.description?.trim() || "";
  const industryName = trackDetail.industry?.name?.trim() || "";
  const trackName = trackDetail.name;
  const firstStage = activeStages[0] || null;
  const roleSummaryCandidate =
    trackDetail.whatTalents?.trim() || trackDetail.description?.trim() || "";
  const roleSummary =
    normalizeCompare(roleSummaryCandidate) ===
    normalizeCompare(companyDescription)
      ? ""
      : roleSummaryCandidate;

  const isInitialLoading =
    isObjectId &&
    !resolvedExperience &&
    (isExperienceLoading || isProgressLoading);

  const stepBackMap: Record<
    Exclude<OnboardingStep, "intro">,
    { step: OnboardingStep; label: string }
  > = {
    level: { step: "intro", label: "Back to Overview" },
    welcome: { step: "level", label: "Back to Experience Level" },
    manager: { step: "welcome", label: "Back" },
    workplace: { step: "manager", label: "Back to Manager" },
  };

  return (
    <div className="w-full flex flex-col font-inter">
      {/* Top Back Navigation */}
      <div className="w-full flex items-center justify-between pb-6 mb-2 border-b border-gray-100">
        {currentStep === "intro" ? (
          <Link
            href="/dashboard/workexperience"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#5160E7] hover:underline"
          >
            <RiArrowLeftLine size={16} />
            <span>Back to Work Experience</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => navigateToStep(stepBackMap[currentStep].step)}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#5160E7] hover:underline cursor-pointer"
          >
            <RiArrowLeftLine size={16} />
            <span>{stepBackMap[currentStep].label}</span>
          </button>
        )}
      </div>

      {isInitialLoading ? (
        <div className="w-full flex flex-col gap-10 pt-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 flex flex-col gap-4">
              <Skeleton className="h-10 w-3/4 rounded-xl" />
              <Skeleton className="h-4 w-full rounded-lg" />
              <Skeleton className="h-4 w-5/6 rounded-lg" />
              <div className="flex gap-4 mt-2">
                <Skeleton className="h-5 w-24 rounded-lg" />
                <Skeleton className="h-5 w-24 rounded-lg" />
                <Skeleton className="h-5 w-28 rounded-lg" />
              </div>
              <Skeleton className="h-12 w-56 rounded-full mt-4" />
            </div>
            <div className="lg:col-span-5">
              <Skeleton className="w-full h-[250px] sm:h-[310px] rounded-3xl" />
            </div>
          </div>
          <Skeleton className="h-10 w-full max-w-xl rounded-lg" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full max-w-2xl rounded-2xl" />
        </div>
      ) : (
        <>
          {/* ================================================================= */}
          {/* STEP 0: WORK EXPERIENCE OVERVIEW (Matches WorkExpTrackDetail)     */}
          {/* ================================================================= */}
          {currentStep === "intro" && (
            <div className="w-full flex flex-col gap-12 pt-4">
              {/* Top Hero Section */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                <div className="lg:col-span-7 flex flex-col items-start">
                  <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#1D1348] tracking-tight leading-[1.15]">
                    {trackDetail.title}
                  </h1>

                  <p className="mt-4 text-sm sm:text-base text-[#475467] leading-relaxed max-w-xl">
                    {trackDetail.description}
                  </p>

                  {/* Metadata Badges */}
                  <div className="flex flex-wrap items-center gap-4 sm:gap-6 mt-6 text-xs sm:text-sm font-semibold text-[#101828]">
                    {companyName && (
                      <div className="flex items-center gap-1.5">
                        <RiBuilding4Line size={16} className="text-[#475467]" />
                        <span>{companyName}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <FiCalendar size={15} className="text-[#475467]" />
                      <span>{durationLabel}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <RiBriefcaseLine size={16} className="text-[#475467]" />
                      <span>{industryName || "Work on real tasks"}</span>
                    </div>
                  </div>

                  {/* Single Primary CTA */}
                  <Button
                    type="button"
                    color="primary"
                    size="lg"
                    radius="full"
                    onPress={() => {
                      if (isAlreadyJoined) {
                        navigateToStep("level");
                      } else {
                        setIsJoinModalOpen(true);
                      }
                    }}
                    className="mt-7 px-8 py-3 bg-[#5160E7] hover:bg-[#4352D9] text-white font-semibold text-sm sm:text-base shadow-[0_8px_25px_rgba(81,96,231,0.3)] transition-all duration-200"
                  >
                    {trackDetail.buttonLabel}
                  </Button>
                </div>

                {/* Right Hero Image */}
                <div className="lg:col-span-5 relative w-full h-[250px] sm:h-[310px] rounded-3xl overflow-hidden shadow-sm border border-gray-100">
                  <Image
                    src={heroImageSrc}
                    alt={trackDetail.title}
                    fill
                    priority
                    className="object-cover"
                  />
                </div>
              </div>

              {/* Section Tabs */}
              {visibleSectionTabs.length > 0 && (
                <div className="border-b border-gray-200 overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
                  <Tabs
                    aria-label="Section navigation"
                    selectedKey={
                      visibleSectionTabs.some((t) => t.id === activeSectionTab)
                        ? activeSectionTab
                        : visibleSectionTabs[0].id
                    }
                    onSelectionChange={(key) => scrollToSection(String(key))}
                    variant="underlined"
                    color="primary"
                    classNames={{
                      base: "w-full overflow-x-auto scrollbar-hide",
                      tabList:
                        "flex items-center gap-6 sm:gap-10 w-full min-w-max p-0 border-b-0 overflow-x-auto scrollbar-hide",
                      cursor: "w-full bg-[#5160E7] h-0.5",
                      tab: "max-w-fit px-0 pb-3 h-auto text-xs sm:text-sm font-medium text-[#3A3A3C] data-[selected=true]:text-[#5160E7] data-[selected=true]:font-semibold whitespace-nowrap shrink-0",
                      tabContent:
                        "group-data-[selected=true]:text-[#5160E7] text-[#3A3A3C] whitespace-nowrap",
                    }}
                  >
                    {visibleSectionTabs.map((tab) => (
                      <Tab key={tab.id} id={tab.id} title={tab.label} />
                    ))}
                  </Tabs>
                </div>
              )}

              {/* 1. Who Is This For? */}
              {trackDetail.whoIsFor && (
                <section
                  id="intro-who-is-this-for"
                  className="flex flex-col gap-1.5 scroll-mt-24"
                >
                  <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                    Who Is This For?
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475467]">
                    This work experience is for people who want to build real,
                    practical experience in {trackName.toLowerCase()}.
                  </p>
                  <div className="mt-3 p-6 rounded-2xl bg-[#F2F4FF] border border-[#EEF0FF] text-[#475467] text-sm sm:text-[15px] leading-relaxed">
                    {trackDetail.whoIsFor}
                  </div>
                </section>
              )}

              {/* 2. What You'll Work On */}
              {activeStages.length > 0 && (
                <section
                  id="intro-what-you-will-work-on"
                  className="flex flex-col gap-1.5 scroll-mt-24"
                >
                  <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                    What You&apos;ll Work On
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475467]">
                    Take on real-world {trackName.toLowerCase()} tasks similar
                    to what happens on a live team.
                  </p>

                  <div className="flex flex-col gap-4 mt-4 max-w-2xl">
                    {activeStages.map((stage, idx) => {
                      const StageIcon = STAGE_ICONS[idx % STAGE_ICONS.length];
                      return (
                        <div
                          key={stage._id || idx}
                          className="flex items-start gap-4 py-1"
                        >
                          <div className="w-11 h-11 rounded-xl bg-white border border-[#EEF0FF] shadow-[0_1px_4px_rgba(81,96,231,0.08)] text-[#5160E7] flex items-center justify-center shrink-0">
                            <StageIcon size={20} />
                          </div>
                          <div className="flex flex-col gap-0.5 pt-0.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm sm:text-[15px] font-bold text-[#101828]">
                                {stage.title}
                              </h3>
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F2F4FF] text-[#5160E7]">
                                {stage.duration}{" "}
                                {stage.duration === 1 ? "week" : "weeks"}
                              </span>
                            </div>
                            {stage.description && (
                              <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                                {stage.description}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. What You'll Gain */}
              {gainItems.length > 0 && (
                <section
                  id="intro-what-youll-gain"
                  className="flex flex-col gap-1.5 scroll-mt-24"
                >
                  <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                    What You&apos;ll Gain
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475467]">
                    More than just tasks — you&apos;ll leave with real outcomes
                    that move your career forward.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-4">
                    {gainItems.map((item, idx) => (
                      <div key={idx} className="flex flex-col gap-1.5">
                        <h3 className="text-sm sm:text-base font-bold text-[#101828]">
                          {item.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 4. Career Opportunities */}
              {trackDetail.careers.length > 0 && (
                <section
                  id="intro-careers"
                  className="flex flex-col gap-1.5 scroll-mt-24"
                >
                  <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                    Career Opportunities
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475467]">
                    Build the skills and experience for roles such as:
                  </p>

                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    {trackDetail.careers.map((career, idx) => (
                      <Chip
                        key={`${career}-${idx}`}
                        variant="bordered"
                        radius="full"
                        startContent={
                          <span className="w-2 h-2 rounded-full bg-[#5160E7] inline-block ml-1.5" />
                        }
                        classNames={{
                          base: "px-3.5 py-4 border border-[#ECEBF0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] text-[#101828]",
                          content:
                            "text-xs sm:text-sm font-semibold pl-1.5 capitalize",
                        }}
                      >
                        {career}
                      </Chip>
                    ))}
                  </div>
                </section>
              )}

              {/* 5. Skills You'll Build */}
              {trackDetail.skills.length > 0 && (
                <section
                  id="intro-skills"
                  className="flex flex-col gap-1.5 scroll-mt-24"
                >
                  <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                    Skills You&apos;ll Build
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475467]">
                    Build job-ready {trackName.toLowerCase()} skills through
                    hands-on practice.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    {trackDetail.skills.map((skill, idx) => (
                      <Chip
                        key={`${skill}-${idx}`}
                        variant="bordered"
                        radius="full"
                        startContent={
                          <FiCheck size={14} className="text-[#5160E7] ml-1.5" />
                        }
                        classNames={{
                          base: "px-3.5 py-4 border border-[#101828]/70 bg-white text-[#101828]",
                          content:
                            "text-xs sm:text-sm font-medium pl-1.5 capitalize",
                        }}
                      >
                        {skill}
                      </Chip>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* STEP 1: EXPERIENCE LEVEL (Single dynamic card — no Advanced card) */}
          {/* ================================================================= */}
          {currentStep === "level" && (
            <div className="w-full flex flex-col gap-8 pt-2">
              <div className="flex flex-col gap-2 max-w-2xl">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1D1348] tracking-tight">
                  Your experience level
                </h1>
                <p className="text-sm sm:text-base text-[#475467] leading-relaxed">
                  Review your {trackDetail.title.toLowerCase()} track before
                  stepping into your workspace.
                </p>
              </div>

              {/* Single Active Level Card driven by live work experience data */}
              <div className="w-full max-w-2xl rounded-3xl p-6 sm:p-7 bg-white border-2 border-[#5160E7] shadow-md flex flex-col gap-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#F2F4FF] text-[#5160E7]">
                    {industryName || "Guided hands-on track"}
                  </div>
                  <RiRecordCircleFill size={22} className="text-[#5160E7]" />
                </div>

                {/* Level Title & Track Description / Gains */}
                <div className="flex flex-col gap-1.5">
                  <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                    {activeLevelInfo.name}
                  </h2>
                  <p className="text-xs font-semibold text-[#64748B]">
                    {trackDetail.title}
                    {companyName ? ` • ${companyName}` : ""}
                  </p>
                  {activeLevelInfo.gains && (
                    <p className="text-xs sm:text-sm text-[#475467] leading-relaxed pt-1">
                      {activeLevelInfo.gains}
                    </p>
                  )}
                </div>

                {/* Best for (only shown when distinct from gains) */}
                {trackDetail.whoIsFor &&
                  normalizeCompare(trackDetail.whoIsFor) !==
                    normalizeCompare(activeLevelInfo.gains) && (
                    <div className="flex flex-col gap-1 text-xs sm:text-sm bg-[#F2F4FF]/70 border border-[#EEF0FF] rounded-2xl p-4">
                      <span className="font-bold text-[#1D1348]">Best for:</span>
                      <span className="text-[#475467] leading-relaxed">
                        {trackDetail.whoIsFor}
                      </span>
                    </div>
                  )}

                {/* Real Stages from this Work Experience */}
                {activeStages.length > 0 && (
                  <div className="flex flex-col gap-2.5">
                    <span className="text-xs sm:text-sm font-bold text-[#1D1348]">
                      What you&apos;ll work on:
                    </span>
                    <ul className="flex flex-col gap-2.5 text-xs sm:text-sm text-[#475467]">
                      {activeStages.map((stage, idx) => (
                        <li
                          key={stage._id || idx}
                          className="flex items-start gap-2.5"
                        >
                          <RiCheckLine
                            size={16}
                            className="text-[#10B981] mt-0.5 shrink-0"
                          />
                          <div className="flex flex-col gap-0.5">
                            <span className="font-semibold text-[#101828]">
                              {stage.title}
                            </span>
                            {stage.description && (
                              <span className="text-xs text-[#475467] leading-relaxed">
                                {stage.description}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Metadata Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-gray-100">
                  <span className="px-3 py-1 rounded-full bg-gray-50 border border-[#ECEBF0] text-xs font-medium text-[#64748B]">
                    Duration: {durationLabel}
                  </span>
                  {activeStages.length > 0 && (
                    <span className="px-3 py-1 rounded-full bg-gray-50 border border-[#ECEBF0] text-xs font-medium text-[#64748B]">
                      {activeStages.length}{" "}
                      {activeStages.length === 1 ? "stage" : "stages"}
                    </span>
                  )}
                  <span className="px-3 py-1 rounded-full bg-[#E8FAF0] text-[#10B981] text-xs font-semibold">
                    Stage 1 Free
                  </span>
                </div>

                {/* Primary CTA */}
                <Button
                  type="button"
                  onPress={() => navigateToStep("welcome", activeLevelInfo.key)}
                  className="w-full rounded-full py-3 font-semibold text-xs sm:text-sm shadow-xs transition-colors h-auto min-h-[44px] bg-[#5160E7] hover:bg-[#5160E7]/90 text-white"
                >
                  Start for Free
                </Button>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* STEP 2: WELCOME SCREEN                                            */}
          {/* ================================================================= */}
          {currentStep === "welcome" && (
            <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-center pt-4">
              <div className="relative w-full h-[340px] sm:h-[400px] md:h-[480px] rounded-3xl overflow-hidden shadow-sm">
                <Image
                  src={heroImageSrc || "/images/workexperince-sidecolumn.png"}
                  alt={trackDetail.title}
                  fill
                  className="object-cover"
                  priority
                />
              </div>

              <div className="flex flex-col gap-6">
                <div className="flex flex-col gap-3">
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1D1348] tracking-tight">
                    Welcome to your {trackName} work experience.
                  </h1>
                  <p className="text-sm sm:text-base text-[#475467] leading-relaxed">
                    You&apos;re about to step into a simulated{" "}
                    {trackName.toLowerCase()} role
                    {companyName ? ` with ${companyName}` : ""}, work on
                    practical tasks, and build work you can showcase in your
                    portfolio.
                  </p>
                </div>

                {/* Active Level Callout Card */}
                <div className="bg-[#F2F4FF] border border-[#EEF0FF] rounded-2xl p-4 sm:p-5 flex items-start gap-4">
                  <div className="w-9 h-9 rounded-xl bg-white text-[#5160E7] flex items-center justify-center shrink-0 shadow-2xs">
                    <RiBarChart2Line size={20} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-sm font-bold text-[#1D1348]">
                      {activeLevelInfo.name} level • {durationLabel}
                    </h4>
                    <p className="text-xs sm:text-sm text-[#475467] leading-relaxed line-clamp-3">
                      {activeLevelInfo.gains ||
                        `A structured, hands-on ${trackName.toLowerCase()} experience across ${activeStages.length} stages.`}
                    </p>
                  </div>
                </div>

                {/* Free First Stage Callout Card */}
                <div className="bg-white border border-[#ECEBF0] rounded-2xl p-4 sm:p-5 flex items-start gap-4">
                  <div className="w-9 h-9 rounded-xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                    <RiGiftLine size={20} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-sm font-bold text-[#1D1348]">
                      Your first stage is free
                    </h4>
                    <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                      {firstStage
                        ? `Start with Stage 1 (${firstStage.title}) to experience how the workflow and reviews feel before unlocking the full experience.`
                        : "Get a feel for the tasks, reviews, and workflow before you decide to unlock the full experience."}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end pt-2">
                  <Button
                    type="button"
                    onPress={() => navigateToStep("manager")}
                    className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white font-semibold text-xs sm:text-sm rounded-full px-8 py-3 shadow-xs transition-colors h-auto min-h-[44px]"
                  >
                    Meet Your Manager
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* STEP 3: MEET YOUR MANAGER                                         */}
          {/* ================================================================= */}
          {currentStep === "manager" && (
            <div className="w-full flex flex-col gap-8 pt-2">
              <div className="flex flex-col gap-2 max-w-2xl">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1D1348] tracking-tight">
                  Meet Your Manager
                </h1>
                <p className="text-sm sm:text-base text-[#475467] leading-relaxed">
                  You won&apos;t be doing this alone. You&apos;ll work with an
                  experienced {trackName.toLowerCase()} manager who will guide
                  you through each stage, review your submissions, and share
                  actionable feedback.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start pt-2">
                <div className="flex flex-col gap-4">
                  <h3 className="text-base sm:text-lg font-bold text-[#1D1348]">
                    Your manager will:
                  </h3>

                  <div className="flex flex-col gap-3.5">
                    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                        <RiFocus3Line size={20} />
                      </div>
                      <div className="flex flex-col gap-1">
                        <h4 className="text-sm font-bold text-[#1D1348]">
                          Set clear, real-world tasks
                        </h4>
                        <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                          Receive practical briefs that mirror actual{" "}
                          {trackName.toLowerCase()} assignments with clear
                          deliverables.
                        </p>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                        <RiMessage3Line size={20} />
                      </div>
                      <div className="flex flex-col gap-1">
                        <h4 className="text-sm font-bold text-[#1D1348]">
                          Review your work and give feedback
                        </h4>
                        <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                          Every task you submit is reviewed with direct
                          commentary so you can iterate and improve.
                        </p>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                        <RiLightbulbLine size={20} />
                      </div>
                      <div className="flex flex-col gap-1">
                        <h4 className="text-sm font-bold text-[#1D1348]">
                          Support your growth and answer questions
                        </h4>
                        <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                          Stay unblocked through standups, team discussions, and
                          direct messaging.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-6">
                  <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-xs flex flex-col gap-5">
                    <div className="flex items-center gap-4">
                      <div className="relative">
                        <Avatar
                          src="/images/sussan.jpg"
                          name="Programme Manager"
                          className="w-16 h-16 text-large font-bold"
                        />
                        <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#10B981] border-2 border-white" />
                      </div>

                      <div className="flex flex-col gap-1">
                        <h4 className="text-lg font-bold text-[#1D1348]">
                          {trackName} Manager
                        </h4>
                        <p className="text-xs sm:text-sm text-[#475467]">
                          {companyName
                            ? `${companyName} • Programme Reviewer`
                            : "Programme Reviewer"}
                        </p>
                        <span className="inline-flex max-w-fit px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F2F4FF] text-[#5160E7] mt-0.5">
                          Dedicated Feedback &amp; Reviews
                        </span>
                      </div>
                    </div>

                    <div className="bg-[#F2F4FF]/60 border border-[#EEF0FF] rounded-2xl p-4 sm:p-5 text-xs sm:text-sm text-[#475467] italic leading-relaxed">
                      &ldquo;I&apos;m here to guide your work across each stage,
                      review your submissions, and give you the kind of
                      practical feedback you&apos;d get on a real{" "}
                      {trackName.toLowerCase()} team.&rdquo;
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-2">
                    <Button
                      type="button"
                      onPress={() => navigateToStep("workplace")}
                      className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white font-semibold text-xs sm:text-sm rounded-full px-8 py-3 shadow-xs transition-colors h-auto min-h-[44px]"
                    >
                      Meet Your Workplace
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* STEP 4: MEET YOUR WORKPLACE (Live Work Experience & Company Data) */}
          {/* ================================================================= */}
          {currentStep === "workplace" && (
            <div className="w-full flex flex-col gap-8 pt-2">
              <div className="flex flex-col gap-2 max-w-2xl">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1D1348] tracking-tight">
                  Meet Your Workplace
                </h1>
                <p className="text-sm sm:text-base text-[#475467] leading-relaxed">
                  Here&apos;s the workplace and role you&apos;ll be stepping
                  into for your {trackDetail.title.toLowerCase()}.
                </p>
              </div>

              {/* Workplace Main Card */}
              <div className="w-full bg-white rounded-3xl border border-gray-100 p-8 sm:p-10 shadow-xs relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8 min-h-[300px]">
                {/* Left Content */}
                <div className="flex flex-col gap-6 max-w-xl w-full">
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-2xl font-bold text-[#1D1348]">
                        {companyName || trackDetail.title}
                      </h2>
                      {industryName && (
                        <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-[#F2F4FF] text-[#5160E7]">
                          {industryName}
                        </span>
                      )}
                    </div>
                    {companyDescription && (
                      <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                        {companyDescription}
                      </p>
                    )}
                  </div>

                  {/* Role Block */}
                  <div className="flex items-start gap-4 pt-2 border-t border-gray-100">
                    <div className="w-12 h-12 rounded-2xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0 shadow-2xs">
                      <RiMacbookLine size={24} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#5160E7]">
                        YOUR ROLE
                      </span>
                      <h3 className="text-base sm:text-lg font-bold text-[#101828]">
                        {trackName}
                      </h3>
                      {roleSummary && (
                        <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                          {roleSummary}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Concise Track Summary Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-[#F2F4FF] text-[#5160E7] text-xs font-semibold">
                      {activeLevelInfo.name}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-gray-50 border border-[#ECEBF0] text-xs font-medium text-[#64748B]">
                      {activeStages.length}{" "}
                      {activeStages.length === 1 ? "stage" : "stages"}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-gray-50 border border-[#ECEBF0] text-xs font-medium text-[#64748B]">
                      {durationLabel}
                    </span>
                  </div>
                </div>

                {/* Right Graphic: Branded Workplace Lanyard ID Card */}
                <div className="relative flex flex-col items-center justify-center py-4 shrink-0">
                  <div className="w-10 h-10 bg-[#5160E7] rounded-b-md flex items-end justify-center pb-1 shadow-xs z-10">
                    <div className="w-4 h-2 bg-gray-200 rounded-sm border border-gray-400" />
                  </div>

                  <div className="-mt-2 rotate-2 bg-white border border-[#ECEBF0] rounded-2xl p-6 shadow-lg w-64 min-h-[190px] flex flex-col items-center justify-between gap-3 transition-transform hover:rotate-0">
                    <div className="w-8 h-2 rounded-full bg-gray-100 border border-gray-200" />

                    <div className="flex flex-col items-center gap-2 text-center">
                      {signedCompanyLogoUrl ? (
                        <div className="relative w-14 h-14 rounded-2xl overflow-hidden border border-[#EEF0FF] bg-[#F2F4FF]">
                          <Image
                            src={signedCompanyLogoUrl}
                            alt={companyName || trackName}
                            fill
                            className="object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-[#F2F4FF] border border-[#EEF0FF] text-[#5160E7] font-extrabold text-lg flex items-center justify-center">
                          {getCompanyInitials(companyName || trackName)}
                        </div>
                      )}
                      <span className="font-extrabold text-sm sm:text-base text-[#1D1348] tracking-tight">
                        {companyName || trackDetail.title}
                      </span>
                      <span className="text-[11px] font-semibold text-[#5160E7] bg-[#F2F4FF] px-2.5 py-0.5 rounded-full">
                        {trackName}
                      </span>
                    </div>

                    <div className="w-full flex flex-col items-center gap-1 pt-1">
                      <div className="w-32 h-1.5 bg-[#EEF0FF] rounded-full" />
                      <div className="w-20 h-1 bg-gray-100 rounded-full" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Final CTA */}
              <div className="flex items-center justify-end pt-2">
                <Button
                  type="button"
                  onPress={handleFinishOnboarding}
                  className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white font-semibold text-xs sm:text-sm rounded-full px-8 py-3 shadow-xs transition-colors h-auto min-h-[44px] flex items-center gap-2"
                >
                  <span>Let&apos;s Get to Work</span>
                  <RiArrowRightLine size={16} />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Join Work Experience Modal */}
      <JoinWorkExpModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        track={trackDetail}
        workExperienceId={resolvedExperienceId}
      />

      {/* Early-Bird 10% Discount Payment Modal */}
      <EarlyPaymentDiscountModal
        isOpen={isEarlyPayModalOpen}
        onOpenChange={setIsEarlyPayModalOpen}
        workExperienceId={
          progressData?.workExperience?._id ||
          experienceData?._id ||
          workexperienceId
        }
        pricing={
          progressData?.workExperience?.pricing || experienceData?.pricing
        }
        onTryFirstStageFree={() => router.push(workspaceUrl)}
        onPaymentSuccess={() => router.push(workspaceUrl)}
      />
    </div>
  );
}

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
  RiRadioButtonLine,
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
import {
  useSingleWorkExperience,
  useWorkExperienceProgress,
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

export type OnboardingStep = "intro" | "level" | "welcome" | "manager" | "workplace";

export default function WorkExperienceOnboardingFlow({
  workexperienceId = "product-design",
}: WorkExperienceOnboardingFlowProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Derive step from searchParams (default to "intro")
  const rawStep = searchParams.get("step");
  const validSteps: OnboardingStep[] = ["intro", "level", "welcome", "manager", "workplace"];
  const currentStep: OnboardingStep = validSteps.includes(rawStep as OnboardingStep)
    ? (rawStep as OnboardingStep)
    : "intro";

  // Derive level from searchParams (default to "beginner")
  const rawLevel = searchParams.get("level");
  const selectedLevel: "beginner" | "advanced" =
    rawLevel === "advanced" ? "advanced" : "beginner";

  // Destination workspace route
  const workspaceUrl = `/dashboard/workexperience/${workexperienceId}`;

  // Fetch live work experience and progress by ID
  const isObjectId = /^[a-f\d]{24}$/i.test(workexperienceId || "");
  const { data: experienceData, isLoading: isExperienceLoading } =
    useSingleWorkExperience(isObjectId ? workexperienceId : undefined);
  const { data: progressData } = useWorkExperienceProgress(
    isObjectId ? workexperienceId : undefined
  );
  const progress = useMemo(
    () => deriveExperienceProgress(progressData),
    [progressData]
  );

  const trackDetail = createTrackDetail(
    experienceData || getTrackDetail(workexperienceId)
  );

  // Fetch signed URL for cover image
  const coverKey = experienceData?.coverImage || trackDetail.coverImage;
  const { data: signedCoverUrl } = useSignedUrl(coverKey);
  const heroImageSrc = signedCoverUrl || trackDetail.heroImage;

  const [activeSectionTab, setActiveSectionTab] = useState<string>("intro-who-is-this-for");
  const [isEarlyPayModalOpen, setIsEarlyPayModalOpen] = useState(false);

  const gainItems = [
    trackDetail.whatTalents
      ? {
          title: "Practical experience",
          description: trackDetail.whatTalents,
        }
      : null,
    trackDetail.level?.beginnerEnabled !== false && trackDetail.level?.beginnerGains
      ? {
          title: trackDetail.level.beginnerName || "Starter",
          description: trackDetail.level.beginnerGains,
        }
      : null,
    trackDetail.level?.advancedEnabled && trackDetail.level?.advancedGains
      ? {
          title: trackDetail.level.advancedName || "Advanced",
          description: trackDetail.level.advancedGains,
        }
      : null,
    trackDetail.company?.name && trackDetail.company?.description
      ? {
          title: `About ${trackDetail.company.name}`,
          description: trackDetail.company.description,
        }
      : null,
  ].filter(Boolean) as { title: string; description: string }[];

  const visibleSectionTabs = [
    trackDetail.whoIsFor
      ? { id: "intro-who-is-this-for", label: "Who is this for" }
      : null,
    trackDetail.stages && trackDetail.stages.length > 0
      ? { id: "intro-what-you-will-work-on", label: "What you will work on" }
      : null,
    gainItems.length > 0
      ? { id: "intro-what-youll-gain", label: "What you'll gain" }
      : null,
    trackDetail.careers && trackDetail.careers.length > 0
      ? { id: "intro-careers", label: "Careers" }
      : null,
    trackDetail.skills && trackDetail.skills.length > 0
      ? { id: "intro-skills", label: "Skills" }
      : null,
  ].filter(Boolean) as { id: string; label: string }[];

  const scrollToSection = (sectionId: string) => {
    setActiveSectionTab(sectionId);
    const elem = document.getElementById(sectionId);
    if (elem) {
      elem.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Helper to transition steps and append step to the URL searchParams
  const navigateToStep = (step: OnboardingStep, level?: "beginner" | "advanced") => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("step", step);
    if (level) {
      params.set("level", level);
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  // Helper to change level in URL without changing step
  const handleSelectLevel = (level: "beginner" | "advanced") => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("level", level);
    router.replace(`${pathname}?${params.toString()}`);
  };

  // Advance to workplace dashboard (offer early-bird 10% payment modal only if a stage is LOCKED and user is still on free stage)
  const handleFinishOnboarding = () => {
    if (progress.isEarlyPaymentEligible) {
      setIsEarlyPayModalOpen(true);
      return;
    }
    router.push(workspaceUrl);
  };

  return (
    <div className="w-full flex flex-col font-inter">
      {/* Dev / QA Step Preview Bar */}
      <div className="w-full flex items-center justify-between pb-6 mb-2 border-b border-gray-100">
        <Link
          href="/dashboard/workexperience"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#5160E7] hover:underline"
        >
          <RiArrowLeftLine size={16} />
          <span>Back to Work Experience</span>
        </Link>

        {/* Step Jump Pills for testing */}
        <div className="inline-flex items-center gap-1 p-1 bg-gray-100 rounded-xl text-xs font-medium text-[#475467]">
          <button
            type="button"
            onClick={() => navigateToStep("intro")}
            className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
              currentStep === "intro"
                ? "bg-white text-[#1D1348] font-bold shadow-xs"
                : "text-gray-500 hover:text-gray-900"
            }`}
          >
            1. Intro
          </button>
          <button
            type="button"
            onClick={() => navigateToStep("level")}
            className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
              currentStep === "level"
                ? "bg-white text-[#1D1348] font-bold shadow-xs"
                : "text-gray-500 hover:text-gray-900"
            }`}
          >
            2. Level
          </button>
          <button
            type="button"
            onClick={() => navigateToStep("welcome")}
            className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
              currentStep === "welcome"
                ? "bg-white text-[#1D1348] font-bold shadow-xs"
                : "text-gray-500 hover:text-gray-900"
            }`}
          >
            3. Welcome
          </button>
          <button
            type="button"
            onClick={() => navigateToStep("manager")}
            className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
              currentStep === "manager"
                ? "bg-white text-[#1D1348] font-bold shadow-xs"
                : "text-gray-500 hover:text-gray-900"
            }`}
          >
            4. Manager
          </button>
          <button
            type="button"
            onClick={() => navigateToStep("workplace")}
            className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
              currentStep === "workplace"
                ? "bg-white text-[#1D1348] font-bold shadow-xs"
                : "text-gray-500 hover:text-gray-900"
            }`}
          >
            5. Workplace
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* STEP 0: INITIAL PAGE / PROGRAM INTRO (media_1795043060663_8e02938d.png)   */}
      {/* ========================================================================= */}
      {currentStep === "intro" && (
        isExperienceLoading && !experienceData && isObjectId ? (
          <div className="w-full flex flex-col gap-10 pt-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 flex flex-col gap-4">
                <Skeleton className="h-10 w-3/4 rounded-xl" />
                <Skeleton className="h-4 w-full rounded-lg" />
                <Skeleton className="h-4 w-5/6 rounded-lg" />
                <Skeleton className="h-12 w-56 rounded-full mt-3" />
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
        <div className="w-full flex flex-col gap-12 pt-4">
          {/* Top Hero Block */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Info */}
            <div className="lg:col-span-7 flex flex-col items-start">
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#1D1348] tracking-tight leading-[1.15]">
                {trackDetail.title}
              </h1>

              <p className="mt-4 text-sm sm:text-base text-[#475467] leading-relaxed max-w-xl font-normal">
                {trackDetail.description}
              </p>

              {/* Badges Row */}
              <div className="flex flex-wrap items-center gap-4 sm:gap-6 mt-6 text-xs sm:text-sm font-semibold text-[#101828]">
                {trackDetail.company?.name && (
                  <div className="flex items-center gap-1.5">
                    <RiBuilding4Line size={16} className="text-[#475467]" />
                    <span>{trackDetail.company.name}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <FiCalendar size={15} className="text-[#475467]" />
                  <span>{trackDetail.durationText || trackDetail.duration}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <RiBriefcaseLine size={16} className="text-[#475467]" />
                  <span>{trackDetail.industry?.name || "Work on real tasks"}</span>
                </div>
              </div>

              {/* Primary Action Button */}
              <Button
                type="button"
                color="primary"
                size="lg"
                radius="full"
                onPress={() => navigateToStep("level")}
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

          {/* Section Navigation Tabs */}
          {visibleSectionTabs.length > 0 && (
            <div className="border-b border-gray-200 overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
              <Tabs
                aria-label="Program section navigation"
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
            <section id="intro-who-is-this-for" className="flex flex-col gap-1.5 scroll-mt-24">
              <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                Who Is This For?
              </h2>
              <p className="text-xs sm:text-sm text-[#475467]">
                This work experience is for people who want to build real, practical experience in{" "}
                {trackDetail.name.toLowerCase()}.
              </p>
              <div className="mt-3 p-6 rounded-2xl bg-[#F2F4FF] border border-[#EEF0FF] text-[#475467] text-sm sm:text-[15px] leading-relaxed">
                {trackDetail.whoIsFor}
              </div>
            </section>
          )}

          {/* 2. What You'll Work On */}
          {trackDetail.stages && trackDetail.stages.length > 0 && (
            <section id="intro-what-you-will-work-on" className="flex flex-col gap-1.5 scroll-mt-24">
              <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                What You&apos;ll Work On
              </h2>
              <p className="text-xs sm:text-sm text-[#475467]">
                Take on real-world {trackDetail.name.toLowerCase()} tasks similar to what happens in a product team.
              </p>

              <div className="flex flex-col gap-4 mt-4 max-w-2xl">
                {trackDetail.stages.map((stage, idx) => {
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
                            {stage.duration} {stage.duration === 1 ? "week" : "weeks"}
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
            <section id="intro-what-youll-gain" className="flex flex-col gap-1.5 scroll-mt-24">
              <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                What You&apos;ll Gain
              </h2>
              <p className="text-xs sm:text-sm text-[#475467]">
                More than just tasks — you&apos;ll leave with real outcomes that move your career forward.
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
          {trackDetail.careers && trackDetail.careers.length > 0 && (
            <section id="intro-careers" className="flex flex-col gap-1.5 scroll-mt-24">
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
                      content: "text-xs sm:text-sm font-semibold pl-1.5 capitalize",
                    }}
                  >
                    {career}
                  </Chip>
                ))}
              </div>
            </section>
          )}

          {/* 5. Skills You'll Build */}
          {trackDetail.skills && trackDetail.skills.length > 0 && (
            <section id="intro-skills" className="flex flex-col gap-1.5 scroll-mt-24">
              <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                Skills You&apos;ll Build
              </h2>
              <p className="text-xs sm:text-sm text-[#475467]">
                Build job-ready {trackDetail.name.toLowerCase()} skills through hands-on practice.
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
                      content: "text-xs sm:text-sm font-medium pl-1.5 capitalize",
                    }}
                  >
                    {skill}
                  </Chip>
                ))}
              </div>
            </section>
          )}

          {/* Bottom Navigation Buttons */}
          <div className="flex items-center justify-end gap-3 pt-6 border-t border-gray-100">
            <Button
              as={Link}
              href={workspaceUrl}
              variant="bordered"
              className="border border-[#ECEBF0] bg-white hover:bg-gray-50 text-[#1D1348] font-semibold text-xs sm:text-sm rounded-full px-6 py-2.5 shadow-xs transition-colors h-auto min-h-[42px]"
            >
              Continue
            </Button>

            <Button
              onPress={() => navigateToStep("level")}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white font-semibold text-xs sm:text-sm rounded-full px-7 py-2.5 shadow-xs transition-colors h-auto min-h-[42px]"
            >
              Proceed
            </Button>
          </div>
        </div>
        )
      )}

      {/* ========================================================================= */}
      {/* STEP 1: CHOOSE YOUR EXPERIENCE LEVEL (media_1794246755669_b691848f.jpg)   */}
      {/* ========================================================================= */}
      {currentStep === "level" && (
        <div className="w-full flex flex-col gap-8 pt-2">
          {/* Header */}
          <div className="flex flex-col gap-2 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1D1348] tracking-tight">
              Choose your experience level
            </h1>
            <p className="text-sm sm:text-base text-[#475467] leading-relaxed">
              Pick the level that matches your current skills and goals. You can always take another level later.
            </p>
          </div>

          {/* 2 Selectable Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {/* Beginner Card */}
            <div
              onClick={() => handleSelectLevel("beginner")}
              className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all cursor-pointer relative ${
                selectedLevel === "beginner"
                  ? "bg-white border-2 border-[#5160E7] shadow-md"
                  : "bg-white border border-gray-200 hover:border-gray-300 shadow-xs"
              }`}
            >
              <div className="flex flex-col gap-5">
                {/* Header row with Radio & Pill */}
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#F2F4FF] text-[#5160E7]">
                    Build a strong foundation
                  </div>
                  <div>
                    {selectedLevel === "beginner" ? (
                      <RiRecordCircleFill size={22} className="text-[#5160E7]" />
                    ) : (
                      <RiRadioButtonLine size={22} className="text-gray-300" />
                    )}
                  </div>
                </div>

                {/* Title & Description */}
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                    Beginner
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                    Designed for those new to product design or looking to solidify fundamentals with structured guidance.
                  </p>
                </div>

                {/* Best for */}
                <div className="flex flex-col gap-1 text-xs sm:text-sm">
                  <span className="font-bold text-[#1D1348]">Best for:</span>
                  <span className="text-[#475467]">
                    Career switchers, recent graduates, or self-taught designers with limited portfolio work.
                  </span>
                </div>

                {/* What you'll do */}
                <div className="flex flex-col gap-2.5 pt-1">
                  <span className="text-xs sm:text-sm font-bold text-[#1D1348]">
                    What you&apos;ll do:
                  </span>
                  <ul className="flex flex-col gap-2 text-xs sm:text-sm text-[#475467]">
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>Conduct guided user interviews and synthesize insights</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>Create user personas, empathy maps, and journey maps</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>Design wireframes and interactive low-fidelity prototypes</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>Receive weekly manager reviews and structured feedback</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>Build 1 complete end-to-end case study for your portfolio</span>
                    </li>
                  </ul>
                </div>

                {/* Metadata Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
                  <span className="px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-100 text-[11px] font-medium text-[#64748B]">
                    Duration: 4 weeks
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-100 text-[11px] font-medium text-[#64748B]">
                    10–12 hrs/week
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#E8FAF0] text-[#10B981] text-[11px] font-semibold">
                    2 Tasks Free
                  </span>
                </div>
              </div>

              {/* Start for Free CTA */}
              <div className="pt-6 mt-4">
                <Button
                  onPress={() => {
                    navigateToStep("welcome", "beginner");
                  }}
                  className={`w-full rounded-full py-3 font-semibold text-xs sm:text-sm shadow-xs transition-colors h-auto min-h-[44px] ${
                    selectedLevel === "beginner"
                      ? "bg-[#5160E7] hover:bg-[#5160E7]/90 text-white"
                      : "bg-gray-100 hover:bg-gray-200 text-[#1D1348]"
                  }`}
                >
                  Start for Free
                </Button>
              </div>
            </div>

            {/* Advanced Card */}
            <div
              onClick={() => handleSelectLevel("advanced")}
              className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all cursor-pointer relative ${
                selectedLevel === "advanced"
                  ? "bg-white border-2 border-[#5160E7] shadow-md"
                  : "bg-white border border-gray-200 hover:border-gray-300 shadow-xs"
              }`}
            >
              <div className="flex flex-col gap-5">
                {/* Header row with Radio & Pill */}
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-[#475467]">
                    Tackle more complex work
                  </div>
                  <div>
                    {selectedLevel === "advanced" ? (
                      <RiRecordCircleFill size={22} className="text-[#5160E7]" />
                    ) : (
                      <RiRadioButtonLine size={22} className="text-gray-300" />
                    )}
                  </div>
                </div>

                {/* Title & Description */}
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
                    Advanced
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                    For designers with foundational skills ready to solve deeper product challenges and lead design decisions.
                  </p>
                </div>

                {/* Best for */}
                <div className="flex flex-col gap-1 text-xs sm:text-sm">
                  <span className="font-bold text-[#1D1348]">Best for:</span>
                  <span className="text-[#475467]">
                    Designers with prior experience, bootcamp grads, or junior designers wanting to level up.
                  </span>
                </div>

                {/* What you'll do */}
                <div className="flex flex-col gap-2.5 pt-1">
                  <span className="text-xs sm:text-sm font-bold text-[#1D1348]">
                    What you&apos;ll do:
                  </span>
                  <ul className="flex flex-col gap-2 text-xs sm:text-sm text-[#475467]">
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>Frame complex product problems from business metrics</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>Lead design sprints and cross-functional alignment</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>High-fidelity component systems and responsive UI</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>Strategic trade-offs, edge cases, and design QA</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <RiCheckLine size={16} className="text-[#10B981] mt-0.5 shrink-0" />
                      <span>Build an advanced case study with measurable impact</span>
                    </li>
                  </ul>
                </div>

                {/* Metadata Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
                  <span className="px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-100 text-[11px] font-medium text-[#64748B]">
                    Duration: 6 weeks
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-100 text-[11px] font-medium text-[#64748B]">
                    12–15 hrs/week
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#E8FAF0] text-[#10B981] text-[11px] font-semibold">
                    2 Tasks Free
                  </span>
                </div>
              </div>

              {/* Start for Free CTA */}
              <div className="pt-6 mt-4">
                <Button
                  onPress={() => {
                    navigateToStep("welcome", "advanced");
                  }}
                  className={`w-full rounded-full py-3 font-semibold text-xs sm:text-sm shadow-xs transition-colors h-auto min-h-[44px] ${
                    selectedLevel === "advanced"
                      ? "bg-[#5160E7] hover:bg-[#5160E7]/90 text-white"
                      : "bg-gray-100 hover:bg-gray-200 text-[#1D1348]"
                  }`}
                >
                  Start for Free
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 2: WELCOME SCREEN (media_1794246755546_fba2afd7.png)                 */}
      {/* ========================================================================= */}
      {currentStep === "welcome" && (
        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-center pt-4">
          {/* Left Column Image: public/images/workexperince-sidecolumn.png */}
          <div className="relative w-full h-[340px] sm:h-[400px] md:h-[480px] rounded-3xl overflow-hidden shadow-sm">
            <Image
              src="/images/workexperince-sidecolumn.png"
              alt="Work experience workspace"
              fill
              className="object-cover"
              priority
            />
          </div>

          {/* Right Column Content */}
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1D1348] tracking-tight">
                Welcome to your product design work experience.
              </h1>
              <p className="text-sm sm:text-base text-[#475467] leading-relaxed">
                You&apos;re about to step into a simulated product design role, work on real-world tasks and build experience you can add to your portfolio.
              </p>
            </div>

            {/* Selected Level Callout Card */}
            <div className="bg-[#F8F9FF] border border-[#5160E7] rounded-2xl p-4 sm:p-5 flex items-start gap-4 shadow-xs">
              <div className="w-9 h-9 rounded-xl bg-white text-[#5160E7] flex items-center justify-center shrink-0 shadow-2xs">
                <RiBarChart2Line size={20} />
              </div>
              <div className="flex flex-col gap-1">
                <h4 className="text-sm font-bold text-[#1D1348] capitalize">
                  {selectedLevel} level
                </h4>
                <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                  {selectedLevel === "beginner"
                    ? "A guided, hands-on experience to build your core skills."
                    : "An advanced, hands-on experience to tackle complex challenges."}
                </p>
              </div>
            </div>

            {/* Free Tasks Callout Card */}
            <div className="bg-[#F8F9FF]/70 border border-[#5160E7]/30 rounded-2xl p-4 sm:p-5 flex items-start gap-4">
              <div className="w-9 h-9 rounded-xl bg-white text-[#5160E7] flex items-center justify-center shrink-0 shadow-2xs">
                <RiGiftLine size={20} />
              </div>
              <div className="flex flex-col gap-1">
                <h4 className="text-sm font-bold text-[#1D1348]">
                  Your first two tasks are free
                </h4>
                <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                  Get a feel for the experience, the work and how it all works before you decide to continue.
                </p>
              </div>
            </div>

            {/* Next CTA: Meet Your Manager */}
            <div className="flex items-center justify-end pt-4">
              <Button
                onPress={() => navigateToStep("manager")}
                className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white font-semibold text-xs sm:text-sm rounded-full px-8 py-3 shadow-xs transition-colors h-auto min-h-[44px]"
              >
                Meet Your Manager
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 3: MEET YOUR MANAGER (media_1794246755517_71d35630.png)              */}
      {/* ========================================================================= */}
      {currentStep === "manager" && (
        <div className="w-full flex flex-col gap-8 pt-2">
          {/* Header */}
          <div className="flex flex-col gap-2 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1D1348] tracking-tight">
              Meet Your Manager
            </h1>
            <p className="text-sm sm:text-base text-[#475467] leading-relaxed">
              You won&apos;t be doing this alone. You&apos;ll work with an experienced product design manager who will guide you through the experience, review your work and give you feedback.
            </p>
          </div>

          {/* 2-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start pt-2">
            {/* Left Column: Your manager will */}
            <div className="flex flex-col gap-4">
              <h3 className="text-base sm:text-lg font-bold text-[#1D1348]">
                Your manager will:
              </h3>

              <div className="flex flex-col gap-3.5">
                {/* 1 */}
                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                    <RiFocus3Line size={20} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-sm font-bold text-[#1D1348]">
                      Set clear, real-world tasks
                    </h4>
                    <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                      You&apos;ll receive briefs that mirror actual workplace assignments, with clear expectations and deadlines.
                    </p>
                  </div>
                </div>

                {/* 2 */}
                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                    <RiMessage3Line size={20} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-sm font-bold text-[#1D1348]">
                      Review your work and give feedback
                    </h4>
                    <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                      Every task you submit will be reviewed with actionable feedback to help you improve.
                    </p>
                  </div>
                </div>

                {/* 3 */}
                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                    <RiLightbulbLine size={20} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-sm font-bold text-[#1D1348]">
                      Support your growth and answer questions
                    </h4>
                    <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                      Get guidance through asynchronous check-ins, standups, and direct messaging.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Manager Profile Card */}
            <div className="flex flex-col gap-6">
              <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-xs flex flex-col gap-5">
                {/* Avatar and Manager Info */}
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <Avatar
                      src="/images/sussan.jpg"
                      name="Amaka N."
                      className="w-16 h-16 text-large font-bold"
                    />
                    <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#10B981] border-2 border-white" />
                  </div>

                  <div className="flex flex-col gap-1">
                    <h4 className="text-lg font-bold text-[#1D1348]">Amaka N.</h4>
                    <p className="text-xs sm:text-sm text-[#475467]">
                      Product Design Manager
                    </p>
                    <span className="inline-flex max-w-fit px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F2F4FF] text-[#5160E7] mt-0.5">
                      5+ Years Experience
                    </span>
                  </div>
                </div>

                {/* Quote Callout Box */}
                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 sm:p-5 text-xs sm:text-sm text-[#475467] italic leading-relaxed">
                  &ldquo;I&apos;m here to push your thinking, help you navigate design decisions, and give you the kind of feedback you&apos;d get on a real design team.&rdquo;
                </div>
              </div>

              {/* Next CTA: Meet Your Workplace */}
              <div className="flex items-center justify-end pt-2">
                <Button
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

      {/* ========================================================================= */}
      {/* STEP 4: MEET YOUR WORKPLACE (media_1794246755517_5495525f.png)            */}
      {/* ========================================================================= */}
      {currentStep === "workplace" && (
        <div className="w-full flex flex-col gap-8 pt-2">
          {/* Header */}
          <div className="flex flex-col gap-2 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1D1348] tracking-tight">
              Meet Your Workplace
            </h1>
            <p className="text-sm sm:text-base text-[#475467] leading-relaxed">
              Here&apos;s the company you&apos;ll be working with during your Product Design work experience.
            </p>
          </div>

          {/* Workplace Main Card */}
          <div className="w-full bg-white rounded-3xl border border-gray-100 p-8 sm:p-10 shadow-xs relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8 min-h-[300px]">
            {/* Left Content */}
            <div className="flex flex-col gap-6 max-w-md">
              <div className="flex flex-col gap-1">
                <h3 className="text-2xl font-bold text-[#1D1348]">
                  NovaHealth
                </h3>
                <p className="text-xs sm:text-sm text-[#475467]">
                  A healthtech company improving access to quality healthcare.
                </p>
              </div>

              <div className="flex items-start gap-4 pt-2">
                <div className="w-12 h-12 rounded-2xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0 shadow-2xs">
                  <RiMacbookLine size={24} />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#5160E7]">
                    YOUR ROLE
                  </span>
                  <h4 className="text-base sm:text-lg font-bold text-[#1D1348]">
                    Product Designer
                  </h4>
                  <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                    Work on real design tasks, solve user problems and contribute to the company&apos;s goals.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Graphic: NovaHealth Lanyard ID Card */}
            <div className="relative flex flex-col items-center justify-center py-4">
              {/* Lanyard Top Strap */}
              <div className="w-10 h-10 bg-[#5160E7] rounded-b-md flex items-end justify-center pb-1 shadow-xs z-10">
                <div className="w-4 h-2 bg-gray-200 rounded-sm border border-gray-400" />
              </div>

              {/* Lanyard Angled ID Card */}
              <div className="-mt-2 rotate-3 bg-white border border-gray-200 rounded-2xl p-6 shadow-lg w-64 h-44 flex flex-col items-center justify-between transition-transform hover:rotate-0">
                {/* Card Top Punch Hole */}
                <div className="w-8 h-2 rounded-full bg-gray-100 border border-gray-200" />

                {/* Logo & Brand */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="flex items-center gap-1 text-[#5160E7]">
                    <span className="w-3.5 h-3.5 rounded-tr-full rounded-bl-full bg-[#5160E7] inline-block" />
                    <span className="w-3.5 h-3.5 rounded-tl-full rounded-br-full bg-[#5160E7] inline-block -ml-1" />
                  </div>
                  <span className="font-extrabold text-sm sm:text-base text-[#1D1348] tracking-tight">
                    NovaHealth
                  </span>
                </div>

                {/* Bottom Barcode / ID Line */}
                <div className="w-full flex flex-col items-center gap-1">
                  <div className="w-32 h-1.5 bg-[#EEF0FF] rounded-full" />
                  <div className="w-20 h-1 bg-gray-100 rounded-full" />
                </div>
              </div>
            </div>
          </div>

          {/* Final CTA: Let's Get to Work */}
          <div className="flex items-center justify-end pt-2">
            <Button
              onPress={handleFinishOnboarding}
              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white font-semibold text-xs sm:text-sm rounded-full px-8 py-3 shadow-xs transition-colors h-auto min-h-[44px] flex items-center gap-2"
            >
              <span>Let&apos;s Get to Work</span>
              <RiArrowRightLine size={16} />
            </Button>
          </div>
        </div>
      )}

      {/* Early-Bird 10% Discount Payment Modal */}
      <EarlyPaymentDiscountModal
        isOpen={isEarlyPayModalOpen}
        onOpenChange={setIsEarlyPayModalOpen}
        workExperienceId={
          progressData?.workExperience?._id ||
          experienceData?._id ||
          workexperienceId
        }
        pricing={progressData?.workExperience?.pricing || experienceData?.pricing}
        onTryFirstStageFree={() => router.push(workspaceUrl)}
        onPaymentSuccess={() => router.push(workspaceUrl)}
      />
    </div>
  );
}

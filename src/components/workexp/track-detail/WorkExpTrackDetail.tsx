"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FiBriefcase, FiCalendar, FiCheck } from "react-icons/fi";
import {
  RiArrowLeftLine,
  RiBuilding4Line,
  RiUserLine,
  RiBarChartBoxLine,
  RiBriefcase4Line,
  RiCursorLine,
  RiFileTextLine,
} from "react-icons/ri";
import { Button, Chip, Skeleton, Tabs, Tab } from "@heroui/react";
import {
  WorkExperienceTrackDetail as ITrackDetail,
  createTrackDetail,
} from "./trackData";
import JoinWorkExpModal from "./JoinWorkExpModal";
import { useSingleWorkExperience, useSignedUrl } from "@/hook/useWorkExperience";

interface WorkExpTrackDetailProps {
  track?: ITrackDetail;
  workExpId?: string;
}

const STAGE_ICONS = [
  RiUserLine,
  RiBarChartBoxLine,
  RiBriefcase4Line,
  RiCursorLine,
  RiFileTextLine,
];

export default function WorkExpTrackDetail({
  track,
  workExpId,
}: WorkExpTrackDetailProps) {
  const [activeTab, setActiveTab] = useState<string>("who-is-this-for");
  const [isJoinModalOpen, setIsJoinModalOpen] = useState<boolean>(false);

  // Fetch single work experience using id from route /work-experience/admin/experiences/{id}
  const { data: experienceData, isLoading } = useSingleWorkExperience(
    workExpId || track?.mongoId
  );

  // Populate using server response, falling back to baseline design data
  const activeTrack = createTrackDetail(experienceData || track);

  // Fetch signed URL for cover image
  const coverKey = experienceData?.coverImage || activeTrack.coverImage;
  const { data: signedCoverUrl } = useSignedUrl(coverKey);
  const heroImageSrc = signedCoverUrl || activeTrack.heroImage;

  const gainItems = [
    activeTrack.whatTalents
      ? {
          title: "Practical experience",
          description: activeTrack.whatTalents,
        }
      : null,
    activeTrack.level?.beginnerEnabled !== false && activeTrack.level?.beginnerGains
      ? {
          title: activeTrack.level.beginnerName || "Starter",
          description: activeTrack.level.beginnerGains,
        }
      : null,
    activeTrack.level?.advancedEnabled && activeTrack.level?.advancedGains
      ? {
          title: activeTrack.level.advancedName || "Advanced",
          description: activeTrack.level.advancedGains,
        }
      : null,
    activeTrack.company?.name && activeTrack.company?.description
      ? {
          title: `About ${activeTrack.company.name}`,
          description: activeTrack.company.description,
        }
      : null,
  ].filter(Boolean) as { title: string; description: string }[];

  const visibleTabs = [
    activeTrack.whoIsFor
      ? { id: "who-is-this-for", label: "Who is this for" }
      : null,
    activeTrack.stages && activeTrack.stages.length > 0
      ? { id: "what-you-will-work-on", label: "What you will work on" }
      : null,
    gainItems.length > 0
      ? { id: "what-youll-gain", label: "What you'll gain" }
      : null,
    activeTrack.careers && activeTrack.careers.length > 0
      ? { id: "careers", label: "Careers" }
      : null,
    activeTrack.skills && activeTrack.skills.length > 0
      ? { id: "skills", label: "Skills" }
      : null,
  ].filter(Boolean) as { id: string; label: string }[];

  const scrollToSection = (sectionId: string) => {
    setActiveTab(sectionId);
    const elem = document.getElementById(sectionId);
    if (elem) {
      elem.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (isLoading && !experienceData && Boolean(workExpId)) {
    return (
      <div className="w-full min-h-screen bg-white font-inter">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
          <Skeleton className="h-5 w-44 rounded-lg mb-8" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center mb-14">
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
              <Skeleton className="w-full h-[260px] sm:h-[310px] rounded-3xl" />
            </div>
          </div>
          <Skeleton className="h-10 w-full max-w-xl rounded-lg mb-10" />
          <Skeleton className="h-32 w-full rounded-2xl mb-8" />
          <Skeleton className="h-48 w-full max-w-2xl rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-white font-inter">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        {/* Top Back Link */}
        <Link
          href="/workexp"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#5160E7] hover:underline mb-6 sm:mb-8"
        >
          <RiArrowLeftLine size={16} />
          <span>Back to Work Experience</span>
        </Link>

        {/* Top Hero Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center mb-12 sm:mb-14">
          {/* Left Hero Details */}
          <div className="lg:col-span-7 flex flex-col items-start">
            {/* Main Title */}
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#1D1348] tracking-tight leading-[1.15]">
              {activeTrack.title}
            </h1>

            {/* Description */}
            <p className="mt-4 text-sm sm:text-base text-[#475467] leading-relaxed max-w-xl">
              {activeTrack.description}
            </p>

            {/* Metadata Badges */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 mt-6 text-xs sm:text-sm font-semibold text-[#101828]">
              {activeTrack.company?.name && (
                <div className="flex items-center gap-1.5">
                  <RiBuilding4Line size={16} className="text-[#475467]" />
                  <span>{activeTrack.company.name}</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <FiCalendar size={15} className="text-[#475467]" />
                <span>{activeTrack.durationText || activeTrack.duration}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <FiBriefcase size={15} className="text-[#475467]" />
                <span>{activeTrack.industry?.name || "Work on real tasks"}</span>
              </div>
            </div>

            {/* CTA Button */}
            <Button
              color="primary"
              size="lg"
              radius="full"
              onPress={() => setIsJoinModalOpen(true)}
              className="mt-7 px-8 py-3 bg-[#5160E7] hover:bg-[#4352D9] text-white font-semibold text-sm sm:text-base shadow-[0_8px_25px_rgba(81,96,231,0.3)] transition-all duration-200"
            >
              {activeTrack.buttonLabel}
            </Button>
          </div>

          {/* Right Hero Image */}
          <div className="lg:col-span-5 relative w-full h-[250px] sm:h-[310px] rounded-3xl overflow-hidden shadow-sm border border-gray-100">
            <Image
              src={heroImageSrc}
              alt={activeTrack.title}
              fill
              priority
              className="object-cover"
            />
          </div>
        </div>

        {/* Section Tabs */}
        {visibleTabs.length > 0 && (
          <div className="border-b border-gray-200 mb-10 sm:mb-12 overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
            <Tabs
              aria-label="Section navigation"
              selectedKey={
                visibleTabs.some((t) => t.id === activeTab)
                  ? activeTab
                  : visibleTabs[0].id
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
              {visibleTabs.map((tab) => (
                <Tab key={tab.id} id={tab.id} title={tab.label} />
              ))}
            </Tabs>
          </div>
        )}

        {/* 1. Who Is This For? */}
        {activeTrack.whoIsFor && (
          <section id="who-is-this-for" className="mb-14 scroll-mt-24">
            <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
              Who Is This For?
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#475467]">
              This work experience is for people who want to build real, practical experience in{" "}
              {activeTrack.name.toLowerCase()}.
            </p>
            <div className="mt-5 p-6 rounded-2xl bg-[#F2F4FF] border border-[#EEF0FF] text-[#475467] text-sm sm:text-[15px] leading-relaxed">
              {activeTrack.whoIsFor}
            </div>
          </section>
        )}

        {/* 2. What You'll Work On */}
        {activeTrack.stages && activeTrack.stages.length > 0 && (
          <section id="what-you-will-work-on" className="mb-14 scroll-mt-24">
            <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
              What You&apos;ll Work On
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#475467]">
              Take on real-world {activeTrack.name.toLowerCase()} tasks similar to what happens in a product team.
            </p>

            <div className="flex flex-col gap-4 mt-6 max-w-2xl">
              {activeTrack.stages.map((stage, idx) => {
                const StageIcon = STAGE_ICONS[idx % STAGE_ICONS.length];
                return (
                  <div
                    key={stage._id || idx}
                    className="flex items-start gap-4 py-1"
                  >
                    <div className="w-11 h-11 rounded-xl bg-white border border-[#EEF0FF] shadow-[0_1px_4px_rgba(81,96,231,0.08)] text-[#5160E7] flex items-center justify-center shrink-0">
                      <StageIcon size={20} />
                    </div>
                    <div className="flex flex-col gap-0.5 pt-0.5">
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
          <section id="what-youll-gain" className="mb-14 scroll-mt-24">
            <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
              What You&apos;ll Gain
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#475467]">
              More than just tasks — you&apos;ll leave with real outcomes that move your career forward.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-6">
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
        {activeTrack.careers && activeTrack.careers.length > 0 && (
          <section id="careers" className="mb-14 scroll-mt-24">
            <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
              Career Opportunities
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#475467]">
              Build the skills and experience for roles such as:
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-5">
              {activeTrack.careers.map((career, idx) => (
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
        {activeTrack.skills && activeTrack.skills.length > 0 && (
          <section id="skills" className="mb-14 scroll-mt-24">
            <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348]">
              Skills You&apos;ll Build
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#475467]">
              Build job-ready {activeTrack.name.toLowerCase()} skills through hands-on practice.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-5">
              {activeTrack.skills.map((skill, idx) => (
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
      </div>

      {/* Join Experience Modal (Before or After Signup) */}
      <JoinWorkExpModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        track={activeTrack}
        workExperienceId={experienceData?._id || activeTrack._id || workExpId}
      />
    </div>
  );
}

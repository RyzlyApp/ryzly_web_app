"use client";

import React, { useMemo, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  RiShieldCheckLine,
  RiBriefcaseLine,
  RiBarChart2Line,
} from "react-icons/ri";
import { FiChevronRight, FiChevronDown } from "react-icons/fi";
import {
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
} from "@heroui/react";
import { ProgramCardItem } from "../types";
import {
  usePublishedWorkExperience,
  useJoinedWorkExperiences,
  useSignedUrl,
} from "@/hook/useWorkExperience";
import {
  IJoinedWorkExperience,
  IPublishedWorkExperience,
} from "@/helper/model/workExperience";
import { ITrack } from "@/helper/model/interest";
import { useFetchData } from "@/hook/useFetchData";

// No dummy programs
export const DEFAULT_PROGRAMS: ProgramCardItem[] = [];

const YOUR_STATUS_TABS = [
  { key: "ongoing", label: "Ongoing" },
  { key: "pending", label: "Pending" },
  { key: "completed", label: "Completed" },
  { key: "drafts", label: "Drafts" },
] as const;

function ProgramCard({
  program,
  isUserExperience,
}: {
  program: ProgramCardItem;
  isUserExperience?: boolean;
}) {
  const { data: signedCoverUrl } = useSignedUrl(program.coverImage);
  const imageSrc = signedCoverUrl || program.image;

  const isJoined = Boolean(isUserExperience);
  const expId = program.id || program._id || "";
  const targetUrl = isJoined
    ? `/dashboard/workexperience/${expId}`
    : `/dashboard/workexperience/${expId}/onboarding`;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5 flex flex-col justify-between h-full shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-md transition-all duration-200">
      {/* Top Banner Image */}
      <div className="relative w-full aspect-[16/7] rounded-xl overflow-hidden bg-gray-100 mb-4 shrink-0">
        {imageSrc && (
          <Image
            src={imageSrc}
            alt={program.title}
            fill
            className="object-cover"
          />
        )}
      </div>

      {/* 3 Pills Row */}
      <div className="flex items-center flex-wrap gap-2 mb-3">
        <span className="bg-[#FFECE5] text-[#D9531E] text-xs font-semibold px-3 py-1 rounded-full">
          {program.industry || "Industry"}
        </span>
        <span className="bg-[#ECEBFF] text-[#5160E7] text-xs font-semibold px-3 py-1 rounded-full">
          {program.company || "Company name"}
        </span>
        <span className="bg-[#E8FAF0] text-[#10B981] text-xs font-semibold px-3 py-1 rounded-full">
          {program.level || "Beginner"}
        </span>
      </div>

      {/* Card Title */}
      <h3 className="text-base sm:text-lg font-bold text-[#101828] mb-2 leading-snug line-clamp-2">
        {program.title}
      </h3>

      {/* Description */}
      <p className="text-xs sm:text-sm text-[#475467] leading-relaxed mb-6 line-clamp-3 flex-1">
        {program.description}
      </p>

      {/* Footer Row */}
      <div className="flex items-center justify-between pt-3 border-t border-gray-100/90 mt-auto">
        <span className="text-xs sm:text-sm font-semibold text-[#1D1348]">
          {program.priceText || "Free to Start"}
        </span>

        <Link
          href={targetUrl}
          className="inline-flex items-center justify-center bg-[#5160E7] hover:bg-[#4352D9] text-white text-xs sm:text-sm font-semibold rounded-full px-5 py-2 shadow-xs transition-colors cursor-pointer"
        >
          {isJoined ? "Continue" : "View Program"}
        </Link>
      </div>
    </div>
  );
}

const mapExperienceToCardItem = (
  exp: IPublishedWorkExperience,
  status: ProgramCardItem["status"] = "available"
): ProgramCardItem => ({
  id: exp._id,
  _id: exp._id,
  title: exp.type?.name
    ? `${exp.type.name} Work Experience`
    : "Work Experience Track",
  description:
    exp.description ||
    "Work on real tasks, build your portfolio and experience the design workflow in a real company setting.",
  image: "/workexp/practicing_job.jpg",
  coverImage: exp.coverImage,
  industry: exp.industry?.name,
  company: exp.company?.name?.trim(),
  level: exp.level?.beginnerName || "Beginner",
  priceText: exp.pricing?.price
    ? `${exp.pricing.currency || "NGN"} ${exp.pricing.price.toLocaleString()}`
    : "Free to Start",
  status,
  category: exp.type?.name || "Design",
});

interface WorkExperienceProgramsProps {
  programs?: ProgramCardItem[];
}

export default function WorkExperiencePrograms({
  programs: initialPrograms,
}: WorkExperienceProgramsProps = {}) {
  const { data: publishedExperiences, isLoading: isProgramsLoading } =
    usePublishedWorkExperience();
  const { data: joinedExperiences = [], isLoading: isJoinedLoading } =
    useJoinedWorkExperiences();
  const { data: trackCategories } = useFetchData<ITrack[]>({
    endpoint: "/track/tracks",
    name: "tracks",
  });

  const categories: ITrack[] = Array.isArray(trackCategories) ? trackCategories : [];

  const carouselRef = useRef<HTMLDivElement>(null);

  const [yourStatus, setYourStatus] = useState<string>("ongoing");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [creatorFilter, setCreatorFilter] = useState<string>("Created by you");

  // Joined experiences for "Your Work Experiences" section strictly from GET /work-experience/joined
  const joinedPrograms: ProgramCardItem[] = useMemo(
    () =>
      joinedExperiences.map((entry: IJoinedWorkExperience) =>
        mapExperienceToCardItem(entry.workExperienceId, "ongoing")
      ),
    [joinedExperiences]
  );

  const joinedExperienceIds = useMemo(
    () => new Set(joinedPrograms.map((item) => item.id)),
    [joinedPrograms]
  );

  // All published experiences for the bottom catalog section
  const activePrograms: ProgramCardItem[] = useMemo(
    () =>
      initialPrograms ||
      (publishedExperiences && publishedExperiences.length > 0
        ? publishedExperiences.map((exp: IPublishedWorkExperience) =>
            mapExperienceToCardItem(
              exp,
              joinedExperienceIds.has(exp._id) ? "ongoing" : "available"
            )
          )
        : []),
    [initialPrograms, publishedExperiences, joinedExperienceIds]
  );

  // Filter for category section
  const categoryFiltered = activePrograms.filter((p) => {
    if (selectedCategory === "all") return true;

    const selectedCat = categories.find((c) => c._id === selectedCategory);
    const catName = (selectedCat?.name || selectedCategory).toLowerCase().trim();
    const pCat = (p.category || "").toLowerCase().trim();
    const pTitle = p.title.toLowerCase().trim();

    return (
      pCat.includes(catName) ||
      catName.includes(pCat) ||
      pTitle.includes(catName)
    );
  });

  const scrollCarouselRight = () => {
    if (carouselRef.current) {
      carouselRef.current.scrollBy({ left: 360, behavior: "smooth" });
    }
  };

  return (
    <div className="w-full flex flex-col gap-10 sm:gap-14 font-inter">
      {/* 1. Header Banner */}
      <div className="w-full flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pt-2">
        <div className="flex flex-col gap-3 max-w-2xl">
          <h1 className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#1D1348] tracking-tight">
            Work Experience
          </h1>
          <p className="text-sm sm:text-base text-[#475467] leading-relaxed max-w-xl">
            Gain real, hands-on experience through structured, industry-backed programmes on Ryzly.
          </p>

          {/* 3 Feature Pills */}
          <div className="flex flex-wrap items-center gap-3 pt-3">
            <div className="bg-white border border-gray-100 rounded-xl px-4 py-2 flex items-center gap-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <div className="w-7 h-7 rounded-lg bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                <RiShieldCheckLine size={17} />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-[#1D1348]">
                Earn a certificate
              </span>
            </div>

            <div className="bg-white border border-gray-100 rounded-xl px-4 py-2 flex items-center gap-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <div className="w-7 h-7 rounded-lg bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                <RiBriefcaseLine size={17} />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-[#1D1348]">
                Real work, real tasks
              </span>
            </div>

            <div className="bg-white border border-gray-100 rounded-xl px-4 py-2 flex items-center gap-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <div className="w-7 h-7 rounded-lg bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0">
                <RiBarChart2Line size={17} />
              </div>
              <span className="text-xs sm:text-sm font-semibold text-[#1D1348]">
                Build industry skills
              </span>
            </div>
          </div>
        </div>

        {/* 3D Briefcase Illustration */}
        <div className="hidden sm:flex shrink-0 self-center lg:self-auto">
          <div className="relative w-48 h-36 sm:w-56 sm:h-44 lg:w-72 lg:h-52">
            <Image
              src="/image/workexperience.png"
              alt="Work Experience Briefcase"
              fill
              className="object-contain"
              priority
            />
          </div>
        </div>
      </div>

      {/* 2. Section 1: "Your Work Experiences" */}
      <div className="w-full flex flex-col gap-6">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#1D1348] mr-2">
              Your Work Experiences
            </h2>

            {YOUR_STATUS_TABS.map((tab) => {
              const isActive = yourStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setYourStatus(tab.key)}
                  className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#5160E7] text-white shadow-xs"
                      : "border border-gray-200 text-[#475467] hover:bg-gray-50 hover:text-[#1D1348]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4 self-end sm:self-auto">
            <Dropdown>
              <DropdownTrigger>
                <button
                  type="button"
                  className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1D1348] hover:text-[#5160E7] transition-colors cursor-pointer"
                >
                  <span>{creatorFilter}</span>
                  <FiChevronDown size={15} />
                </button>
              </DropdownTrigger>
              <DropdownMenu
                aria-label="Filter creator"
                onAction={(key) => setCreatorFilter(String(key))}
              >
                <DropdownItem key="Created by you">Created by you</DropdownItem>
                <DropdownItem key="All Experiences">All Experiences</DropdownItem>
              </DropdownMenu>
            </Dropdown>

            <Link
              href="#all-programs"
              className="text-xs sm:text-sm font-semibold text-[#5160E7] hover:underline"
            >
              See All
            </Link>
          </div>
        </div>

        {/* Horizontal Carousel Container — Joined Work Experiences only */}
        {joinedPrograms.length > 0 ? (
          <div className="relative w-full">
            <div
              ref={carouselRef}
              className="w-full flex items-stretch gap-6 overflow-x-auto scrollbar-hide py-2 px-1"
            >
              {joinedPrograms.map((program) => (
                <div
                  key={`your-${program.id}`}
                  className="w-[300px] sm:w-[350px] shrink-0 flex flex-col"
                >
                  <ProgramCard program={program} isUserExperience={true} />
                </div>
              ))}
            </div>

            {/* Carousel Next Arrow Button */}
            <button
              type="button"
              onClick={scrollCarouselRight}
              aria-label="Next items"
              className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white border border-gray-200 shadow-md items-center justify-center text-gray-700 hover:bg-gray-50 hover:scale-105 transition-all cursor-pointer"
            >
              <FiChevronRight size={18} />
            </button>
          </div>
        ) : isJoinedLoading ? (
          <div className="w-full flex items-center justify-center py-12 text-[#475467] text-sm">
            Loading your work experiences...
          </div>
        ) : (
          <div className="w-full bg-white rounded-2xl border border-gray-100 p-8 text-center text-[#475467] text-sm">
            You have not joined any work experiences yet.
          </div>
        )}
      </div>

      {/* 3. Section 2: Category Filter & Grid */}
      <div id="all-programs" className="w-full flex flex-col gap-6 pt-4">
        {/* Category Pill Buttons: Responsive horizontal scroll across all screens */}
        <div className="w-full overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="flex items-center gap-2 sm:gap-3 w-max min-w-full pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCategory === "all"
                  ? "bg-[#5160E7] text-white shadow-xs"
                  : "border border-gray-200 text-[#475467] hover:bg-gray-50 hover:text-[#1D1348]"
              }`}
            >
              All
            </button>
            {categories.map((cat) => {
              const isActive = selectedCategory === cat._id;
              return (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => setSelectedCategory(cat._id)}
                  className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? "bg-[#5160E7] text-white shadow-xs"
                      : "border border-gray-200 text-[#475467] hover:bg-gray-50 hover:text-[#1D1348]"
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Programs Grid */}
        {categoryFiltered.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {categoryFiltered.map((program) => (
              <ProgramCard
                key={`all-${program.id}`}
                program={program}
                isUserExperience={joinedExperienceIds.has(program.id)}
              />
            ))}
          </div>
        ) : isProgramsLoading ? (
          <div className="w-full flex items-center justify-center py-12 text-[#475467] text-sm">
            Loading work experiences...
          </div>
        ) : (
          <div className="w-full bg-white rounded-2xl border border-gray-100 p-12 text-center text-[#475467] text-sm">
            No work experiences found for this category.
          </div>
        )}
      </div>
    </div>
  );
}

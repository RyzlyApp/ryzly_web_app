"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import moment from "moment";
import {
  Avatar,
  Button,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Skeleton,
  Tabs,
  Tab,
} from "@heroui/react";
import { addToast } from "@heroui/toast";
import {
  RiLightbulbLine,
  RiArrowDownSLine,
  RiEditLine,
  RiDeleteBinLine,
} from "react-icons/ri";
import StandupAudioPlayer from "./StandupAudioPlayer";
import { EditStandupModal } from "../modals";
import {
  useMyStandups,
  useTeamStandups,
  useWorkExperienceProgress,
  useDeleteStandup,
  deriveExperienceProgress,
  getStandupStageId,
  getStandupStageTitle,
} from "@/hook/useWorkExperience";
import { IStandup } from "@/helper/model/workExperience";

export type StandupSubTab = "my" | "team";

interface WorkExperienceStandupsProps {
  workexperienceId?: string;
  initialTab?: StandupSubTab;
}

const STANDUPS_REQUIRED_GOAL = 3;

const getTalentId = (standup: IStandup): string => {
  if (typeof standup.talent === "string") return standup.talent;
  return standup.talent?._id || "";
};

const formatStandupDate = (dateStr?: string): string => {
  if (!dateStr) return "";
  const parsed = moment(dateStr);
  return parsed.isValid() ? parsed.format("MMM D, YYYY") : dateStr;
};

const extractDeleteErrorMessage = (error: unknown): string => {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object") {
    const err = error as {
      message?: string | string[];
      error?: string | { message?: string };
      response?: { data?: { message?: string | string[]; error?: string } };
    };
    const respMsg = err.response?.data?.message ?? err.message;
    if (Array.isArray(respMsg) && respMsg.length > 0) return String(respMsg[0]);
    if (typeof respMsg === "string" && respMsg.trim()) return respMsg;
    if (typeof err.response?.data?.error === "string") {
      return err.response.data.error;
    }
    if (typeof err.error === "string" && err.error.trim()) return err.error;
    if (
      err.error &&
      typeof err.error === "object" &&
      typeof err.error.message === "string"
    ) {
      return err.error.message;
    }
  }
  return "Could not delete standup. Please try again.";
};

export default function WorkExperienceStandups({
  workexperienceId = "",
  initialTab = "my",
}: WorkExperienceStandupsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialResolvedTab: StandupSubTab =
    searchParams?.get("tab") === "team" ? "team" : initialTab;

  const [subTab, setSubTab] = useState<StandupSubTab>(initialResolvedTab);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedStageKey, setSelectedStageKey] = useState<string | null>(null);
  const [editingStandup, setEditingStandup] = useState<IStandup | null>(null);
  const [deletingStandup, setDeletingStandup] = useState<IStandup | null>(null);

  const urlStandupId = searchParams?.get("standupId") || "";
  const urlAction = searchParams?.get("action") || "";

  const updateStandupQueryParams = useCallback(
    (standupId?: string, action?: "edit" | "delete") => {
      const nextParams = new URLSearchParams(searchParams?.toString() || "");
      if (standupId && action) {
        nextParams.set("standupId", standupId);
        nextParams.set("action", action);
      } else {
        nextParams.delete("standupId");
        nextParams.delete("action");
      }
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams]
  );

  const { data: progressData } = useWorkExperienceProgress(workexperienceId);
  const deleteStandupMutation = useDeleteStandup();
  const {
    data: myStandups = [],
    isLoading: isMyLoading,
    refetch: refetchMyStandups,
  } = useMyStandups(workexperienceId);

  const activeEditStandup = useMemo(() => {
    if (urlAction === "edit" && urlStandupId) {
      return (
        myStandups.find((s) => s._id === urlStandupId) ||
        (editingStandup?._id === urlStandupId ? editingStandup : null)
      );
    }
    return editingStandup;
  }, [urlAction, urlStandupId, myStandups, editingStandup]);

  const activeEditStandupId =
    (urlAction === "edit" && urlStandupId) || activeEditStandup?._id || "";

  const activeDeleteStandup = useMemo(() => {
    if (urlAction === "delete" && urlStandupId) {
      return (
        myStandups.find((s) => s._id === urlStandupId) ||
        (deletingStandup?._id === urlStandupId ? deletingStandup : null)
      );
    }
    return deletingStandup;
  }, [urlAction, urlStandupId, myStandups, deletingStandup]);

  const activeDeleteStandupId =
    (urlAction === "delete" && urlStandupId) || activeDeleteStandup?._id || "";

  const handleOpenEdit = (standup: IStandup) => {
    setEditingStandup(standup);
    updateStandupQueryParams(standup._id, "edit");
  };

  const handleCloseEdit = () => {
    setEditingStandup(null);
    updateStandupQueryParams();
  };

  const handleOpenDelete = (standup: IStandup) => {
    setDeletingStandup(standup);
    updateStandupQueryParams(standup._id, "delete");
  };

  const handleCloseDelete = () => {
    setDeletingStandup(null);
    updateStandupQueryParams();
  };

  const {
    data: teamData,
    isLoading: isTeamLoading,
    refetch: refetchTeamStandups,
  } = useTeamStandups(workexperienceId);

  const progress = useMemo(
    () => deriveExperienceProgress(progressData),
    [progressData]
  );

  const resolveStandupStageTitle = (standup: IStandup): string | null =>
    getStandupStageTitle(standup, progress.activeStages);

  const handleConfirmDelete = async () => {
    if (!activeDeleteStandupId) return;
    try {
      await deleteStandupMutation.mutateAsync(activeDeleteStandupId);
      addToast({
        title: "Standup Deleted",
        description: "Your standup entry has been removed.",
        color: "success",
      });
      handleCloseDelete();
    } catch (error) {
      addToast({
        title: "Delete Failed",
        description: extractDeleteErrorMessage(error),
        color: "danger",
      });
    }
  };

  // Resolve stages list and currently selected stageId filter for dropdown
  const stageOptions = progress.stages;
  const defaultStage =
    stageOptions.find((s) => s.status === "current") || stageOptions[0] || null;
  const activeStageFilterId =
    selectedStageKey === "all"
      ? "all"
      : selectedStageKey &&
        stageOptions.some((s) => (s.stageId || String(s.id)) === selectedStageKey)
      ? selectedStageKey
      : defaultStage?.stageId || (defaultStage ? String(defaultStage.id) : "all");

  const isAllStagesSelected = activeStageFilterId === "all";
  const activeStage = isAllStagesSelected
    ? null
    : stageOptions.find(
        (s) => (s.stageId || String(s.id)) === activeStageFilterId
      ) || defaultStage;

  const activeStageTitle = isAllStagesSelected
    ? "All Stages"
    : activeStage?.name || "Stage 1";
  const activeStageShortLabel = isAllStagesSelected
    ? "All Stages"
    : activeStage
    ? `Stage ${activeStage.id}`
    : "Stage 1";

  // Filter My Standups by selected stageId
  const filteredMyStandups = useMemo(() => {
    if (isAllStagesSelected || !activeStageFilterId) return myStandups;
    return myStandups.filter((s) => getStandupStageId(s) === activeStageFilterId);
  }, [myStandups, isAllStagesSelected, activeStageFilterId]);

  // Team members and selected member resolution (defaults to first valid member)
  const teamMembers = useMemo(
    () => (teamData?.members ?? []).filter((m) => Boolean(m?.talent?._id)),
    [teamData]
  );
  const allTeamStandups = useMemo(() => teamData?.standups ?? [], [teamData]);

  // Filter Team Standups by selected stageId
  const filteredTeamStandups = useMemo(() => {
    if (isAllStagesSelected || !activeStageFilterId) return allTeamStandups;
    return allTeamStandups.filter(
      (s) => getStandupStageId(s) === activeStageFilterId
    );
  }, [allTeamStandups, isAllStagesSelected, activeStageFilterId]);

  const selectedMember = useMemo(() => {
    if (selectedMemberId) {
      const matched = teamMembers.find((m) => m.talent._id === selectedMemberId);
      if (matched) return matched;
    }
    return teamMembers[0] ?? null;
  }, [teamMembers, selectedMemberId]);

  const activeMemberId = selectedMember?.talent._id ?? null;

  const displayedStandups = useMemo(() => {
    if (subTab === "my") return filteredMyStandups;
    if (!activeMemberId) return filteredTeamStandups;

    const matchedStandups = filteredTeamStandups.filter(
      (s) => getTalentId(s) === activeMemberId
    );
    if (matchedStandups.length > 0) return matchedStandups;

    const latest = selectedMember?.latestStandup;
    if (
      latest &&
      (isAllStagesSelected || getStandupStageId(latest) === activeStageFilterId)
    ) {
      return [latest];
    }
    return [];
  }, [
    subTab,
    filteredMyStandups,
    filteredTeamStandups,
    activeMemberId,
    selectedMember,
    isAllStagesSelected,
    activeStageFilterId,
  ]);

  const isFeedLoading = subTab === "my" ? isMyLoading : isTeamLoading;

  const handleSubTabChange = (nextTab: StandupSubTab) => {
    setSubTab(nextTab);
    if (nextTab === "team") {
      refetchTeamStandups();
    } else {
      refetchMyStandups();
    }
  };

  const submitUrl = `/dashboard/workexperience/${workexperienceId}/standups/submit`;

  // Circular gauge values based on filtered stage standup count vs goal
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const completedCount = filteredMyStandups.length;
  const progressRatio = Math.min(1, completedCount / STANDUPS_REQUIRED_GOAL);
  const strokeDashoffset = circumference - progressRatio * circumference;

  const renderStageDropdown = () =>
    stageOptions.length > 0 ? (
      <Dropdown placement="bottom-end">
        <DropdownTrigger>
          <Button
            variant="light"
            size="sm"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] hover:text-[#1D1348] transition-colors p-0 h-auto min-w-0 bg-transparent data-[hover=true]:bg-transparent"
            endContent={<RiArrowDownSLine size={16} />}
          >
            {activeStageShortLabel}
          </Button>
        </DropdownTrigger>
        <DropdownMenu
          aria-label="Filter standups by stage"
          selectionMode="single"
          selectedKeys={new Set([activeStageFilterId])}
          onAction={(key) => setSelectedStageKey(String(key))}
        >
          {[
            <DropdownItem key="all">All Stages</DropdownItem>,
            ...stageOptions.map((stage) => (
              <DropdownItem key={stage.stageId || String(stage.id)}>
                {stage.name}
              </DropdownItem>
            )),
          ]}
        </DropdownMenu>
      </Dropdown>
    ) : null;

  return (
    <div className="w-full flex flex-col gap-6 font-inter">
      {/* 1. Header: Title, Sub-tabs Switcher & Submit CTA */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col items-start gap-4 sm:gap-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1D1348] tracking-tight">
            Standups
          </h1>

          {/* Sub-Tab Pills (My Standups vs Team Standups) */}
          <Tabs
            aria-label="Standups views"
            selectedKey={subTab}
            onSelectionChange={(key) => handleSubTabChange(key as StandupSubTab)}
            radius="full"
            variant="light"
            classNames={{
              base: "p-0",
              tabList: "bg-white p-0 gap-1",
              cursor: "bg-[#1D1348] rounded-full shadow-xs",
              tab: "rounded-full px-5 py-2 h-auto text-xs font-semibold data-[selected=true]:text-white",
              tabContent:
                "group-data-[selected=true]:text-white text-[#475467] group-data-[hover=true]:text-[#1D1348] group-data-[selected=true]:font-semibold",
            }}
          >
            <Tab key="my" title="My Standups" />
            <Tab key="team" title="Team Standups" />
          </Tabs>
        </div>

        {/* Submit Standup Button */}
        <Button
          as={Link}
          href={submitUrl}
          className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold transition-colors shadow-xs h-auto min-h-[40px] shrink-0"
        >
          Submit Standup
        </Button>
      </div>

      {/* 2. Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
        {/* Left Column (Stage / Goal / Tips OR Team List) */}
        <div className="lg:col-span-5 w-full flex flex-col gap-6">
          {subTab === "my" ? (
            /* MY STANDUPS LEFT SIDEBAR */
            <>
              {/* Card 1: Stage & Goal with Circular Ring */}
              <div className="bg-white rounded-3xl border border-gray-100 p-6 flex flex-col gap-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-[#1D1348] truncate">
                    {activeStageTitle}
                  </h3>
                  {renderStageDropdown()}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="flex flex-col">
                    <span className="text-xs text-[#3A3A3C] font-medium">
                      Standup goal
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-3xl sm:text-4xl font-extrabold text-[#1C1C1E]">
                        {STANDUPS_REQUIRED_GOAL}
                      </span>
                      <span className="text-xs sm:text-sm text-[#3A3A3C]">
                        standups required
                      </span>
                    </div>
                  </div>

                  {/* Circular Progress Gauge */}
                  <div className="relative w-18 h-18 sm:w-20 sm:h-20 flex items-center justify-center shrink-0">
                    <svg
                      className="w-full h-full -rotate-90 transform"
                      viewBox="0 0 72 72"
                    >
                      {/* Background track */}
                      <circle
                        cx="36"
                        cy="36"
                        r={radius}
                        className="stroke-[#EBEBF5]"
                        strokeWidth="6"
                        fill="transparent"
                      />
                      {/* Active progress arc */}
                      <circle
                        cx="36"
                        cy="36"
                        r={radius}
                        className="stroke-[#5160E7] transition-all duration-700 ease-out"
                        strokeWidth="6"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        fill="transparent"
                      />
                    </svg>

                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-xs sm:text-sm font-bold text-[#1E293B]">
                        {completedCount}/{STANDUPS_REQUIRED_GOAL}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2: Standup tips */}
              <div className="bg-[#F2F4FF] rounded-3xl border border-[#5160E7]/30 p-6 flex flex-col gap-3.5 shadow-xs">
                <div className="flex items-center gap-2 text-[#5160E7]">
                  <RiLightbulbLine size={20} />
                  <h4 className="text-sm sm:text-sm font-bold text-[#1C1C1E]">
                    Standup tips
                  </h4>
                </div>

                <div className="flex flex-col gap-2.5 text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
                  <p>Keep it short (2–3 minutes or a few lines).</p>
                  <p>Focus on progress, next steps, and blockers.</p>
                  <p>Use a voice note if that&apos;s faster.</p>
                </div>
              </div>
            </>
          ) : (
            /* TEAM STANDUPS LEFT SIDEBAR */
            <>
              {/* Card 1: Stage Info */}
              <div className="bg-white rounded-3xl border border-gray-100 p-6 flex flex-col gap-2 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-[#1D1348] truncate">
                    {activeStageTitle}
                  </h3>
                  {renderStageDropdown()}
                </div>

                <div className="flex flex-col gap-1 mt-2">
                  <span className="text-xs font-semibold text-[#1C1C1E]">
                    Team Standups
                  </span>
                  <p className="text-xs text-[#3A3A3C] leading-relaxed">
                    Keep up with your team&apos;s progress and identify ways to
                    collaborate.
                  </p>
                </div>
              </div>

              {/* Card 2: Team Members List */}
              <div className="bg-white rounded-3xl border border-gray-100 p-5 flex flex-col gap-1.5 shadow-xs">
                <h4 className="text-sm font-bold text-[#1C1C1E] mb-2 px-2">
                  Team ({teamMembers.length})
                </h4>

                {isTeamLoading ? (
                  <div className="flex flex-col gap-2 p-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center gap-3 p-2">
                        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                        <div className="flex flex-col gap-1.5 flex-1">
                          <Skeleton className="h-3.5 w-28 rounded-lg" />
                          <Skeleton className="h-3 w-20 rounded-lg" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : teamMembers.length === 0 ? (
                  <p className="text-xs text-[#475467] px-2 py-3">
                    No team members have submitted standups yet.
                  </p>
                ) : (
                  <div className="flex flex-col gap-1">
                    {teamMembers.map((member) => {
                      const memberId = member.talent._id;
                      const fullName = `${member.talent.firstName} ${member.talent.lastName}`.trim();
                      const isSelected = activeMemberId === memberId;
                      const stageMemberCount = isAllStagesSelected
                        ? member.standupCount
                        : filteredTeamStandups.filter(
                            (s) => getTalentId(s) === memberId
                          ).length;
                      const subtitle =
                        member.talent.role ||
                        `${stageMemberCount} ${
                          stageMemberCount === 1 ? "standup" : "standups"
                        }`;

                      return (
                        <button
                          key={memberId}
                          type="button"
                          onClick={() => setSelectedMemberId(memberId)}
                          className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-all text-left cursor-pointer ${
                            isSelected
                              ? "bg-[#F2F4FF] shadow-xs"
                              : "hover:bg-gray-50"
                          }`}
                        >
                          <div className="relative shrink-0">
                            <Avatar
                              name={fullName}
                              src={member.talent.profilePicture}
                              className="w-10 h-10 text-xs font-bold bg-[#F2F4FF] text-[#5160E7]"
                            />
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] ring-2 ring-white" />
                          </div>

                          <div className="flex flex-col overflow-hidden">
                            <span className="text-xs sm:text-sm font-bold text-[#1C1C1E] truncate">
                              {fullName}
                            </span>
                            <span className="text-[11px] sm:text-xs text-[#3A3A3C] truncate">
                              {subtitle}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right Column: Standup Entries Feed */}
        <div className="lg:col-span-7 w-full flex flex-col gap-6">
          {isFeedLoading ? (
            <div className="flex flex-col gap-6">
              {[1, 2].map((i) => (
                <div key={i} className="flex flex-col gap-2.5">
                  <Skeleton className="h-4 w-28 rounded-lg" />
                  <div className="bg-white rounded-3xl border border-gray-100 p-6 flex flex-col gap-5 shadow-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                      {[1, 2, 3].map((col) => (
                        <div key={col} className="flex flex-col gap-2">
                          <Skeleton className="h-3 w-16 rounded-md" />
                          <Skeleton className="h-3.5 w-full rounded-md" />
                          <Skeleton className="h-3.5 w-4/5 rounded-md" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : displayedStandups.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-100 p-8 flex flex-col items-center justify-center text-center gap-2 shadow-xs">
              <h4 className="text-sm sm:text-base font-bold text-[#1D1348]">
                {isAllStagesSelected
                  ? "No standups yet"
                  : `No standups for ${activeStageShortLabel}`}
              </h4>
              <p className="text-xs sm:text-sm text-[#475467] max-w-sm leading-relaxed">
                {subTab === "my"
                  ? isAllStagesSelected
                    ? "Submit your first standup update to share progress, next steps, and any blockers."
                    : `No standup updates found for ${activeStageTitle}. Submit one or switch stages in the dropdown.`
                  : isAllStagesSelected
                  ? "Standup updates from your team will appear here once submitted."
                  : `No team standup updates found for ${activeStageTitle}.`}
              </p>
            </div>
          ) : (
            displayedStandups.map((standup) => {
              const stageTitle = resolveStandupStageTitle(standup);

              return (
                <div key={standup._id} className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold text-[#1C1C1E]">
                        {formatStandupDate(standup.createdAt)}
                      </span>
                      {stageTitle && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F2F4FF] text-[#5160E7]">
                          {stageTitle}
                        </span>
                      )}
                    </div>

                    {subTab === "my" && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(standup)}
                          aria-label="Edit standup"
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#5160E7] hover:bg-[#F2F4FF] transition-colors cursor-pointer"
                          title="Edit standup"
                        >
                          <RiEditLine size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDelete(standup)}
                          aria-label="Delete standup"
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F04438] hover:bg-[#FEF3F2] transition-colors cursor-pointer"
                          title="Delete standup"
                        >
                          <RiDeleteBinLine size={16} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-3xl border border-gray-100 p-6 flex flex-col gap-5 shadow-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                      {/* Worked on */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] sm:text-xs font-bold text-[#10B981]">
                          Worked on
                        </span>
                        <p className="text-xs text-[#3A3A3C] leading-relaxed">
                          {standup.previousWork}
                        </p>
                      </div>

                      {/* Next */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] sm:text-xs font-bold text-[#5160E7]">
                          Next
                        </span>
                        <p className="text-xs text-[#3A3A3C] leading-relaxed">
                          {standup.nextWork}
                        </p>
                      </div>

                      {/* Blockers */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] sm:text-xs font-bold text-[#F59E0B]">
                          Blockers
                        </span>
                        <p className="text-xs text-[#3A3A3C] leading-relaxed">
                          {standup.hasBlockers
                            ? standup.blockerVoiceMessage?.url
                              ? "Blocked — listen to voice note below."
                              : "Facing blockers."
                            : "None at the moment."}
                        </p>
                      </div>
                    </div>

                    {/* Audio player */}
                    {standup.blockerVoiceMessage?.url && (
                      <StandupAudioPlayer src={standup.blockerVoiceMessage.url} />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Edit Standup Modal */}
      <EditStandupModal
        isOpen={Boolean(activeEditStandupId && activeEditStandup)}
        onOpenChange={(open) => {
          if (!open) handleCloseEdit();
        }}
        standupId={activeEditStandupId}
        standup={activeEditStandup}
        stages={progress.activeStages}
        currentStageId={progress.currentStage?._id}
      />

      {/* Delete Standup Confirmation Modal */}
      <Modal
        isOpen={Boolean(activeDeleteStandupId)}
        onOpenChange={(open) => {
          if (!open && !deleteStandupMutation.isPending) {
            handleCloseDelete();
          }
        }}
        placement="center"
        backdrop="blur"
        size="sm"
        classNames={{
          base: "bg-white rounded-3xl border border-gray-100 shadow-xl font-inter",
          closeButton:
            "top-4 right-4 text-[#64748B] hover:text-[#1D1348] hover:bg-gray-100 rounded-full p-1.5 cursor-pointer",
        }}
      >
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1 pt-6 pb-2">
                <h3 className="text-lg font-bold text-[#1D1348]">
                  Delete Standup?
                </h3>
              </ModalHeader>
              <ModalBody className="py-2">
                <p className="text-xs sm:text-sm text-[#475467] leading-relaxed">
                  Are you sure you want to delete this standup update? This
                  action cannot be undone.
                </p>
              </ModalBody>
              <ModalFooter className="pt-3 pb-5 flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="bordered"
                  isDisabled={deleteStandupMutation.isPending}
                  onPress={onClose}
                  className="bg-white border border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-5 py-2 text-xs sm:text-sm font-semibold h-auto min-h-[38px]"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  isLoading={deleteStandupMutation.isPending}
                  isDisabled={deleteStandupMutation.isPending}
                  onPress={handleConfirmDelete}
                  className="bg-[#F04438] hover:bg-[#F04438]/90 text-white rounded-full px-6 py-2 text-xs sm:text-sm font-semibold shadow-xs h-auto min-h-[38px]"
                >
                  Delete
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  Button,
  Chip,
  Progress,
  Skeleton,
} from "@heroui/react";
import { RiArrowRightLine } from "react-icons/ri";

export interface EnrolledExperience {
  id: string;
  title: string;
  company: string;
  industry: string;
  stageNumber: number;
  totalStages: number;
  progressPercentage: number;
  isCurrent?: boolean;
}

interface SwitchExperienceModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  currentExperienceId?: string;
  experiences?: EnrolledExperience[];
  isLoading?: boolean;
}

export default function SwitchExperienceModal({
  isOpen,
  onOpenChange,
  currentExperienceId = "",
  experiences = [],
  isLoading = false,
}: SwitchExperienceModalProps) {
  const router = useRouter();

  const handleSwitch = (expId: string) => {
    onOpenChange(false);
    router.push(`/dashboard/workexperience/${expId}`);
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="center"
      backdrop="blur"
      size="2xl"
      scrollBehavior="inside"
      classNames={{
        base: "bg-white rounded-3xl pb-3 border border-gray-100 shadow-xl max-w-xl font-inter",
        closeButton: "right-8 text-gray-400 hover:text-gray-700 cursor-pointer",
      }}
    >
      <ModalContent>
        {() => (
          <>
            <ModalHeader className="flex flex-col gap-1 pb-2">
              <h2 className="text-xl sm:text-2xl font-bold text-[#1D1348] tracking-tight">
                Switch Work Experience
              </h2>
              <p className="text-xs sm:text-sm text-[#3A3A3C] font-normal">
                Choose another joined work experience to continue.
              </p>
            </ModalHeader>

            <ModalBody className="py-2 flex flex-col gap-4">
              {/* Joined Experiences List */}
              {isLoading ? (
                <div className="flex flex-col gap-3">
                  {[1, 2].map((item) => (
                    <div
                      key={item}
                      className="border border-gray-100 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 bg-white"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-2 flex-1">
                          <Skeleton className="h-4 w-48 rounded-lg" />
                          <Skeleton className="h-3 w-32 rounded-md" />
                        </div>
                        <Skeleton className="h-8 w-20 rounded-full shrink-0" />
                      </div>
                      <Skeleton className="h-2 w-44 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : experiences.length === 0 ? (
                <div className="border border-gray-100 rounded-2xl p-6 text-center bg-gray-50/50">
                  <p className="text-xs sm:text-sm text-[#475467]">
                    You haven&apos;t joined any other work experiences yet.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {experiences.map((exp) => {
                    const isCurrent =
                      exp.isCurrent || exp.id === currentExperienceId;
                    const metaLine = [exp.company, exp.industry]
                      .filter(Boolean)
                      .join(" • ");

                    return (
                      <div
                        key={exp.id}
                        className="border border-gray-100 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 bg-white shadow-xs hover:border-gray-200 transition-all"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <h3 className="text-sm sm:text-base font-bold text-[#1C1C1E] truncate">
                              {exp.title}
                            </h3>
                            {metaLine && (
                              <span className="text-xs text-[#3A3A3C] truncate">
                                {metaLine}
                              </span>
                            )}
                          </div>

                          {isCurrent ? (
                            <Chip
                              variant="flat"
                              size="sm"
                              classNames={{
                                base: "bg-[#E8FAF0] text-[#10B981] h-6 px-3 rounded-full border-none shrink-0",
                                content: "font-semibold text-xs p-0 leading-none",
                              }}
                            >
                              Currently viewing
                            </Chip>
                          ) : (
                            <Button
                              type="button"
                              onPress={() => handleSwitch(exp.id)}
                              className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-5 py-2 text-xs font-semibold h-auto min-h-[34px] shrink-0 transition-colors shadow-xs"
                            >
                              Switch
                            </Button>
                          )}
                        </div>

                        {/* Progress Bar & Stage Indicator */}
                        {exp.totalStages > 0 && (
                          <div className="flex items-center gap-3 pt-1">
                            <div className="w-40 sm:w-48">
                              <Progress
                                aria-label={`${exp.title} Progress`}
                                value={exp.progressPercentage}
                                size="sm"
                                radius="full"
                                classNames={{
                                  base: "w-full",
                                  track: "bg-[#EBEBF5] h-1.5",
                                  indicator: "bg-[#5160E7] h-1.5",
                                }}
                              />
                            </div>
                            <span className="text-xs text-[#3A3A3C] font-medium whitespace-nowrap">
                              {isCurrent
                                ? `Stage ${exp.stageNumber} of ${exp.totalStages} • ${exp.progressPercentage}%`
                                : `${exp.totalStages} ${
                                    exp.totalStages === 1 ? "stage" : "stages"
                                  }`}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom Explore Callout */}
              <div className="bg-[#F2F4FF] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border border-[#EEF0FF]">
                <div className="flex flex-col gap-0.5">
                  <h4 className="text-xs sm:text-sm font-bold text-[#1C1C1E]">
                    Want another work experience?
                  </h4>
                  <p className="text-xs text-[#3A3A3C]">
                    Explore and enrol in more experiences to grow your skills.
                  </p>
                </div>

                <Link
                  href="/dashboard/workexperience"
                  onClick={() => onOpenChange(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5160E7] hover:underline transition-colors shrink-0"
                >
                  <span>Explore Experiences</span>
                  <RiArrowRightLine size={14} />
                </Link>
              </div>
            </ModalBody>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}

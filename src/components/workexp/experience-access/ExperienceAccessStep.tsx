"use client";

import React from "react";
import { FiArrowRight, FiUserCheck, FiUserPlus } from "react-icons/fi";
import { ExperienceStep } from "@/hook/useExperienceFlow";

interface ExperienceAccessStepProps {
  onSelect: (step: ExperienceStep) => void;
}

export default function ExperienceAccessStep({
  onSelect,
}: ExperienceAccessStepProps) {
  return (
    <div className="w-full flex flex-col items-center text-center font-figtree">
      {/* Icon Badge */}
      <div className="w-14 h-14 rounded-2xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center mb-4">
        <FiUserCheck size={26} />
      </div>

      {/* Title */}
      <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1D1348] tracking-tight">
        Welcome to Experience
      </h2>

      {/* Message */}
      <p className="mt-2 text-sm sm:text-base text-[#475467] max-w-sm font-normal">
        Do you already have an account with us?
      </p>

      {/* Options */}
      <div className="mt-8 w-full flex flex-col gap-3">
        <button
          type="button"
          onClick={() => onSelect("login")}
          className="w-full p-4 rounded-2xl bg-white border border-[#ECEBF0] hover:border-[#5160E7] hover:bg-[#F2F4FF]/50 transition-all duration-200 flex items-center justify-between group cursor-pointer text-left shadow-2xs"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F2F4FF] group-hover:bg-[#5160E7] text-[#5160E7] group-hover:text-white flex items-center justify-center transition-colors">
              <FiUserCheck size={20} />
            </div>
            <div>
              <p className="text-sm sm:text-base font-bold text-[#101828]">
                I already have an account
              </p>
              <p className="text-xs text-[#475467]">
                Log in and continue to Experience
              </p>
            </div>
          </div>
          <FiArrowRight
            size={18}
            className="text-[#64748B] group-hover:text-[#5160E7] group-hover:translate-x-1 transition-all"
          />
        </button>

        <button
          type="button"
          onClick={() => onSelect("signup")}
          className="w-full p-4 rounded-2xl bg-white border border-[#ECEBF0] hover:border-[#5160E7] hover:bg-[#F2F4FF]/50 transition-all duration-200 flex items-center justify-between group cursor-pointer text-left shadow-2xs"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F2F4FF] group-hover:bg-[#5160E7] text-[#5160E7] group-hover:text-white flex items-center justify-center transition-colors">
              <FiUserPlus size={20} />
            </div>
            <div>
              <p className="text-sm sm:text-base font-bold text-[#101828]">
                {`I'm new here — Sign up`}
              </p>
              <p className="text-xs text-[#475467]">
                Create a quick account to get started
              </p>
            </div>
          </div>
          <FiArrowRight
            size={18}
            className="text-[#64748B] group-hover:text-[#5160E7] group-hover:translate-x-1 transition-all"
          />
        </button>
      </div>
    </div>
  );
}

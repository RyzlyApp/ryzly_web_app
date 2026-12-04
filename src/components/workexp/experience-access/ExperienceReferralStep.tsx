"use client";

import React, { useState } from "react";
import { CustomButton } from "@/components/custom";
import { FiHeart } from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";

interface ExperienceReferralStepProps {
  onSubmit: (referralSource: string) => void;
  isSubmitting: boolean;
}

const REFERRAL_OPTIONS = [
  { id: "Social media", label: "Social media (Twitter/X, LinkedIn, IG, TikTok)" },
  { id: "Friends or family", label: "Friends or family" },
  { id: "Google/search engines", label: "Google / Search engines" },
  { id: "Online advertisements", label: "Online advertisements" },
  { id: "Community/events", label: "Community / Tech events" },
  { id: "Other", label: "Other" },
];

export default function ExperienceReferralStep({
  onSubmit,
  isSubmitting,
}: ExperienceReferralStepProps) {
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [otherText, setOtherText] = useState<string>("");
  const [error, setError] = useState<string>("");

  const handleSelect = (optionId: string) => {
    setSelectedOption(optionId);
    setError("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedOption) {
      setError("Please select how you heard about us.");
      return;
    }

    if (selectedOption === "Other" && !otherText.trim()) {
      setError("Please specify how you discovered us.");
      return;
    }

    const finalAnswer =
      selectedOption === "Other"
        ? `Other: ${otherText.trim()}`
        : selectedOption;

    onSubmit(finalAnswer);
  };

  return (
    <div className="w-full flex flex-col font-figtree">
      {/* Icon Badge */}
      <div className="w-12 h-12 rounded-2xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center mb-3 mx-auto">
        <FiHeart size={22} />
      </div>

      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-[#1D1348] tracking-tight">
          How did you hear about us?
        </h2>
        <p className="mt-1 text-sm text-[#475467] max-w-sm mx-auto font-normal">
          We&apos;d love to know how you discovered our platform.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
          {REFERRAL_OPTIONS.map((opt) => {
            const isSelected = selectedOption === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelect(opt.id)}
                className={`w-full p-3 rounded-xl border text-left text-sm font-medium transition-all duration-150 flex items-center justify-between cursor-pointer ${
                  isSelected
                    ? "bg-[#F2F4FF] border-[#5160E7] text-[#1D1348] shadow-2xs font-semibold"
                    : "bg-white border-[#ECEBF0] text-[#475467] hover:border-[#5160E7]/60 hover:bg-gray-50/50"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    isSelected
                      ? "border-[#5160E7] bg-[#5160E7]"
                      : "border-gray-300 bg-white"
                  }`}
                >
                  {isSelected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Other text input when 'Other' selected */}
        <AnimatePresence>
          {selectedOption === "Other" && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="mt-1"
            >
              <label className="block text-xs font-semibold text-[#101828] mb-1">
                Please specify
              </label>
              <input
                type="text"
                value={otherText}
                onChange={(e) => {
                  setOtherText(e.target.value);
                  setError("");
                }}
                placeholder="e.g. A friend at university, YouTube review..."
                maxLength={120}
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:border-[#5160E7] focus:ring-2 focus:ring-[#5160E7]/20 outline-none text-sm text-[#101828] transition-all"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <p className="text-xs text-red-500 font-medium mt-1 text-center">
            {error}
          </p>
        )}

        <CustomButton
          type="submit"
          variant="primary"
          fullWidth
          size="lg"
          isLoading={isSubmitting}
          isDisabled={isSubmitting || !selectedOption}
          className="mt-4"
        >
          Continue to Experience
        </CustomButton>
      </form>
    </div>
  );
}

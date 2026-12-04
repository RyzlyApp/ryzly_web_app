"use client";

import React, { useState, FormEvent } from "react";
import { InputOtp } from "@heroui/react";
import { CustomButton } from "@/components/custom";
import { FiArrowLeft, FiShield } from "react-icons/fi";

interface ExperienceOtpStepProps {
  onBack: () => void;
  email: string;
  userId?: string;
  onSubmit: (otp: string) => void;
  onResendOtp: (email: string) => void;
  isVerifying: boolean;
  isResending: boolean;
  startTimer: boolean;
  initialTime: number;
}

export default function ExperienceOtpStep({
  onBack,
  email,
  onSubmit,
  onResendOtp,
  isVerifying,
  isResending,
  startTimer,
  initialTime,
}: ExperienceOtpStepProps) {
  const [otpValue, setOtpValue] = useState<string>("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (otpValue.length === 6) {
      onSubmit(otpValue);
    }
  };

  return (
    <div className="w-full flex flex-col items-center text-center font-figtree">
      {/* Back button */}
      <div className="w-full flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={onBack}
          className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-[#475467] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Go back"
        >
          <FiArrowLeft size={16} />
        </button>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          Step 2 of 2 • Verification
        </span>
        <div className="w-8" />
      </div>

      {/* Icon */}
      <div className="w-14 h-14 rounded-2xl bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center mb-3">
        <FiShield size={26} />
      </div>

      <h2 className="text-2xl font-bold text-[#1D1348] tracking-tight">
        Verify your email
      </h2>

      <p className="mt-1 text-sm text-[#475467] max-w-xs">
        Enter the 6-character code sent to{" "}
        <span className="font-semibold text-[#101828] break-all">{email || "your email"}</span>
      </p>

      <form onSubmit={handleSubmit} className="mt-6 w-full flex flex-col items-center gap-5">
        {/* HeroUI OTP Input */}
        <div className="w-full flex justify-center py-2">
          <InputOtp
            length={6}
            value={otpValue}
            size="lg"
            allowedKeys="^[a-zA-Z0-9]*$"
            onValueChange={setOtpValue}
            autoFocus
          />
        </div>

        {/* Resend info / button */}
        <div className="w-full flex items-center justify-between text-xs text-[#475467] px-1">
          {startTimer ? (
            <span>
              Resend code in{" "}
              <strong className="text-[#101828]">0:{initialTime < 10 ? `0${initialTime}` : initialTime}</strong>
            </span>
          ) : (
            <button
              type="button"
              disabled={isResending || !email}
              onClick={() => onResendOtp(email)}
              className="font-semibold text-[#5160E7] hover:underline cursor-pointer disabled:opacity-50"
            >
              {isResending ? "Resending..." : "Resend code"}
            </button>
          )}

          <span className="text-[#64748B]">Check spam if not seen</span>
        </div>

        <CustomButton
          type="submit"
          variant="primary"
          fullWidth
          size="lg"
          isLoading={isVerifying}
          isDisabled={otpValue.length !== 6 || isVerifying}
          className="mt-2"
        >
          Verify & Continue
        </CustomButton>
      </form>
    </div>
  );
}

"use client";

import React from "react";
import { Modal, ModalContent, ModalBody } from "@heroui/react";
import useExperienceFlow from "@/hook/useExperienceFlow";
import ExperienceAccessStep from "./ExperienceAccessStep";
import ExperienceLoginStep from "./ExperienceLoginStep";
import ExperienceSignupStep from "./ExperienceSignupStep";
import ExperienceOtpStep from "./ExperienceOtpStep";
import ExperienceReferralStep from "./ExperienceReferralStep";

export default function ExperienceAccessModal() {
  const {
    step,
    isOpen,
    pendingUserId,
    pendingEmail,
    initialTime,
    startTimer,
    setExperienceStep,
    closeModal,
    loginMutation,
    signupMutation,
    resendOtpMutation,
    verifyOtpMutation,
    submitReferralMutation,
  } = useExperienceFlow();

  if (!isOpen || !step) {
    return null;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      placement="center"
      backdrop="blur"
      size="md"
      classNames={{
        base: "bg-white rounded-3xl p-2 sm:p-4 max-w-[480px] shadow-2xl border border-gray-100",
        closeButton: "top-4 right-4 hover:bg-gray-100 rounded-full transition-colors",
      }}
    >
      <ModalContent>
        {() => (
          <ModalBody className="py-4 px-2 sm:px-4">
            {step === "access" && (
              <ExperienceAccessStep onSelect={setExperienceStep} />
            )}

            {step === "login" && (
              <ExperienceLoginStep
                onBack={() => setExperienceStep("access")}
                onSwitchToSignup={() => setExperienceStep("signup")}
                onSubmit={loginMutation.mutate}
                isLoading={loginMutation.isPending}
                defaultEmail={pendingEmail}
              />
            )}

            {step === "signup" && (
              <ExperienceSignupStep
                onBack={() => setExperienceStep("access")}
                onSwitchToLogin={() => setExperienceStep("login")}
                onSubmit={signupMutation.mutate}
                isLoading={signupMutation.isPending}
                defaultEmail={pendingEmail}
              />
            )}

            {step === "otp" && (
              <ExperienceOtpStep
                onBack={() => setExperienceStep("login")}
                email={pendingEmail}
                userId={pendingUserId}
                onSubmit={(otp) =>
                  verifyOtpMutation.mutate({
                    userId: pendingUserId,
                    token: otp,
                  })
                }
                onResendOtp={resendOtpMutation.mutate}
                isVerifying={verifyOtpMutation.isPending}
                isResending={resendOtpMutation.isPending}
                startTimer={startTimer}
                initialTime={initialTime}
              />
            )}

            {step === "referral" && (
              <ExperienceReferralStep
                onSubmit={submitReferralMutation.mutate}
                isSubmitting={submitReferralMutation.isPending}
              />
            )}
          </ModalBody>
        )}
      </ModalContent>
    </Modal>
  );
}

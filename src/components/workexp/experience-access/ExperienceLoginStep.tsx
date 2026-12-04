"use client";

import React from "react";
import { FormikProvider, useFormik } from "formik";
import * as Yup from "yup";
import { CustomButton, CustomInput } from "@/components/custom";
import { FiArrowLeft } from "react-icons/fi";

interface ExperienceLoginStepProps {
  onBack: () => void;
  onSwitchToSignup: () => void;
  onSubmit: (data: { email: string }) => void;
  isLoading: boolean;
  defaultEmail?: string;
}

const loginSchema = Yup.object({
  email: Yup.string()
    .email("Invalid email format")
    .required("Email is required"),
});

export default function ExperienceLoginStep({
  onBack,
  onSwitchToSignup,
  onSubmit,
  isLoading,
  defaultEmail = "",
}: ExperienceLoginStepProps) {
  const formik = useFormik({
    initialValues: {
      email: defaultEmail,
    },
    enableReinitialize: true,
    validationSchema: loginSchema,
    onSubmit: (values) => {
      onSubmit({ email: values.email.trim() });
    },
  });

  return (
    <div className="w-full flex flex-col font-figtree">
      {/* Back button & step header */}
      <div className="flex items-center gap-2 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-[#475467] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Go back"
        >
          <FiArrowLeft size={16} />
        </button>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          Step 1 of 2 • Login
        </span>
      </div>

      <div className="text-left mb-6">
        <h2 className="text-2xl font-bold text-[#1D1348] tracking-tight">
          Log in to your account
        </h2>
        <p className="mt-1 text-sm text-[#475467]">
          Enter your registered email address to receive your verification code.
        </p>
      </div>

      <FormikProvider value={formik}>
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-5">
          <CustomInput
            name="email"
            label="Email Address"
            placeholder="e.g. alex@example.com"
            type="email"
          />

          <CustomButton
            type="submit"
            variant="primary"
            fullWidth
            size="lg"
            isLoading={isLoading}
            isDisabled={isLoading}
          >
            Send Verification Code
          </CustomButton>

          <div className="flex items-center justify-center gap-1.5 text-xs text-[#475467] pt-2">
            <span>Don&apos;t have an account?</span>
            <button
              type="button"
              onClick={onSwitchToSignup}
              className="font-bold text-[#5160E7] hover:underline cursor-pointer"
            >
              Sign up
            </button>
          </div>
        </form>
      </FormikProvider>
    </div>
  );
}

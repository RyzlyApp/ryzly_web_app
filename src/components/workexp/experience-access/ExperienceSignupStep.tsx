"use client";

import React from "react";
import { FormikProvider, useFormik } from "formik";
import * as Yup from "yup";
import { CustomButton, CustomInput } from "@/components/custom";
import { FiArrowLeft } from "react-icons/fi";

interface ExperienceSignupStepProps {
  onBack: () => void;
  onSwitchToLogin: () => void;
  onSubmit: (data: { email: string }) => void;
  isLoading: boolean;
  defaultEmail?: string;
}

const signupSchema = Yup.object({
  email: Yup.string()
    .email("Invalid email format")
    .required("Email is required"),
  confirmemail: Yup.string()
    .oneOf([Yup.ref("email")], "Emails must match")
    .required("Confirm your email"),
});

export default function ExperienceSignupStep({
  onBack,
  onSwitchToLogin,
  onSubmit,
  isLoading,
  defaultEmail = "",
}: ExperienceSignupStepProps) {
  const formik = useFormik({
    initialValues: {
      email: defaultEmail,
      confirmemail: defaultEmail,
    },
    enableReinitialize: true,
    validationSchema: signupSchema,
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
          Step 1 of 2 • Sign Up
        </span>
      </div>

      <div className="text-left mb-6">
        <h2 className="text-2xl font-bold text-[#1D1348] tracking-tight">
          Create your account
        </h2>
        <p className="mt-1 text-sm text-[#475467]">
          Sign up with your email to start your Experience journey.
        </p>
      </div>

      <FormikProvider value={formik}>
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-4">
          <CustomInput
            name="email"
            label="Email Address"
            placeholder="e.g. alex@example.com"
            type="email"
          />

          <CustomInput
            name="confirmemail"
            label="Confirm Email Address"
            placeholder="Re-enter your email"
            type="email"
          />

          <CustomButton
            type="submit"
            variant="primary"
            fullWidth
            size="lg"
            isLoading={isLoading}
            isDisabled={isLoading}
            className="mt-2"
          >
            Continue
          </CustomButton>

          <p className="text-[11px] text-[#64748B] text-center leading-relaxed">
            By signing up, you agree to our{" "}
            <a
              href="/terms-of-use"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#5160E7] hover:underline font-medium"
            >
              Terms of Use
            </a>{" "}
            and{" "}
            <a
              href="/policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#5160E7] hover:underline font-medium"
            >
              Privacy Policy
            </a>
            .
          </p>

          <div className="flex items-center justify-center gap-1.5 text-xs text-[#475467] pt-2 border-t border-gray-100">
            <span>Already have an account?</span>
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="font-bold text-[#5160E7] hover:underline cursor-pointer"
            >
              Log in
            </button>
          </div>
        </form>
      </FormikProvider>
    </div>
  );
}

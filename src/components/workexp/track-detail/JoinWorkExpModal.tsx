"use client";

import React, { useState, useEffect } from "react";
import {
  Modal,
  ModalContent,
  ModalBody,
  Select,
  SelectItem,
  RadioGroup,
  Radio,
  Checkbox,
  Button,
  cn,
} from "@heroui/react";
import { FormikProvider, useFormik } from "formik";
import * as Yup from "yup";
import { useRouter } from "next/navigation";
import { useAtom, useSetAtom } from "jotai";
import { userAtom, userActionsAtom } from "@/helper/atom/user";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { addToast } from "@heroui/toast";
import httpService, { unsecureHttpService } from "@/helper/services/httpService";
import StorageClass from "@/dal/storage/StorageClass";
import { STORAGE_KEYS } from "@/dal/storage/StorageKeys";
import { CustomInput, CustomPhoneInput } from "@/components/custom";
import { TrackDetailInfo } from "./trackData";
import ExperienceLoginStep from "@/components/workexp/experience-access/ExperienceLoginStep";
import ExperienceOtpStep from "@/components/workexp/experience-access/ExperienceOtpStep";

interface JoinWorkExpModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: TrackDetailInfo;
  workExperienceId?: string;
}

const HOW_DID_YOU_HEAR_OPTIONS = [
  "Twitter",
  "LinkedIn",
  "Instagram",
  "Google / Search",
  "Friends or family",
  "Tech community / Event",
  "Bootcamp",
  "Other",
];

const BOOTCAMP_OPTIONS = [
  "None",
  "Flatiron School",
  "General Assembly",
  "Utiva",
  "AltSchool Africa",
  "Ryzly",
  "ALX",
  "Other",
];

const beforeSignupSchema = Yup.object({
  firstName: Yup.string().required("First name is required"),
  lastName: Yup.string().required("Last name is required"),
  email: Yup.string().email("Invalid email").required("Email is required"),
  phone: Yup.string().required("Phone number is required"),
  howDidYouHear: Yup.string().required("Please select an option"),
  bootCampAttended: Yup.string().optional(),
  wantSupport: Yup.boolean().required(),
  agreeTerms: Yup.boolean().oneOf([true], "You must agree to the Terms and Conditions"),
});

const afterSignupSchema = Yup.object({
  howDidYouHear: Yup.string().required("Please select an option"),
  bootCampAttended: Yup.string().optional(),
  wantSupport: Yup.boolean().required(),
  agreeTerms: Yup.boolean().oneOf([true], "You must agree to the Terms and Conditions"),
});

export default function JoinWorkExpModal({
  isOpen,
  onClose,
  track,
  workExperienceId,
}: JoinWorkExpModalProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [userState] = useAtom(userAtom);
  const dispatch = useSetAtom(userActionsAtom);

  const isAuthenticated = Boolean(
    userState.data?._id ||
    (typeof window !== "undefined" &&
      StorageClass.getValue(STORAGE_KEYS.TOKEN, { isJSON: false }))
  );

  const resolvedWorkExpId =
    workExperienceId || track.mongoId || track._id || "6b0569d2a3a46c48941850fd";

  // Mode for unauthenticated visitors: "register" (Before-Signup form), "login" (enter email), "otp" (verify code)
  const [unauthMode, setUnauthMode] = useState<"register" | "login" | "otp">("register");

  // Pending auth state for in-modal login
  const [pendingUserId, setPendingUserId] = useState<string>("");
  const [pendingEmail, setPendingEmail] = useState<string>("");

  // OTP resend countdown timer
  const [initialTime, setInitialTime] = useState<number>(0);
  const [startTimer, setStartTimer] = useState<boolean>(false);

  useEffect(() => {
    if (initialTime > 0) {
      const timer = setTimeout(() => {
        setInitialTime((prev) => prev - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (initialTime === 0 && startTimer) {
      setStartTimer(false);
    }
  }, [initialTime, startTimer]);

  // Destination route after successful submission
  const destinationUrl = `/dashboard/workexperience/${resolvedWorkExpId}/onboarding?step=level`;

  const recordEnrolledTrack = (trackId: string, mongoId?: string) => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("ryzly_enrolled_tracks");
      const list: string[] = raw ? JSON.parse(raw) : [];
      if (trackId && !list.includes(trackId)) list.push(trackId);
      if (mongoId && !list.includes(mongoId)) list.push(mongoId);
      localStorage.setItem("ryzly_enrolled_tracks", JSON.stringify(list));
    } catch {}
  };

  const getErrorMessage = (error: unknown): string => {
    const axiosErr = error as AxiosError<unknown> | undefined;
    const data = (axiosErr?.response?.data ?? error) as
      | Record<string, unknown>
      | string
      | undefined;
    if (typeof data === "string") return data;
    if (data && typeof data === "object") {
      if (typeof data.message === "string") return data.message;
      if (Array.isArray(data.message) && data.message.length > 0) {
        return String(data.message[0]);
      }
      if (typeof data.error === "string") return data.error;
      if (
        typeof data.error === "object" &&
        data.error !== null &&
        "details" in data.error &&
        typeof (data.error as { details?: { message?: string } }).details?.message === "string"
      ) {
        return (data.error as { details: { message: string } }).details.message;
      }
    }
    return axiosErr?.message || "Failed to process request";
  };

  // After-signup mutation: POST /work-experience/join
  const afterSignupMutation = useMutation({
    mutationFn: ({
      authToken,
      ...payload
    }: {
      howDidYouHear: string;
      bootCampAttended: string;
      wantSupport: boolean;
      workExperienceId: string;
      authToken?: string;
    }) =>
      httpService.post("/work-experience/join", payload, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      }),
    onError: (error: AxiosError) => {
      const message = getErrorMessage(error);
      const isAlreadyPart =
        typeof message === "string" &&
        (message.toLowerCase().includes("already part of this work experience") ||
          message.toLowerCase().includes("already a member") ||
          message.toLowerCase().includes("already enrolled") ||
          message.toLowerCase().includes("already joined"));

      if (isAlreadyPart) {
        recordEnrolledTrack(resolvedWorkExpId, track.id);
        queryClient.invalidateQueries({ queryKey: ["joined-work-experience"] });
        queryClient.invalidateQueries({ queryKey: ["work-experience-progress"] });
        addToast({
          title: "Already Enrolled",
          description: "You are already part of this work experience. Redirecting to your workspace...",
          color: "primary",
        });
        onClose();
        setTimeout(() => {
          router.push(`/dashboard/workexperience/${resolvedWorkExpId}`);
        }, 1500);
        return;
      }

      addToast({
        title: "Error",
        description: message,
        color: "danger",
      });
    },
    onSuccess: (res) => {
      dispatch({ type: "fetch" });
      recordEnrolledTrack(track.id, resolvedWorkExpId);
      queryClient.invalidateQueries({ queryKey: ["joined-work-experience"] });
      queryClient.invalidateQueries({ queryKey: ["work-experience-progress"] });

      addToast({
        title: "Joined Program!",
        description: res?.data?.message || "You have successfully joined the experience program",
        color: "success",
      });

      onClose();
      setTimeout(() => {
        router.push(destinationUrl);
      }, 1500);
    },
  });

  // Before-signup mutation: POST /user-auth/create-work-experience-user -> chains POST /work-experience/join
  const beforeSignupMutation = useMutation({
    mutationFn: (payload: {
      email: string;
      firstName: string;
      lastName: string;
      phone: string;
      howDidYouHear: string;
      bootCampAttended: string;
      wantSupport: boolean;
    }) => {
      const { wantSupport: _wantSupport, ...signupBody } = payload;
      void _wantSupport;
      return unsecureHttpService.post("/user-auth/create-work-experience-user", signupBody);
    },
    onError: (error: AxiosError) => {
      const message = getErrorMessage(error);
      const isAlreadyPart =
        typeof message === "string" &&
        (message.toLowerCase().includes("already part of this work experience") ||
          message.toLowerCase().includes("already a member") ||
          message.toLowerCase().includes("already enrolled") ||
          message.toLowerCase().includes("already joined"));

      if (isAlreadyPart) {
        recordEnrolledTrack(resolvedWorkExpId, track.id);
        addToast({
          title: "Already Enrolled",
          description: "You are already part of this work experience. Redirecting to your workspace...",
          color: "primary",
        });
        onClose();
        setTimeout(() => {
          router.push(`/dashboard/workexperience/${resolvedWorkExpId}`);
        }, 1500);
        return;
      }

      addToast({
        title: "Error",
        description: message,
        color: "danger",
      });
    },
    onSuccess: (res, variables) => {
      const data = res?.data?.data;
      const issuedToken: string | undefined = data?.token || res?.data?.token;

      if (issuedToken) {
        StorageClass.setValue(STORAGE_KEYS.TOKEN, issuedToken);
      }
      StorageClass.setValue(STORAGE_KEYS.TP_TOKEN, "");
      if (data?.userId) {
        StorageClass.setValue(STORAGE_KEYS.USERID, data.userId);
      }
      if (variables.email) {
        StorageClass.setValue(STORAGE_KEYS.USER_EMAIL, variables.email);
      }
      if (data?.details) {
        StorageClass.setValue(
          STORAGE_KEYS.USER_DETAILS,
          JSON.stringify(data.details)
        );
      }
      dispatch({ type: "fetch" });

      // Automatically join the current work experience after creating the user
      afterSignupMutation.mutate({
        howDidYouHear: variables.howDidYouHear,
        bootCampAttended: variables.bootCampAttended || "None",
        wantSupport: variables.wantSupport,
        workExperienceId: resolvedWorkExpId,
        authToken: issuedToken,
      });
    },
  });

  // In-modal Login mutation
  const loginMutation = useMutation({
    mutationFn: (data: { email: string }) =>
      unsecureHttpService.post("/user-auth/login", data),
    onError: (error: AxiosError) => {
      const message = getErrorMessage(error);
      addToast({
        title: "Error",
        description: message,
        color: "danger",
      });
    },
    onSuccess: (res, variables) => {
      const newUserId = res?.data?.data?.userId;
      if (newUserId) {
        setPendingUserId(newUserId);
        StorageClass.setValue(STORAGE_KEYS.USERID, newUserId);
      }
      setPendingEmail(variables.email);
      StorageClass.setValue(STORAGE_KEYS.USER_EMAIL, variables.email);

      addToast({
        title: "Code sent",
        description: res?.data?.message || "Verification code sent to your email",
        color: "success",
      });

      setUnauthMode("otp");
    },
  });

  // In-modal Resend OTP mutation
  const resendOtpMutation = useMutation({
    mutationFn: (email: string) =>
      unsecureHttpService.post("/user-auth/resend-otp", { email }),
    onError: (error: AxiosError) => {
      const message = getErrorMessage(error);
      addToast({
        title: "Error",
        description: message,
        color: "danger",
      });
    },
    onSuccess: (res) => {
      addToast({
        title: "Code resent",
        description: res?.data?.message || "Verification code resent successfully",
        color: "success",
      });
      setStartTimer(true);
      setInitialTime(59);
    },
  });

  // In-modal OTP Verify mutation
  const verifyOtpMutation = useMutation({
    mutationFn: (data: { userId: string; token: string }) =>
      unsecureHttpService.post(
        `/user-auth/verify-token/${data.userId}/${data.token}`,
        data
      ),
    onError: (error: AxiosError) => {
      const message = getErrorMessage(error);
      addToast({
        title: "Error",
        description: message,
        color: "danger",
      });
    },
    onSuccess: async (res) => {
      const token = res?.data?.data?.token;
      const userPayload = res?.data?.data;

      if (token) {
        StorageClass.setValue(STORAGE_KEYS.TOKEN, token);
      }
      StorageClass.setValue(STORAGE_KEYS.TP_TOKEN, "");
      if (userPayload) {
        StorageClass.setValue(
          STORAGE_KEYS.USER_DETAILS,
          JSON.stringify(userPayload)
        );
      }

      addToast({
        title: "Verified",
        description: res?.data?.message || "Email verified successfully",
        color: "success",
      });

      dispatch({ type: "fetch" });
    },
  });

  // Formik for unauthenticated users (before signup)
  const formikBefore = useFormik({
    initialValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      howDidYouHear: "",
      bootCampAttended: "",
      wantSupport: true,
      agreeTerms: false,
    },
    validationSchema: beforeSignupSchema,
    onSubmit: (values) => {
      beforeSignupMutation.mutate({
        email: values.email.trim(),
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        phone: values.phone,
        howDidYouHear: values.howDidYouHear,
        bootCampAttended: values.bootCampAttended || "None",
        wantSupport: values.wantSupport,
      });
    },
  });

  // Formik for authenticated users (after signup)
  const formikAfter = useFormik({
    initialValues: {
      howDidYouHear: "",
      bootCampAttended: "",
      wantSupport: true,
      agreeTerms: false,
    },
    validationSchema: afterSignupSchema,
    onSubmit: (values) => {
      afterSignupMutation.mutate({
        howDidYouHear: values.howDidYouHear,
        bootCampAttended: values.bootCampAttended || "None",
        wantSupport: values.wantSupport,
        workExperienceId: resolvedWorkExpId,
      });
    },
  });

  const isLoading =
    beforeSignupMutation.isPending ||
    afterSignupMutation.isPending ||
    loginMutation.isPending ||
    verifyOtpMutation.isPending;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      placement="center"
      backdrop="blur"
      size="lg"
      classNames={{
        base: "bg-white rounded-3xl p-3 sm:p-5 max-w-[540px] shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto",
        closeButton: "top-5 right-5 hover:bg-gray-100 rounded-full transition-colors",
      }}
    >
      <ModalContent>
        {() => (
          <ModalBody className="py-2 px-1 sm:px-3 font-figtree">
            {/* Authenticated Mode -> After-Signup Form */}
            {isAuthenticated ? (
              <div>
                {/* Header */}
                <div className="text-left mb-4">
                  <h2 className="text-xl sm:text-2xl font-bold text-[#101828] tracking-tight">
                    Join the Work Experience Program
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#475467] leading-relaxed">
                    Take the first step toward real {track.name.toLowerCase()} experience.
                    Fill in your details to get started.
                  </p>
                </div>

                {/* Account Switcher Bar */}
                {/* <div className="flex items-center justify-between text-xs text-[#475467] mb-4 bg-gray-50 px-3 py-2 rounded-xl border border-gray-200">
                  <span className="truncate">
                    Logged in as{" "}
                    <strong className="text-[#101828]">
                      {userState.data?.email || "existing talent"}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      StorageClass.setValue(STORAGE_KEYS.TOKEN, "");
                      StorageClass.setValue(STORAGE_KEYS.USERID, "");
                      StorageClass.setValue(STORAGE_KEYS.USER_DETAILS, "");
                      dispatch({ type: "fetch" });
                      setUnauthMode("login");
                    }}
                    className="text-[#5160E7] font-semibold hover:underline cursor-pointer shrink-0 ml-2"
                  >
                    Switch account
                  </button>
                </div> */}

                {/* Form */}
                <FormikProvider value={formikAfter}>
                  <form
                    onSubmit={formikAfter.handleSubmit}
                    className="flex flex-col gap-4 text-left"
                  >
                    {/* HeroUI Select: How did you hear */}
                    <div className="w-full">
                      <Select
                        label="How did you hear about the Ryzly Work Experience Program?"
                        labelPlacement="outside"
                        placeholder="Select an option"
                        selectedKeys={
                          formikAfter.values.howDidYouHear
                            ? [formikAfter.values.howDidYouHear]
                            : []
                        }
                        onSelectionChange={(keys) => {
                          const selected = Array.from(keys)[0] as string;
                          formikAfter.setFieldValue("howDidYouHear", selected || "");
                        }}
                        isInvalid={Boolean(
                          formikAfter.touched.howDidYouHear &&
                          formikAfter.errors.howDidYouHear
                        )}
                        errorMessage={
                          formikAfter.touched.howDidYouHear &&
                          formikAfter.errors.howDidYouHear
                        }
                        variant="bordered"
                        classNames={{
                          label: "text-xs font-semibold text-[#101828] mb-1",
                          trigger:
                            "bg-white border-gray-300 rounded-xl min-h-[44px] hover:border-[#5160E7]",
                          value: "text-sm text-[#101828]",
                        }}
                      >
                        {HOW_DID_YOU_HEAR_OPTIONS.map((opt) => (
                          <SelectItem key={opt} id={opt} textValue={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </Select>
                    </div>

                    {/* HeroUI Select: Bootcamp */}
                    <div className="w-full">
                      <Select
                        label="Which Bootcamp did you attend? (Optional)"
                        labelPlacement="outside"
                        placeholder="Select an option"
                        selectedKeys={
                          formikAfter.values.bootCampAttended
                            ? [formikAfter.values.bootCampAttended]
                            : []
                        }
                        onSelectionChange={(keys) => {
                          const selected = Array.from(keys)[0] as string;
                          formikAfter.setFieldValue(
                            "bootCampAttended",
                            selected || ""
                          );
                        }}
                        variant="bordered"
                        classNames={{
                          label: "text-xs font-semibold text-[#101828] mb-1",
                          trigger:
                            "bg-white border-gray-300 rounded-xl min-h-[44px] hover:border-[#5160E7]",
                          value: "text-sm text-[#101828]",
                        }}
                      >
                        {BOOTCAMP_OPTIONS.map((opt) => (
                          <SelectItem key={opt} id={opt} textValue={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </Select>
                    </div>

                    {/* HeroUI RadioGroup: Support radio cards */}
                    <div className="w-full">
                      <RadioGroup
                        label="Would you want Ryzly to support you with job opportunity after completing your program?"
                        orientation="horizontal"
                        value={formikAfter.values.wantSupport ? "yes" : "no"}
                        onValueChange={(val) =>
                          formikAfter.setFieldValue("wantSupport", val === "yes")
                        }
                        classNames={{
                          base: "w-full",
                          label: "text-xs font-semibold text-[#101828] mb-1.5",
                          wrapper: "grid grid-cols-2 gap-3 w-full",
                        }}
                      >
                        <Radio
                          value="no"
                          classNames={{
                            base: cn(
                              "inline-flex w-full max-w-full m-0 bg-white hover:bg-gray-50 items-center justify-between",
                              "flex-row-reverse cursor-pointer rounded-xl gap-2 p-3 border border-gray-300",
                              "data-[selected=true]:border-[#5160E7] data-[selected=true]:bg-[#F2F4FF]"
                            ),
                            label: "text-xs sm:text-sm font-semibold text-[#101828]",
                          }}
                        >
                          Not at the moment
                        </Radio>
                        <Radio
                          value="yes"
                          classNames={{
                            base: cn(
                              "inline-flex w-full max-w-full m-0 bg-white hover:bg-gray-50 items-center justify-between",
                              "flex-row-reverse cursor-pointer rounded-xl gap-2 p-3 border border-gray-300",
                              "data-[selected=true]:border-[#5160E7] data-[selected=true]:bg-[#F2F4FF]"
                            ),
                            label: "text-xs sm:text-sm font-semibold text-[#101828]",
                          }}
                        >
                          Yes, Definitely
                        </Radio>
                      </RadioGroup>
                    </div>

                    {/* HeroUI Checkbox: Agree Terms */}
                    <div className="pt-1">
                      <Checkbox
                        isSelected={formikAfter.values.agreeTerms}
                        onValueChange={(val) =>
                          formikAfter.setFieldValue("agreeTerms", val)
                        }
                        isInvalid={Boolean(
                          formikAfter.touched.agreeTerms &&
                          formikAfter.errors.agreeTerms
                        )}
                        color="primary"
                        size="sm"
                        classNames={{
                          label: "text-xs text-[#475467]",
                        }}
                      >
                        I agree to the{" "}
                        <a
                          href="/terms-of-use"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#5160E7] underline font-medium"
                        >
                          Terms and Conditions
                        </a>
                        .
                      </Checkbox>
                      {formikAfter.touched.agreeTerms &&
                        formikAfter.errors.agreeTerms && (
                          <p className="text-[11px] text-red-500 mt-1">
                            {formikAfter.errors.agreeTerms}
                          </p>
                        )}
                    </div>

                    {/* HeroUI Button: Submit */}
                    <Button
                      type="submit"
                      color="primary"
                      size="lg"
                      radius="full"
                      isLoading={isLoading}
                      isDisabled={isLoading}
                      className="w-full mt-3 bg-[#5160E7] text-white font-semibold text-sm shadow-md"
                    >
                      {track.buttonLabel}
                    </Button>
                  </form>
                </FormikProvider>
              </div>
            ) : unauthMode === "login" ? (
              // ================= UNAUTHENTICATED: LOGIN STEP =================
              <ExperienceLoginStep
                onBack={() => setUnauthMode("register")}
                onSwitchToSignup={() => setUnauthMode("register")}
                onSubmit={(data) => loginMutation.mutate(data)}
                isLoading={loginMutation.isPending}
                defaultEmail={pendingEmail}
              />
            ) : unauthMode === "otp" ? (
              // ================= UNAUTHENTICATED: OTP STEP =================
              <ExperienceOtpStep
                onBack={() => setUnauthMode("login")}
                email={pendingEmail}
                userId={pendingUserId}
                onSubmit={(otp) =>
                  verifyOtpMutation.mutate({
                    userId: pendingUserId,
                    token: otp,
                  })
                }
                onResendOtp={(email) => resendOtpMutation.mutate(email)}
                isVerifying={verifyOtpMutation.isPending}
                isResending={resendOtpMutation.isPending}
                startTimer={startTimer}
                initialTime={initialTime}
              />
            ) : (
              // ================= UNAUTHENTICATED: REGISTER STEP =================
              <div>
                {/* Header */}
                <div className="text-left mb-6">
                  <h2 className="text-xl sm:text-2xl font-bold text-[#101828] tracking-tight">
                    Join the Work Experience Program
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#475467] leading-relaxed">
                    Take the first step toward real {track.name.toLowerCase()} experience.
                    Fill in your details to get started.
                  </p>
                </div>

                <FormikProvider value={formikBefore}>
                  <form
                    onSubmit={formikBefore.handleSubmit}
                    className="flex flex-col gap-3.5 text-left"
                  >
                    {/* First Name & Last Name */}
                    <div className="grid grid-cols-2 gap-3">
                      <CustomInput
                        name="firstName"
                        label="First Name"
                        placeholder="Jane"
                      />
                      <CustomInput
                        name="lastName"
                        label="Last Name"
                        placeholder="Doe"
                      />
                    </div>

                    {/* Email */}
                    <CustomInput
                      name="email"
                      label="Email Address"
                      placeholder="janedoe@gmail.com"
                      type="email"
                    />

                    {/* Phone */}
                    <CustomPhoneInput
                      name="phone"
                      label="Phone Number"
                      placeholder="Enter phone number"
                    />

                    {/* HeroUI Select: How did you hear */}
                    <div className="w-full">
                      <Select
                        label="How did you hear about the Ryzly Work Experience Program?"
                        labelPlacement="outside"
                        placeholder="Select an option"
                        selectedKeys={
                          formikBefore.values.howDidYouHear
                            ? [formikBefore.values.howDidYouHear]
                            : []
                        }
                        onSelectionChange={(keys) => {
                          const selected = Array.from(keys)[0] as string;
                          formikBefore.setFieldValue(
                            "howDidYouHear",
                            selected || ""
                          );
                        }}
                        isInvalid={Boolean(
                          formikBefore.touched.howDidYouHear &&
                          formikBefore.errors.howDidYouHear
                        )}
                        errorMessage={
                          formikBefore.touched.howDidYouHear &&
                          formikBefore.errors.howDidYouHear
                        }
                        variant="bordered"
                        classNames={{
                          label: "text-xs font-semibold text-[#101828] mb-1",
                          trigger:
                            "bg-white border-gray-300 rounded-xl min-h-[44px] hover:border-[#5160E7]",
                          value: "text-sm text-[#101828]",
                        }}
                      >
                        {HOW_DID_YOU_HEAR_OPTIONS.map((opt) => (
                          <SelectItem key={opt} id={opt} textValue={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </Select>
                    </div>

                    {/* HeroUI Select: Bootcamp */}
                    <div className="w-full">
                      <Select
                        label="Which Bootcamp did you attend? (Optional)"
                        labelPlacement="outside"
                        placeholder="Select an option"
                        selectedKeys={
                          formikBefore.values.bootCampAttended
                            ? [formikBefore.values.bootCampAttended]
                            : []
                        }
                        onSelectionChange={(keys) => {
                          const selected = Array.from(keys)[0] as string;
                          formikBefore.setFieldValue(
                            "bootCampAttended",
                            selected || ""
                          );
                        }}
                        variant="bordered"
                        classNames={{
                          label: "text-xs font-semibold text-[#101828] mb-1",
                          trigger:
                            "bg-white border-gray-300 rounded-xl min-h-[44px] hover:border-[#5160E7]",
                          value: "text-sm text-[#101828]",
                        }}
                      >
                        {BOOTCAMP_OPTIONS.map((opt) => (
                          <SelectItem key={opt} id={opt} textValue={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </Select>
                    </div>

                    {/* HeroUI RadioGroup: Support radio cards */}
                    <div className="w-full">
                      <RadioGroup
                        label="Would you want Ryzly to support you with job opportunity after completing your program?"
                        orientation="horizontal"
                        value={formikBefore.values.wantSupport ? "yes" : "no"}
                        onValueChange={(val) =>
                          formikBefore.setFieldValue("wantSupport", val === "yes")
                        }
                        classNames={{
                          base: "w-full",
                          label: "text-xs font-semibold text-[#101828] mb-1.5",
                          wrapper: "grid grid-cols-2 gap-3 w-full",
                        }}
                      >
                        <Radio
                          value="no"
                          classNames={{
                            base: cn(
                              "inline-flex w-full max-w-full m-0 bg-white hover:bg-gray-50 items-center justify-between",
                              "flex-row-reverse cursor-pointer rounded-xl gap-2 p-3 border border-gray-300",
                              "data-[selected=true]:border-[#5160E7] data-[selected=true]:bg-[#F2F4FF]"
                            ),
                            label: "text-xs sm:text-sm font-semibold text-[#101828]",
                          }}
                        >
                          Not at the moment
                        </Radio>
                        <Radio
                          value="yes"
                          classNames={{
                            base: cn(
                              "inline-flex w-full max-w-full m-0 bg-white hover:bg-gray-50 items-center justify-between",
                              "flex-row-reverse cursor-pointer rounded-xl gap-2 p-3 border border-gray-300",
                              "data-[selected=true]:border-[#5160E7] data-[selected=true]:bg-[#F2F4FF]"
                            ),
                            label: "text-xs sm:text-sm font-semibold text-[#101828]",
                          }}
                        >
                          Yes, Definitely
                        </Radio>
                      </RadioGroup>
                    </div>

                    {/* HeroUI Checkbox: Agree Terms */}
                    <div className="pt-1">
                      <Checkbox
                        isSelected={formikBefore.values.agreeTerms}
                        onValueChange={(val) =>
                          formikBefore.setFieldValue("agreeTerms", val)
                        }
                        isInvalid={Boolean(
                          formikBefore.touched.agreeTerms &&
                          formikBefore.errors.agreeTerms
                        )}
                        color="primary"
                        size="sm"
                        classNames={{
                          label: "text-xs text-[#475467]",
                        }}
                      >
                        I agree to the{" "}
                        <a
                          href="/terms-of-use"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#5160E7] underline font-medium"
                        >
                          Terms and Conditions
                        </a>
                        .
                      </Checkbox>
                      {formikBefore.touched.agreeTerms &&
                        formikBefore.errors.agreeTerms && (
                          <p className="text-[11px] text-red-500 mt-1">
                            {formikBefore.errors.agreeTerms}
                          </p>
                        )}
                    </div>

                    {/* HeroUI Button: Submit */}
                    <Button
                      type="submit"
                      color="primary"
                      size="lg"
                      radius="full"
                      isLoading={isLoading}
                      isDisabled={isLoading}
                      className="w-full mt-3 bg-[#5160E7] text-white font-semibold text-sm shadow-md"
                    >
                      {track.buttonLabel}
                    </Button>

                    {/* Switch to Login for Existing Account Holders */}
                    <div className="text-center text-xs text-[#475467] pt-2">
                      Already have an account?{" "}
                      <button
                        type="button"
                        onClick={() => setUnauthMode("login")}
                        className="text-[#5160E7] font-semibold hover:underline cursor-pointer"
                      >
                        Log in
                      </button>
                    </div>
                  </form>
                </FormikProvider>
              </div>
            )}
          </ModalBody>
        )}
      </ModalContent>
    </Modal>
  );
}

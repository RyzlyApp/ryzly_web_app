"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useAtom, useSetAtom } from "jotai";
import { userAtom, userActionsAtom } from "@/helper/atom/user";
import { useMutation } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { addToast } from "@heroui/toast";
import httpService, { unsecureHttpService } from "@/helper/services/httpService";
import StorageClass from "@/dal/storage/StorageClass";
import { STORAGE_KEYS } from "@/dal/storage/StorageKeys";
import { handleError } from "@/helper/utils/hanlderAxoisError";

export type ExperienceStep = "access" | "login" | "signup" | "otp" | "referral";

const VALID_STEPS: ExperienceStep[] = [
  "access",
  "login",
  "signup",
  "otp",
  "referral",
];

const REFERRAL_STORAGE_PREFIX = "ryzly_exp_referral_";

export default function useExperienceFlow() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [userState] = useAtom(userAtom);
  const dispatch = useSetAtom(userActionsAtom);

  const currentUser = userState.data;
  const currentUserId = currentUser?._id;

  // Derive active modal step from query params
  const rawStep = searchParams.get("experience");
  const step: ExperienceStep | null = VALID_STEPS.includes(rawStep as ExperienceStep)
    ? (rawStep as ExperienceStep)
    : null;
  const isOpen = step !== null;

  // Local pending auth state (fallback to StorageClass for resilient page refreshes)
  const [pendingUserId, setPendingUserId] = useState<string>(() => {
    return (
      (typeof window !== "undefined" &&
        StorageClass.getValue<string>(STORAGE_KEYS.USERID, { isJSON: false })) ||
      ""
    );
  });

  const [pendingEmail, setPendingEmail] = useState<string>(() => {
    return (
      (typeof window !== "undefined" &&
        StorageClass.getValue<string>(STORAGE_KEYS.USER_EMAIL, { isJSON: false })) ||
      ""
    );
  });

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

  // Navigate to step while keeping other query parameters intact
  const setExperienceStep = useCallback(
    (nextStep: ExperienceStep | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (nextStep) {
        params.set("experience", nextStep);
      } else {
        params.delete("experience");
      }
      const qs = params.toString();
      const targetUrl = qs ? `${pathname}?${qs}` : pathname;
      router.push(targetUrl, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const closeModal = useCallback(() => {
    setExperienceStep(null);
  }, [setExperienceStep]);

  // Check if a user has completed the referral form
  const hasCompletedReferral = useCallback((userObj?: typeof currentUser): boolean => {
    if (!userObj?._id) return false;
    // Check backend source first
    if (userObj.referralSource && userObj.referralSource.trim().length > 0) {
      return true;
    }
    // Fallback to per-user client persistence to guard against strict schema drops
    if (typeof window !== "undefined") {
      const localFlag = localStorage.getItem(`${REFERRAL_STORAGE_PREFIX}${userObj._id}`);
      if (localFlag === "true") {
        return true;
      }
    }
    return false;
  }, []);

  // Entry point handler for any Experience button click
  const handleExperienceClick = useCallback(() => {
    const token =
      typeof window !== "undefined"
        ? StorageClass.getValue<string>(STORAGE_KEYS.TOKEN, { isJSON: false })
        : null;

    const isAuthenticated = Boolean(currentUserId || token);

    if (isAuthenticated) {
      if (hasCompletedReferral(currentUser ?? undefined)) {
        // Form completed, proceed directly to Experience workspace
        router.push("/dashboard/workexperience");
      } else {
        // Needs to fill referral form
        setExperienceStep("referral");
      }
    } else {
      // Unauthenticated -> Show Welcome to Experience access modal
      setExperienceStep("access");
    }
  }, [currentUserId, currentUser, hasCompletedReferral, router, setExperienceStep]);

  // Login mutation (in-modal)
  const loginMutation = useMutation({
    mutationFn: (data: { email: string }) =>
      unsecureHttpService.post("/user-auth/login", data),
    onError: (error: AxiosError) => {
      handleError(error);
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

      // Transition to OTP step without redirecting away from host page
      setExperienceStep("otp");
    },
  });

  // Signup mutation (in-modal)
  const signupMutation = useMutation({
    mutationFn: (data: { email: string }) =>
      unsecureHttpService.post("/user-auth/create-account", data),
    onError: (error: AxiosError) => {
      handleError(error);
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
        title: "Account initiated",
        description: res?.data?.message || "Verification code sent to your email",
        color: "success",
      });

      // Transition to OTP step without redirecting away from host page
      setExperienceStep("otp");
    },
  });

  // OTP resend mutation
  const resendOtpMutation = useMutation({
    mutationFn: (email: string) =>
      unsecureHttpService.post("/user-auth/resend-otp", { email }),
    onError: (error: AxiosError) => {
      handleError(error);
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

  // OTP verify mutation (in-modal)
  const verifyOtpMutation = useMutation({
    mutationFn: (data: { userId: string; token: string }) =>
      unsecureHttpService.post(
        `/user-auth/verify-token/${data.userId}/${data.token}`,
        data
      ),
    onError: (error: AxiosError) => {
      handleError(error);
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

      // Update global Jotai user atom
      dispatch({ type: "fetch" });

      // Check referral source completion from fetched details
      let completed = false;
      try {
        const userRes = await httpService.get<{ data: typeof currentUser }>("/user", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        const freshUser = userRes?.data?.data;
        if (freshUser) {
          completed = hasCompletedReferral(freshUser);
        }
      } catch (err) {
        console.error("Error refreshing user after verification:", err);
      }

      if (completed) {
        closeModal();
        router.push("/dashboard/workexperience");
      } else {
        // Show referral source modal
        setExperienceStep("referral");
      }
    },
  });

  // Referral source submit mutation
  const submitReferralMutation = useMutation({
    mutationFn: (source: string) => {
      const targetUserId =
        currentUserId ||
        pendingUserId ||
        StorageClass.getValue<string>(STORAGE_KEYS.USERID, { isJSON: false });

      if (!targetUserId) {
        throw new Error("User identifier missing");
      }

      return httpService.put(`/user/${targetUserId}`, {
        referralSource: source,
      });
    },
    onError: (error: AxiosError) => {
      handleError(error);
    },
    onSuccess: () => {
      const targetUserId =
        currentUserId ||
        pendingUserId ||
        StorageClass.getValue<string>(STORAGE_KEYS.USERID, { isJSON: false });

      if (targetUserId && typeof window !== "undefined") {
        localStorage.setItem(
          `${REFERRAL_STORAGE_PREFIX}${targetUserId}`,
          "true"
        );
      }

      // Update global user state
      dispatch({ type: "fetch" });

      addToast({
        title: "Thank you!",
        description: "Welcome to Experience.",
        color: "success",
      });

      // Close modal and proceed to Experience
      closeModal();
      router.push("/dashboard/workexperience");
    },
  });

  return {
    step,
    isOpen,
    currentUser,
    pendingUserId,
    pendingEmail,
    initialTime,
    startTimer,
    setExperienceStep,
    closeModal,
    handleExperienceClick,
    loginMutation,
    signupMutation,
    resendOtpMutation,
    verifyOtpMutation,
    submitReferralMutation,
  };
}

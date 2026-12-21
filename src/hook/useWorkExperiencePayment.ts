"use client";

import { useCallback, useState } from "react";
import { useAtomValue } from "jotai";
import { useQueryClient } from "@tanstack/react-query";
import { addToast } from "@heroui/toast";
import { userAtom } from "@/helper/atom/user";
import StorageClass from "@/dal/storage/StorageClass";
import { STORAGE_KEYS } from "@/dal/storage/StorageKeys";
import usePaymentWalletHook from "@/modules/payment_wallet_module/hooks/usePaymentWalletHook";
import {
  ICreateOrderDto,
  PAYMENT_FLOW,
  PAYMENT_SOURCE,
  PAYMENT_TYPE,
  WALLET_TYPE,
} from "@/modules/payment_wallet_module/dto/create-payment-dto";

export interface PaystackCheckoutRequest {
  reference: string;
  email: string;
  amountInKobo: number;
  currency: WALLET_TYPE;
}

export interface InitiateWorkExperiencePaymentParams {
  amount: number;
  currency?: string;
  couponId?: string;
}

interface UseWorkExperiencePaymentOptions {
  workExperienceId?: string;
  onPaymentSuccess?: (reference: string) => void;
}

interface OrderResponseData {
  reference?: string;
  amount?: number;
  currencyType?: string;
  user?: { email?: string };
}

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object") {
    const err = error as {
      message?: string;
      response?: { data?: { message?: string | string[]; error?: string } };
    };
    const respMsg = err.response?.data?.message;
    if (Array.isArray(respMsg) && respMsg.length > 0) return String(respMsg[0]);
    if (typeof respMsg === "string" && respMsg.trim()) return respMsg;
    if (
      typeof err.response?.data?.error === "string" &&
      err.response.data.error.trim()
    ) {
      return err.response.data.error;
    }
    if (typeof err.message === "string" && err.message.trim()) {
      return err.message;
    }
  }
  return fallback;
};

/**
 * Converts a base currency amount into its smallest unit (kobo for NGN, cents for USD)
 * as required by Paystack.
 */
export const convertAmountToSubunits = (
  amount: number,
  currency: WALLET_TYPE = WALLET_TYPE.NGN
): number => {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (currency === WALLET_TYPE.NGN || currency === WALLET_TYPE.USD) {
    return Math.round(amount * 100);
  }
  return Math.round(amount * 100);
};

export function useWorkExperiencePayment({
  workExperienceId,
  onPaymentSuccess,
}: UseWorkExperiencePaymentOptions) {
  const userState = useAtomValue(userAtom);
  const queryClient = useQueryClient();
  const { createPayment, verifyPayment } = usePaymentWalletHook();

  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [checkoutRequest, setCheckoutRequest] =
    useState<PaystackCheckoutRequest | null>(null);

  const resolveUserId = useCallback((): string => {
    if (userState?.data?._id) return userState.data._id;
    const storedId = StorageClass.getValue(STORAGE_KEYS.USERID, {
      isJSON: false,
    });
    return typeof storedId === "string" ? storedId : "";
  }, [userState?.data?._id]);

  const resolveUserEmail = useCallback(
    (orderEmail?: string): string => {
      if (orderEmail) return orderEmail;
      if (userState?.data?.email) return userState.data.email;
      const storedEmail = StorageClass.getValue(STORAGE_KEYS.USER_EMAIL, {
        isJSON: false,
      });
      return typeof storedEmail === "string" ? storedEmail : "";
    },
    [userState?.data?.email]
  );

  const initiatePayment = useCallback(
    async ({
      amount,
      couponId,
    }: InitiateWorkExperiencePaymentParams) => {
      if (!workExperienceId) {
        addToast({
          title: "Missing Work Experience",
          description: "Unable to identify this work experience for payment.",
          color: "danger",
        });
        return;
      }

      if (!Number.isFinite(amount) || amount <= 0) {
        addToast({
          title: "Invalid Amount",
          description: "A valid payment amount is required to continue.",
          color: "danger",
        });
        return;
      }

      const userId = resolveUserId();
      if (!userId) {
        addToast({
          title: "Authentication Required",
          description: "Please sign in to complete your payment.",
          color: "danger",
        });
        return;
      }

      if (!process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY) {
        addToast({
          title: "Payment Unavailable",
          description: "Paystack public key is not configured.",
          color: "danger",
        });
        return;
      }

      const trimmedCoupon = couponId?.trim();
      const currencyType = WALLET_TYPE.NGN;

      const dto: ICreateOrderDto = {
        type: PAYMENT_TYPE.WORK_EXPERIENCE,
        typeId: workExperienceId,
        userId,
        organizationId: "",
        creatorType: "USER",
        amount,
        currencyType,
        source: PAYMENT_SOURCE.PAYSTACK,
        flow: PAYMENT_FLOW.INBOUND,
        ...(trimmedCoupon ? { couponId: trimmedCoupon } : {}),
      };

      try {
        setIsCreatingOrder(true);
        const response = await createPayment(dto);
        const order = (response?.data || response) as OrderResponseData;
        const reference = order?.reference;

        if (!reference) {
          throw new Error("Payment order did not return a transaction reference.");
        }

        const email = resolveUserEmail(order?.user?.email);
        if (!email) {
          throw new Error("Could not determine your email address for Paystack.");
        }

        const payableAmount =
          typeof order?.amount === "number" && order.amount > 0
            ? order.amount
            : amount;

        setCheckoutRequest({
          reference,
          email,
          amountInKobo: convertAmountToSubunits(payableAmount, currencyType),
          currency: currencyType,
        });
      } catch (error) {
        addToast({
          title: "Payment Error",
          description: extractErrorMessage(
            error,
            "An error occurred while creating your payment order."
          ),
          color: "danger",
        });
      } finally {
        setIsCreatingOrder(false);
      }
    },
    [workExperienceId, resolveUserId, resolveUserEmail, createPayment]
  );

  const handlePaystackSuccess = useCallback(
    async (paystackResponse?: { reference?: string } | string) => {
      const verifiedReference =
        typeof paystackResponse === "string"
          ? paystackResponse
          : paystackResponse?.reference || checkoutRequest?.reference || "";

      setCheckoutRequest(null);

      if (!verifiedReference) {
        addToast({
          title: "Verification Error",
          description: "Missing payment reference from Paystack.",
          color: "danger",
        });
        return;
      }

      try {
        setIsVerifying(true);
        await verifyPayment(verifiedReference);

        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: ["work-experience-progress"],
          }),
          queryClient.invalidateQueries({
            queryKey: ["single-work-experience"],
          }),
          queryClient.invalidateQueries({
            queryKey: ["work-experience-stages"],
          }),
        ]);

        addToast({
          title: "Payment Successful",
          description:
            "Your full Work Experience access has been unlocked!",
          color: "success",
        });

        onPaymentSuccess?.(verifiedReference);
      } catch (error) {
        addToast({
          title: "Verification Failed",
          description: extractErrorMessage(
            error,
            "Payment succeeded but verification failed. Please refresh or contact support."
          ),
          color: "danger",
        });
      } finally {
        setIsVerifying(false);
      }
    },
    [checkoutRequest?.reference, verifyPayment, queryClient, onPaymentSuccess]
  );

  const handlePaystackClose = useCallback(() => {
    setCheckoutRequest(null);
    addToast({
      title: "Payment Cancelled",
      description: "Your payment was not completed. You can try again anytime.",
      color: "warning",
    });
  }, []);

  return {
    initiatePayment,
    checkoutRequest,
    handlePaystackSuccess,
    handlePaystackClose,
    isProcessing: isCreatingOrder || isVerifying,
    isCreatingOrder,
    isVerifying,
  };
}

export default useWorkExperiencePayment;

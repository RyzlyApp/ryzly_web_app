"use client";

import { useEffect, useRef } from "react";
import { usePaystackPayment } from "react-paystack";
import type { PaystackCheckoutRequest } from "@/hook/useWorkExperiencePayment";

interface WorkExperiencePaystackLauncherProps {
  checkoutRequest: PaystackCheckoutRequest | null;
  onSuccess: (response?: { reference?: string } | string) => void;
  onClose: () => void;
}

export default function WorkExperiencePaystackLauncher({
  checkoutRequest,
  onSuccess,
  onClose,
}: WorkExperiencePaystackLauncherProps) {
  const launchedReferenceRef = useRef<string | null>(null);

  const initializePayment = usePaystackPayment({
    publicKey: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || "",
  });

  useEffect(() => {
    if (!checkoutRequest) {
      launchedReferenceRef.current = null;
      return;
    }

    if (launchedReferenceRef.current === checkoutRequest.reference) {
      return;
    }

    launchedReferenceRef.current = checkoutRequest.reference;

    initializePayment({
      config: {
        reference: checkoutRequest.reference,
        email: checkoutRequest.email,
        amount: checkoutRequest.amountInKobo,
        currency: checkoutRequest.currency,
      },
      onSuccess,
      onClose,
    });
  }, [checkoutRequest, initializePayment, onSuccess, onClose]);

  return null;
}

"use client";

import React, { useState } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { Modal, ModalContent, ModalBody, Button, Input } from "@heroui/react";
import {
  RiFlashlightFill,
  RiGroupFill,
  RiBarChartFill,
  RiAwardLine,
} from "react-icons/ri";
import type { IWorkExperiencePricing } from "@/helper/model/workExperience";
import { formatExperiencePrice } from "@/hook/useWorkExperience";
import { useWorkExperiencePayment } from "@/hook/useWorkExperiencePayment";

const WorkExperiencePaystackLauncher = dynamic(
  () => import("./WorkExperiencePaystackLauncher"),
  { ssr: false }
);

export interface UnlockExperienceModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  workExperienceId?: string;
  pricing?: IWorkExperiencePricing;
  lockedStageTitle?: string;
  isProcessing?: boolean;
  onPaymentSuccess?: (reference: string) => void;
  onContinueToPayment?: (payload: {
    price?: number;
    currency: string;
    couponCode: string;
  }) => void;
}

const UNLOCK_BENEFITS = [
  {
    icon: RiFlashlightFill,
    title: "Take on real-world challenges",
    description: "that help you put your skills into practice.",
  },
  {
    icon: RiGroupFill,
    title: "Get guidance from your programme manager",
    description: "as you work through each stage.",
  },
  {
    icon: RiBarChartFill,
    title: "Build your confidence",
    description: "by tackling increasingly meaningful tasks.",
  },
  {
    icon: RiAwardLine,
    title: "Work towards your certificate",
    description: "and demonstrate the competencies you've developed.",
  },
];

export default function UnlockExperienceModal({
  isOpen,
  onOpenChange,
  workExperienceId,
  pricing,
  isProcessing = false,
  onPaymentSuccess,
  onContinueToPayment,
}: UnlockExperienceModalProps) {
  const [couponCode, setCouponCode] = useState("");

  const fullPriceText = formatExperiencePrice(pricing) || "₦25,000";
  const fullAmount =
    pricing && typeof pricing.price === "number" ? pricing.price : 0;

  const {
    initiatePayment,
    checkoutRequest,
    handlePaystackSuccess,
    handlePaystackClose,
    isProcessing: isPaymentBusy,
  } = useWorkExperiencePayment({
    workExperienceId,
    onPaymentSuccess: (reference) => {
      setCouponCode("");
      onOpenChange(false);
      onPaymentSuccess?.(reference);
    },
  });

  const isBusy = isProcessing || isPaymentBusy;

  const handleClose = (open: boolean) => {
    if (!open) {
      setCouponCode("");
    }
    onOpenChange(open);
  };

  const handleContinue = () => {
    const trimmedCoupon = couponCode.trim();
    if (onContinueToPayment) {
      onContinueToPayment({
        price: pricing?.price,
        currency: (pricing?.currency || "NGN").toUpperCase(),
        couponCode: trimmedCoupon,
      });
      return;
    }

    void initiatePayment({
      amount: fullAmount,
      currency: pricing?.currency || "NGN",
      couponId: trimmedCoupon || undefined,
    });
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onOpenChange={handleClose}
        placement="center"
        backdrop="blur"
        size="3xl"
        scrollBehavior="inside"
        classNames={{
          base: "bg-white rounded-3xl p-0 border border-gray-100 shadow-2xl max-w-[760px] overflow-hidden font-inter",
          closeButton:
            "top-5 right-5 text-[#64748B] hover:text-[#1D1348] hover:bg-gray-100 rounded-full p-1.5 cursor-pointer z-20",
        }}
      >
        <ModalContent>
          {() => (
            <ModalBody className="p-0 gap-0">
              {/* Upper 2-Column Content */}
              <div className="px-6 sm:px-9 pt-8 sm:pt-10 pb-7 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-start">
                {/* Left 3D Illustration */}
                <div className="md:col-span-5 flex items-center justify-center md:pt-4">
                  <Image
                    src="/images/workexperience.png"
                    alt="Unlock full work experience illustration"
                    width={240}
                    height={200}
                    className="w-44 sm:w-52 md:w-56 h-auto object-contain select-none"
                    priority
                  />
                </div>

                {/* Right Copy, Benefits & Coupon Input */}
                <div className="md:col-span-7 flex flex-col">
                  <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#1D1348] tracking-tight leading-[1.15] pr-6">
                    Unlock Your Full
                    <br />
                    Work Experience
                  </h2>

                  <p className="text-xs sm:text-sm font-bold text-[#101828] mt-3 leading-snug">
                    You&apos;ve got a feel for the work. Now, let&apos;s go
                    further!
                  </p>

                  <p className="text-xs sm:text-sm text-[#475467] leading-relaxed mt-1">
                    You&apos;ve completed the first stage and taken your first
                    steps into your new role. There&apos;s so much more ahead!
                  </p>

                  {/* Benefits List */}
                  <div className="flex flex-col gap-3.5 mt-5">
                    {UNLOCK_BENEFITS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div key={item.title} className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#F2F4FF] text-[#5160E7] flex items-center justify-center shrink-0 mt-0.5">
                            <Icon size={17} />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs sm:text-sm font-bold text-[#101828] leading-snug">
                              {item.title}
                            </span>
                            <span className="text-xs text-[#475467] leading-relaxed">
                              {item.description}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Coupon Code Input */}
                  <div className="mt-5 flex flex-col gap-1.5">
                    <label
                      htmlFor="unlock-experience-coupon"
                      className="text-xs sm:text-sm font-semibold text-[#1D1348]"
                    >
                      Enter Coupon Code
                    </label>
                    <Input
                      id="unlock-experience-coupon"
                      aria-label="Enter Coupon Code"
                      value={couponCode}
                      onValueChange={setCouponCode}
                      placeholder="1234A56"
                      variant="bordered"
                      radius="lg"
                      isDisabled={isBusy}
                      classNames={{
                        inputWrapper:
                          "bg-white border border-[#ECEBF0] hover:border-[#5160E7]/60 focus-within:!border-[#5160E7] shadow-none min-h-[44px] px-3.5",
                        input:
                          "text-sm text-[#101828] placeholder:text-[#64748B]",
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Bottom Footer Bar */}
              <div className="border-t border-gray-100 px-6 sm:px-9 py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white">
                {/* Pricing Summary */}
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-medium text-[#3A3A3C]">
                    Unlock the full experience for
                  </span>
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-xl sm:text-2xl font-extrabold text-[#1D1348] tracking-tight leading-none">
                      {fullPriceText}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      (one-time payment)
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="bordered"
                    isDisabled={isBusy}
                    onPress={() => handleClose(false)}
                    className="bg-white border border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors h-auto min-h-[42px]"
                  >
                    Maybe Later
                  </Button>
                  <Button
                    type="button"
                    isLoading={isBusy}
                    isDisabled={isBusy}
                    onPress={handleContinue}
                    className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors h-auto min-h-[42px]"
                  >
                    Continue to Payment
                  </Button>
                </div>
              </div>
            </ModalBody>
          )}
        </ModalContent>
      </Modal>

      {checkoutRequest && (
        <WorkExperiencePaystackLauncher
          checkoutRequest={checkoutRequest}
          onSuccess={handlePaystackSuccess}
          onClose={handlePaystackClose}
        />
      )}
    </>
  );
}

"use client";

import React from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { Modal, ModalContent, ModalBody, Button } from "@heroui/react";
import {
  RiFlashlightFill,
  RiAwardLine,
  RiBarChartFill,
  RiInformationFill,
} from "react-icons/ri";
import type { IWorkExperiencePricing } from "@/helper/model/workExperience";
import {
  formatExperiencePrice,
  formatDiscountedExperiencePrice,
} from "@/hook/useWorkExperience";
import { useWorkExperiencePayment } from "@/hook/useWorkExperiencePayment";

const WorkExperiencePaystackLauncher = dynamic(
  () => import("./WorkExperiencePaystackLauncher"),
  { ssr: false }
);

export interface EarlyPaymentDiscountModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  workExperienceId?: string;
  pricing?: IWorkExperiencePricing;
  discountPercent?: number;
  isProcessing?: boolean;
  onTryFirstStageFree?: () => void;
  onPaymentSuccess?: (reference: string) => void;
  onPayEarly?: (payload: {
    originalPrice?: number;
    discountedPrice?: number;
    currency: string;
    discountPercent: number;
  }) => void;
}

const EARLY_BENEFITS = [
  {
    icon: RiFlashlightFill,
    title: "Get full access from day one",
    description: "No limits. Complete all tasks and milestones.",
  },
  {
    icon: RiAwardLine,
    title: "Earn your certificate",
    description: "Showcase the skills you've built.",
  },
  {
    icon: RiBarChartFill,
    title: "Build real experience",
    description: "Work on practical, real-world tasks for your portfolio.",
  },
];

export default function EarlyPaymentDiscountModal({
  isOpen,
  onOpenChange,
  workExperienceId,
  pricing,
  discountPercent = 10,
  isProcessing = false,
  onTryFirstStageFree,
  onPaymentSuccess,
  onPayEarly,
}: EarlyPaymentDiscountModalProps) {
  const originalPriceText = formatExperiencePrice(pricing) || "₦25,000";
  const discountedPriceText =
    formatDiscountedExperiencePrice(pricing, discountPercent) || "₦22,500";
  const discountedAmount =
    pricing && typeof pricing.price === "number"
      ? Math.max(0, Math.round(pricing.price * (1 - discountPercent / 100)))
      : 0;

  const {
    initiatePayment,
    checkoutRequest,
    handlePaystackSuccess,
    handlePaystackClose,
    isProcessing: isPaymentBusy,
  } = useWorkExperiencePayment({
    workExperienceId,
    onPaymentSuccess: (reference) => {
      onOpenChange(false);
      onPaymentSuccess?.(reference);
    },
  });

  const isBusy = isProcessing || isPaymentBusy;

  const handleTryFree = () => {
    onOpenChange(false);
    if (onTryFirstStageFree) {
      onTryFirstStageFree();
    }
  };

  const handlePayNow = () => {
    if (onPayEarly) {
      onPayEarly({
        originalPrice: pricing?.price,
        discountedPrice: discountedAmount,
        currency: (pricing?.currency || "NGN").toUpperCase(),
        discountPercent,
      });
      return;
    }

    void initiatePayment({
      amount: discountedAmount,
      currency: pricing?.currency || "NGN",
    });
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        isDismissable={false}
        isKeyboardDismissDisabled={true}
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
                <div className="md:col-span-5 flex items-center justify-center md:pt-2">
                  <Image
                    src="/images/workexperience.png"
                    alt="Work Experience full access illustration"
                    width={240}
                    height={200}
                    className="w-44 sm:w-52 md:w-56 h-auto object-contain select-none"
                    priority
                  />
                </div>

                {/* Right Copy & Benefits */}
                <div className="md:col-span-7 flex flex-col">
                  <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#1D1348] tracking-tight leading-[1.18] pr-6">
                    Start Strong and Save {discountPercent}%
                  </h2>

                  <p className="text-xs sm:text-sm text-[#475467] leading-relaxed mt-2">
                    Ready to begin your Work Experience? Pay now and get{" "}
                    {discountPercent}% off the program fee.
                  </p>

                  {/* Benefits List */}
                  <div className="flex flex-col gap-3.5 mt-5">
                    {EARLY_BENEFITS.map((item) => {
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

                  {/* Prefer to try it first callout */}
                  <div className="mt-6 rounded-2xl bg-[#F2F4FF] border border-[#EEF0FF] p-4 flex items-start gap-2.5">
                    <RiInformationFill
                      size={18}
                      className="text-[#5160E7] shrink-0 mt-0.5"
                    />
                    <p className="text-xs sm:text-[13px] text-[#3A3A3C] leading-relaxed">
                      <strong className="font-bold text-[#1D1348]">
                        Prefer to try it first?
                      </strong>{" "}
                      You can complete the first stage for free. Just a heads up,
                      the {discountPercent}% discount won&apos;t be available
                      after that.
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Footer Bar */}
              <div className="border-t border-gray-100 px-6 sm:px-9 py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white">
                {/* Pricing Summary */}
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs sm:text-sm font-medium text-[#64748B] line-through leading-tight">
                    {originalPriceText}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xl sm:text-2xl font-extrabold text-[#1D1348] tracking-tight leading-none">
                      {discountedPriceText}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F2F4FF] text-[#5160E7] text-xs font-semibold">
                      {discountPercent}% off
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="bordered"
                    isDisabled={isBusy}
                    onPress={handleTryFree}
                    className="bg-white border border-[#ECEBF0] text-[#1D1348] hover:bg-gray-50 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors h-auto min-h-[42px]"
                  >
                    Try first stage free
                  </Button>
                  <Button
                    type="button"
                    isLoading={isBusy}
                    isDisabled={isBusy}
                    onPress={handlePayNow}
                    className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-6 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors h-auto min-h-[42px]"
                  >
                    Pay now &amp; save {discountPercent}%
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

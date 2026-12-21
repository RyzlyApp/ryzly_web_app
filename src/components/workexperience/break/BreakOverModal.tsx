"use client";

import React from "react";
import { Modal, ModalContent, ModalBody, Button } from "@heroui/react";

interface BreakOverModalProps {
  isOpen: boolean;
  onBackToWork: () => void;
}

export default function BreakOverModal({
  isOpen,
  onBackToWork,
}: BreakOverModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      isDismissable={false}
      isKeyboardDismissDisabled
      hideCloseButton
      placement="center"
      backdrop="blur"
      classNames={{
        backdrop: "bg-[#1D1348]/60",
        base: "max-w-[380px] rounded-[22px] bg-white border border-[#ECEBF0] shadow-xl",
      }}
    >
      <ModalContent role="alertdialog" aria-labelledby="bo-title">
        <ModalBody className="px-6 py-7 text-center flex flex-col items-center gap-2.5 font-inter">
          <div
            className="w-14 h-14 rounded-2xl bg-[#F2F4FF] text-[#5160E7] grid place-items-center"
            aria-hidden="true"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </div>

          <h2
            id="bo-title"
            className="mt-1.5 text-[22px] font-bold text-[#1D1348] tracking-tight"
          >
            Break&apos;s over
          </h2>

          <p className="text-sm text-[#475467] leading-relaxed mb-2">
            Your 30 minutes are up. Your game stops here. Time to get back to
            work.
          </p>

          <Button
            type="button"
            autoFocus
            onPress={onBackToWork}
            className="bg-[#5160E7] hover:bg-[#5160E7]/90 text-white rounded-full px-6 h-10 text-sm font-semibold shadow-xs"
          >
            Back to work
          </Button>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}

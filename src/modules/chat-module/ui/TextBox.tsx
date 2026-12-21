"use client";

import { Button, Spinner, Textarea } from "@heroui/react";
import React, { useRef } from "react";
import { Send } from "lucide-react";
import {
  RiAttachmentLine,
  RiCloseCircleFill,
  RiSendPlaneFill,
} from "react-icons/ri";
import useChatHook from "../hooks/useChatHook";
import Image from "next/image";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import httpService from "@/helper/services/httpService";
import { URLS } from "@/helper/services/urls";

const AnnoucementTextBox = ({ challengeId }: { challengeId: string }) => {
  const [message, setMessage] = React.useState("");
  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation({
    mutationFn: () =>
      httpService.post(URLS.ANNOUNCEMENT, {
        content: message,
        challengeId,
        title: "dummy text this is not been used",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`${challengeId}-Announcements`],
      });
      setMessage("");
    },
  });

  const handleSendMessage = () => {
    if (message.trim().length < 1) return;
    if (!challengeId) {
      alert("Challenge ID is missing");
      return;
    }
    mutate();
  };

  return (
    <div className="w-full flex items-center h-auto flex-col min-h-[50px] max-h-[500px]">
      <Textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        minRows={1}
        maxRows={3}
        className="w-full rounded-full bg-white "
        radius="full"
        variant="flat"
        endContent={
          <Button
            color="primary"
            isIconOnly
            radius="full"
            size="sm"
            disabled={message.length < 1 || isPending}
            onClick={handleSendMessage}
          >
            {isPending ? (
              <Spinner size="sm" color="white" />
            ) : (
              <Send className="w-5 h-5" size={"30px"} />
            )}
          </Button>
        }
      />
    </div>
  );
};

function TextBox({
  type = "CHAT",
  challengeId = undefined,
}: {
  type?: "CHAT" | "ANNOUNCEMENT";
  challengeId?: string | undefined;
}) {
  const {
    selectedFile,
    setSelectedFile,
    message,
    setMessage,
    sendMessage,
    reply,
    setReply,
  } = useChatHook();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClick = () => {
    inputRef.current?.click();
  };

  const handleOnSelected = (files: FileList | []) => {
    setSelectedFile(Array.from(files));
  };

  const canSend = message.trim().length > 0 || selectedFile.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    sendMessage();
  };

  if (type === "ANNOUNCEMENT") {
    return <AnnoucementTextBox challengeId={challengeId as string} />;
  }

  return (
    <div className="flex flex-col gap-2 w-full">
      <input
        ref={inputRef}
        hidden
        type="file"
        accept="image/*"
        onChange={(e) => handleOnSelected(e.target.files || [])}
      />

      {/* Reply Preview */}
      {reply !== null && (
        <div className="flex items-center justify-between gap-2 bg-[#F2F4FF] border border-[#EEF0FF] rounded-xl px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            {reply.files?.length > 0 && (
              <Image
                src={reply.files[0]}
                alt={reply.message || "Reply attachment"}
                width={28}
                height={28}
                className="w-7 h-7 rounded-md object-cover shrink-0"
              />
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-semibold text-[#5160E7]">
                Replying to {reply.sender?.firstName || "message"}
              </span>
              <span className="text-xs text-[#475467] truncate">
                {reply.message?.length > 60
                  ? reply.message.substring(0, 60) + "..."
                  : reply.message || "Attachment"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReply(null)}
            className="text-[#64748B] hover:text-[#1D1348] transition-colors cursor-pointer shrink-0"
            aria-label="Cancel reply"
          >
            <RiCloseCircleFill size={18} />
          </button>
        </div>
      )}

      {/* Selected Image Preview */}
      {selectedFile.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {selectedFile.map((item, index) => (
            <div key={index} className="relative shrink-0">
              <img
                src={URL.createObjectURL(item)}
                className="w-16 h-16 rounded-xl object-cover border border-[#ECEBF0]"
                alt="selected image"
              />
              <button
                type="button"
                onClick={() => setSelectedFile([])}
                className="absolute -top-1.5 -right-1.5 bg-white rounded-full text-[#F04438] shadow-xs cursor-pointer"
                aria-label="Remove attachment"
              >
                <RiCloseCircleFill size={18} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Input Row */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center w-full gap-2.5 sm:gap-3"
      >
        <div className="flex-1 border border-[#ECEBF0] rounded-2xl px-3.5 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between bg-[#F9FAFB] focus-within:bg-white focus-within:border-[#5160E7] focus-within:ring-2 focus-within:ring-[#5160E7]/15 transition-all">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type a message..."
            className="text-xs sm:text-sm text-[#101828] placeholder-[#64748B] flex-1 outline-none bg-transparent mr-2"
          />
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleClick}
              className="p-1.5 text-[#5160E7] hover:bg-[#F2F4FF] rounded-xl transition-colors cursor-pointer"
              title="Attach image"
              aria-label="Attach image"
            >
              <RiAttachmentLine size={20} />
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={!canSend}
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all ${
            canSend
              ? "bg-[#5160E7] text-white hover:bg-[#5160E7]/90 active:scale-95 shadow-xs cursor-pointer"
              : "bg-[#5160E7]/40 text-white/90 cursor-not-allowed"
          }`}
          title="Send message"
          aria-label="Send message"
        >
          <RiSendPlaneFill size={20} />
        </button>
      </form>
    </div>
  );
}

export default TextBox;

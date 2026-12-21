"use client";

import React, { useRef } from "react";
import Image from "next/image";
import {
  RiAttachmentLine,
  RiCloseCircleFill,
  RiSendPlaneFill,
} from "react-icons/ri";
import useChatHook from "@/modules/chat-module/hooks/useChatHook";

interface ChatInputBarProps {
  onSendMessage?: (content: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export default function ChatInputBar({
  onSendMessage,
  placeholder = "Type a message...",
  className = "",
  disabled = false,
}: ChatInputBarProps) {
  const {
    message,
    setMessage,
    selectedFile,
    setSelectedFile,
    reply,
    setReply,
    sendMessage,
  } = useChatHook();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const canSend =
    !disabled && (message.trim().length > 0 || selectedFile.length > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;

    if (onSendMessage) {
      const content = message.trim();
      setMessage("");
      onSendMessage(content);
      return;
    }

    await sendMessage();
  };

  const handleFileChange = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setSelectedFile(Array.from(files));
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      <input
        ref={fileInputRef}
        hidden
        type="file"
        accept="image/*"
        onChange={(e) => handleFileChange(e.target.files)}
      />

      {/* Reply Preview */}
      {reply && (
        <div className="flex items-center justify-between gap-2 bg-[#F2F4FF] border border-[#EEF0FF] rounded-xl px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            {reply.files?.length > 0 && (
              <Image
                src={reply.files[0]}
                alt="Reply attachment"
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
                {reply.message || "Attachment"}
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
          {selectedFile.map((file, idx) => (
            <div key={idx} className="relative shrink-0">
              <img
                src={URL.createObjectURL(file)}
                alt="Selected attachment"
                className="w-16 h-16 rounded-xl object-cover border border-[#ECEBF0]"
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
        <div
          className={`flex-1 border border-[#ECEBF0] rounded-2xl px-3.5 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between bg-[#F9FAFB] focus-within:bg-white focus-within:border-[#5160E7] focus-within:ring-2 focus-within:ring-[#5160E7]/15 transition-all ${className}`}
        >
          <input
            type="text"
            value={message}
            disabled={disabled}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={placeholder}
            className="text-xs sm:text-sm text-[#101828] placeholder-[#64748B] flex-1 outline-none bg-transparent mr-2 disabled:opacity-60"
          />
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 text-[#5160E7] hover:bg-[#F2F4FF] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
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

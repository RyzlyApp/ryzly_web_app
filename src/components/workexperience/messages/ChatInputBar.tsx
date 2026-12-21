"use client";

import React, { useRef } from "react";
import Image from "next/image";
import { Spinner } from "@heroui/react";
import {
  RiAttachmentLine,
  RiCloseCircleFill,
  RiFileLine,
  RiImageAddLine,
  RiSendPlaneFill,
} from "react-icons/ri";
import useChatHook from "@/modules/chat-module/hooks/useChatHook";

interface ChatInputBarProps {
  onSendMessage?: (content: string) => void;
  selectedFiles?: File[];
  onFilesChange?: React.Dispatch<React.SetStateAction<File[]>>;
  isSending?: boolean;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export default function ChatInputBar({
  onSendMessage,
  selectedFiles,
  onFilesChange,
  isSending = false,
  placeholder = "Type a message...",
  className = "",
  disabled = false,
}: ChatInputBarProps) {
  const {
    message,
    setMessage,
    selectedFile: hookSelectedFile,
    setSelectedFile: hookSetSelectedFile,
    reply,
    setReply,
    sendMessage,
  } = useChatHook();

  const selectedFile = selectedFiles ?? hookSelectedFile;
  const setSelectedFile = onFilesChange ?? hookSetSelectedFile;

  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canSend =
    !disabled &&
    !isSending &&
    (message.trim().length > 0 || selectedFile.length > 0);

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (picked.length === 0) return;
    setSelectedFile([picked[0]]);
  };

  const removeFileAt = (index: number) => {
    setSelectedFile((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      <input
        ref={imageInputRef}
        hidden
        type="file"
        accept="image/*"
        onChange={handleFileChange}
      />
      <input
        ref={fileInputRef}
        hidden
        type="file"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar"
        onChange={handleFileChange}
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

      {/* Selected Image / File Preview */}
      {selectedFile.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 pt-2 pr-2 pb-1 max-h-36 overflow-y-auto">
          {selectedFile.map((file, idx) => {
            const isImage = file.type.startsWith("image/");
            return (
              <div key={`${file.name}-${idx}`} className="relative shrink-0">
                {isImage ? (
                  <img
                    src={URL.createObjectURL(file)}
                    alt={file.name || "Selected attachment"}
                    className="w-16 h-16 rounded-xl object-cover border border-[#ECEBF0]"
                  />
                ) : (
                  <div className="h-12 max-w-[210px] px-3 rounded-xl border border-[#ECEBF0] bg-[#F9FAFB] flex items-center gap-2">
                    <RiFileLine
                      size={18}
                      className="text-[#5160E7] shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs text-[#1C1C1E] font-medium truncate">
                        {file.name}
                      </span>
                      <span className="text-[10px] text-[#64748B]">
                        {(file.size / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeFileAt(idx)}
                  className="absolute -top-2 -right-2 bg-white rounded-full text-[#F04438] shadow-xs cursor-pointer z-10"
                  aria-label="Remove attachment"
                >
                  <RiCloseCircleFill size={18} />
                </button>
              </div>
            );
          })}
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
            disabled={disabled || isSending}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={isSending ? "Sending..." : placeholder}
            className="text-xs sm:text-sm text-[#101828] placeholder-[#64748B] flex-1 outline-none bg-transparent mr-2 disabled:opacity-60"
          />
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={disabled || isSending}
              onClick={() => imageInputRef.current?.click()}
              className="p-1.5 text-[#5160E7] hover:bg-[#F2F4FF] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              title="Attach image"
              aria-label="Attach image"
            >
              <RiImageAddLine size={20} />
            </button>
            <button
              type="button"
              disabled={disabled || isSending}
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 text-[#5160E7] hover:bg-[#F2F4FF] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              title="Attach file"
              aria-label="Attach file"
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
          title={isSending ? "Sending..." : "Send message"}
          aria-label={isSending ? "Sending message" : "Send message"}
        >
          {isSending ? (
            <Spinner size="sm" color="white" />
          ) : (
            <RiSendPlaneFill size={20} />
          )}
        </button>
      </form>
    </div>
  );
}

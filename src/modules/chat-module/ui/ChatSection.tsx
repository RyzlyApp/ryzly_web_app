"use client";

import React, { JSX, useEffect, useRef, useState } from "react";
import Cookies from "js-cookie";
import useChatHook from "../hooks/useChatHook";
import { uniqBy } from "lodash";
import { Spinner, Button } from "@heroui/react";
import { ArrowDown } from "lucide-react";
import TextBox from "./TextBox";
import { Socket } from "@/lib/socket-io";
import { MessageModel } from "../models/Message-model";
import { ChatCard } from "@/components/challenges";
import { isSameDate } from "@/helper/utils/issameDataTime";

function ChatSection({
  challengeId,
  reload,
}: {
  challengeId: string;
  reload?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const {
    getChatByChallangeId,
    setChat,
    chat,
    getChatMessages,
    messages,
    setMessages,
    user,
    page,
    setPage,
    total,
  } = useChatHook();

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fetchingRef = useRef(false);

  /** Format date label */
  const formatDateLabel = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();

    const startOfToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );
    const startOfItem = new Date(d.getFullYear(), d.getMonth(), d.getDate());

    const diffDays = Math.floor(
      (startOfToday.getTime() - startOfItem.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";

    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  /** Scroll handler */
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;

    const reachedTop = el.scrollTop <= 20;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;

    if (
      reachedTop &&
      !loadingMore &&
      !fetchingRef.current &&
      messages.length < total
    ) {
      fetchingRef.current = true;
      setLoadingMore(true);
      setPage((prev) => prev + 1);
    }

    setShowScrollButton(!atBottom);
  };

  /** SOCKET */
  useEffect(() => {
    if (!chat?._id) return;

    const latestToken = Cookies.get("accesstoken");
    if (latestToken) {
      Socket.auth = { token: `Bearer ${latestToken}` };
    }
    if (!Socket.connected) {
      Socket.connect();
    }

    const messageEvent = `chat:${chat._id}`;
    const deleteEvent = `delete-message:${chat._id}`;

    const handleNewMessage = (item: MessageModel) => {
      setMessages((prev) => {
        const merged = uniqBy([...prev, item], "_id");

        return merged.sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      });

      const el = scrollRef.current;
      if (!el) return;

      const isNearBottom =
        el.scrollHeight - el.scrollTop - el.clientHeight < 100;

      if (isNearBottom) {
        requestAnimationFrame(() => {
          el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
        });
      }
    };

    const handleDeleteMessage = (
      payload: string | { messageId?: string; _id?: string }
    ) => {
      const deletedId =
        typeof payload === "string"
          ? payload
          : payload?.messageId || payload?._id;
      if (!deletedId) return;

      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === deletedId ? { ...msg, isDeleted: true } : msg
        )
      );
    };

    Socket.on(messageEvent, handleNewMessage);
    Socket.on(deleteEvent, handleDeleteMessage);

    return () => {
      Socket.off(messageEvent, handleNewMessage);
      Socket.off(deleteEvent, handleDeleteMessage);
    };
  }, [chat?._id, setMessages]);

  /** INITIAL CHAT LOAD */
  useEffect(() => {
    if (!challengeId) return;

    let cancelled = false;
    setLoading(true);

    (async () => {
      try {
        const response = await getChatByChallangeId(challengeId);
        if (!cancelled && response?.data) {
          setChat(response.data);
        }
      } catch (err) {
        console.error("Failed to load challenge chat:", err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeId, reload]);

  /** RESET WHEN CHAT CHANGES */
  useEffect(() => {
    setMessages([]);
    setPage(1);
  }, [chat?._id, setMessages, setPage]);

  /** FETCH MESSAGES */
  useEffect(() => {
    if (!chat?._id) return;

    if (messages.length >= total && page > 1) {
      setLoadingMore(false);
      fetchingRef.current = false;
      return;
    }

    let cancelled = false;

    (async () => {
      const el = scrollRef.current;
      const prevHeight = el?.scrollHeight ?? 0;
      const prevScrollTop = el?.scrollTop ?? 0;

      try {
        const response = await getChatMessages(chat._id);
        const newData = Array.isArray(response?.data) ? response.data : [];

        if (!cancelled) {
          setMessages((prev) => {
            const map = new Map<string, MessageModel>();

            [...newData, ...prev].forEach((msg) => {
              const existing = map.get(msg._id);
              map.set(
                msg._id,
                existing?.isDeleted ? { ...msg, isDeleted: true } : msg
              );
            });

            return Array.from(map.values()).sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime()
            );
          });

          requestAnimationFrame(() => {
            if (!el) return;
            if (page === 1) {
              el.scrollTop = el.scrollHeight;
            } else {
              el.scrollTop = el.scrollHeight - prevHeight + prevScrollTop;
            }
          });
        }
      } catch (err) {
        console.error("Failed to fetch challenge messages:", err);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setLoadingMore(false);
          fetchingRef.current = false;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?._id, page]);

  /** Scroll to bottom */
  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  return (
    <div className="flex flex-1 h-full flex-col relative min-h-0">
      <div className="relative flex-1 min-h-0 flex flex-col">
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <Spinner size="md" color="primary" />
          </div>
        ) : (
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="flex-1 mb-2 flex flex-col overflow-y-auto px-2"
          >
            {loadingMore && messages.length < total && (
              <div className="w-full flex justify-center my-2">
                <Spinner size="sm" label="Loading older messages..." />
              </div>
            )}

            {messages.reduce((acc, item, idx) => {
              const prevMsg = idx === 0 ? null : messages[idx - 1];

              const showDate =
                !prevMsg ||
                !isSameDate(
                  new Date(prevMsg.createdAt),
                  new Date(item.createdAt)
                );

              if (showDate) {
                acc.push(
                  <div
                    key={`date-${item._id}-${idx}`}
                    className="w-full flex justify-center my-2"
                  >
                    <span className="px-3 py-1 text-xs bg-[#F2F4F7] rounded-full text-[#64748B] font-semibold">
                      {formatDateLabel(item.createdAt)}
                    </span>
                  </div>
                );
              }

              acc.push(
                <ChatCard
                  key={item._id}
                  item={item}
                  previousDate={item.createdAt}
                  self={
                    item.senderId === user?._id ||
                    item.sender?._id === user?._id
                  }
                />
              );

              return acc;
            }, [] as JSX.Element[])}
          </div>
        )}

        {showScrollButton && (
          <Button
            isIconOnly
            size="sm"
            radius="full"
            className="absolute bottom-4 right-4 bg-[#5160E7] text-white shadow-md z-10"
            onPress={scrollToBottom}
            aria-label="Scroll to bottom"
          >
            <ArrowDown className="w-4 h-4" />
          </Button>
        )}
      </div>

      <div className="shrink-0 w-full border-t border-gray-100 pt-2.5 bg-white">
        <TextBox />
      </div>
    </div>
  );
}

export default ChatSection;

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Cookies from "js-cookie";
import { Avatar, Spinner, Tabs, Tab, Button } from "@heroui/react";
import { RiSearchLine, RiArrowLeftSLine, RiTeamLine } from "react-icons/ri";
import { ArrowDown } from "lucide-react";
import { uniqBy } from "lodash";
import ChatInputBar from "./ChatInputBar";
import { ChatCard } from "@/components/challenges";
import useChatHook from "@/modules/chat-module/hooks/useChatHook";
import { CHAT_TYPE } from "@/modules/chat-module/dto/Create-chat-dto";
import { ChatModel } from "@/modules/chat-module/models/Chat-model";
import chatRepository from "@/modules/chat-module/Repository/chat-respository";
import { CreateChatMessageDto } from "@/modules/chat-module/dto/create-message-dto";
import { MessageModel } from "@/modules/chat-module/models/Message-model";
import { Socket } from "@/lib/socket-io";

export type MessageFilter = "all" | "direct" | "team";

interface ChatListItem extends ChatModel {
  name?: string;
  title?: string;
  participants?: Array<{
    _id?: string;
    firstName?: string;
    lastName?: string;
    profilePicture?: string;
  }>;
  lastMessage?: {
    message?: string;
    createdAt?: string;
    sender?: { firstName?: string };
  };
}

interface WorkExperienceMessagesProps {
  workexperienceId?: string;
  initialConversationId?: string;
}

export default function WorkExperienceMessages({
  workexperienceId,
}: WorkExperienceMessagesProps) {
  const [filter, setFilter] = useState<MessageFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileView, setMobileView] = useState<"list" | "chat">("chat");
  const [conversations, setConversations] = useState<ChatListItem[]>([]);
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sending, setSending] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const {
    chat,
    setChat,
    messages,
    setMessages,
    setMessage,
    selectedFile,
    setSelectedFile,
    reply,
    setReply,
    user,
    page,
    setPage,
    total,
    getChatMessages,
    resetChatState,
  } = useChatHook();

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fetchingRef = useRef(false);

  // Reset chat state on unmount
  useEffect(() => {
    return () => {
      resetChatState();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load all chats for this work experience via GET /chat/work-experience
  const loadWorkExperienceChats = useCallback(async () => {
    if (!workexperienceId) return;

    setLoadingChats(true);
    try {
      const res = await chatRepository.getWorkExperienceChats({
        body: null,
        params: {
          workExperienceId: workexperienceId,
          page: 1,
          limit: 50,
        },
      });

      const rawData = res?.data as unknown;
      let list: ChatListItem[] = Array.isArray(rawData)
        ? (rawData as ChatListItem[])
        : Array.isArray((rawData as Record<string, unknown>)?.data)
        ? ((rawData as Record<string, unknown>).data as ChatListItem[])
        : Array.isArray((rawData as Record<string, unknown>)?.chats)
        ? ((rawData as Record<string, unknown>).chats as ChatListItem[])
        : [];

      // Ensure the shared WORK_EXPERIENCE team chat is present via GET /chat/{typeId}/{chatType}
      const hasTeamChat = list.some(
        (c) => c.chatType === CHAT_TYPE.WORK_EXPERIENCE
      );
      if (!hasTeamChat) {
        try {
          const teamRes = await chatRepository.getChatByTypeId({
            body: null,
            params: {
              typeId: workexperienceId,
              chatType: CHAT_TYPE.WORK_EXPERIENCE,
            },
          });
          const teamData = (teamRes?.data ?? teamRes) as unknown as Record<
            string,
            unknown
          >;
          const teamChat = (teamData?.data ??
            teamData) as unknown as ChatListItem;
          if (teamChat?._id) {
            list = [teamChat, ...list];
          }
        } catch {
          // Team chat not found via typeId lookup
        }
      }

      const deduped = uniqBy(list, "_id");
      // Keep only one WORK_EXPERIENCE team chat (prefer matching workexperienceId)
      const matchingTeamChat =
        deduped.find(
          (c) =>
            c.chatType === CHAT_TYPE.WORK_EXPERIENCE &&
            c.typeId === workexperienceId
        ) || deduped.find((c) => c.chatType === CHAT_TYPE.WORK_EXPERIENCE);

      const directChats = deduped.filter(
        (c) => c.chatType !== CHAT_TYPE.WORK_EXPERIENCE
      );
      const uniqueList = matchingTeamChat
        ? [matchingTeamChat, ...directChats]
        : directChats;

      setConversations(uniqueList);

      // Select team chat by default, or first available chat
      if (uniqueList.length > 0) {
        const defaultChat =
          uniqueList.find((c) => c.chatType === CHAT_TYPE.WORK_EXPERIENCE) ||
          uniqueList[0];
        setChat((prev) =>
          prev?._id && uniqueList.some((c) => c._id === prev._id)
            ? prev
            : defaultChat
        );
      }
    } catch (err) {
      console.error("Failed to fetch work experience chats:", err);
    } finally {
      setLoadingChats(false);
    }
  }, [workexperienceId, setChat]);

  useEffect(() => {
    loadWorkExperienceChats();
  }, [loadWorkExperienceChats]);

  // Reset messages & pagination when active chat changes
  useEffect(() => {
    setMessages([]);
    setPage(1);
  }, [chat?._id, setMessages, setPage]);

  // Fetch messages for the active chat
  useEffect(() => {
    if (!chat?._id) return;

    let cancelled = false;
    const loadMessages = async () => {
      if (page === 1) {
        setLoadingMessages(true);
      }
      try {
        const res = await getChatMessages(chat._id);
        const msgData = res?.data as unknown;
        const fetched = Array.isArray(msgData)
          ? (msgData as MessageModel[])
          : Array.isArray((msgData as Record<string, unknown>)?.data)
          ? ((msgData as Record<string, unknown>).data as MessageModel[])
          : [];

        if (!cancelled) {
          setMessages((prev) => {
            const merged =
              page === 1 ? fetched : uniqBy([...fetched, ...prev], "_id");
            return merged.sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime()
            );
          });

          if (page === 1) {
            requestAnimationFrame(() => {
              if (scrollRef.current) {
                scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
              }
            });
          }
        }
      } catch (err) {
        console.error("Failed to load chat messages:", err);
      } finally {
        if (!cancelled) {
          setLoadingMessages(false);
          setLoadingMore(false);
          fetchingRef.current = false;
        }
      }
    };

    loadMessages();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?._id, page]);

  // Socket listeners for real-time messages on active chat._id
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
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime()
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
      setMessages((prev) => prev.filter((m) => m._id !== deletedId));
    };

    Socket.on(messageEvent, handleNewMessage);
    Socket.on(deleteEvent, handleDeleteMessage);

    return () => {
      Socket.off(messageEvent, handleNewMessage);
      Socket.off(deleteEvent, handleDeleteMessage);
    };
  }, [chat?._id, setMessages]);

  // Periodic sync + window focus refresh so all team members see each other's messages
  useEffect(() => {
    if (!chat?._id) return;

    const syncLatestMessages = async () => {
      try {
        const res = await getChatMessages(chat._id);
        const msgData = res?.data as unknown;
        const fetched = Array.isArray(msgData)
          ? (msgData as MessageModel[])
          : Array.isArray((msgData as Record<string, unknown>)?.data)
          ? ((msgData as Record<string, unknown>).data as MessageModel[])
          : [];

        if (fetched.length > 0) {
          setMessages((prev) =>
            uniqBy([...prev, ...fetched], "_id").sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime()
            )
          );
        }
      } catch {
        // Silent background sync failure
      }
    };

    const intervalId = setInterval(syncLatestMessages, 5000);
    window.addEventListener("focus", syncLatestMessages);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", syncLatestMessages);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?._id]);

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

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!chat?._id) return;
    if (!text.trim() && selectedFile.length === 0) return;

    const regex = /(@[a-zA-Z0-9_]+)/g;
    const mentions = (text.match(regex) || []).map((m) => m.slice(1));

    const composedMessage: CreateChatMessageDto = {
      chatId: chat._id,
      message: text.trim() || " ",
      messageType: "TEXT",
      isReply: reply !== null,
      replyTo: reply ? reply._id : undefined,
      mentions,
    };

    setSending(true);
    try {
      if (selectedFile.length > 0) {
        const formData = new FormData();
        formData.append("file", selectedFile[0]);
        const uploadRes = await chatRepository.uploadImage({
          body: formData,
          params: undefined,
        });
        if (uploadRes?.data?.url) {
          composedMessage.files = [uploadRes.data.url];
          composedMessage.messageType = "HAS_FILE";
        }
      }

      if (!Socket.connected) {
        const latestToken = Cookies.get("accesstoken");
        if (latestToken) {
          Socket.auth = { token: `Bearer ${latestToken}` };
        }
        Socket.connect();
      }

      if (Socket.connected) {
        Socket.emit("chat", { ...composedMessage, user });
      } else {
        const response = await chatRepository.sendMessage({
          body: composedMessage,
          params: { chatId: chat._id },
        });
        const createdMsg = (response?.data?.data ??
          response?.data) as MessageModel | undefined;
        if (createdMsg?._id) {
          setMessages((prev) =>
            uniqBy([...prev, createdMsg], "_id").sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime()
            )
          );
        }
      }

      setMessage("");
      setSelectedFile([]);
      setReply(null);

      requestAnimationFrame(() => {
        scrollToBottom();
      });
    } catch (err) {
      console.error("Failed to send message:", err);
    } finally {
      setSending(false);
    }
  };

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

  const formatTime = (iso: string) => {
    if (!iso) return "";
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "numeric",
      hour12: true,
    }).format(new Date(iso));
  };

  const getConversationMeta = (conv: ChatListItem) => {
    if (conv.chatType === CHAT_TYPE.WORK_EXPERIENCE) {
      return {
        title: conv.title || conv.name || "Team Chat",
        subtitle: "Work Experience Team Channel",
        isTeam: true,
        avatarUrl: undefined,
      };
    }

    const otherUser = conv.participants?.find((p) => p._id !== user?._id);
    const fullName = otherUser
      ? `${otherUser.firstName || ""} ${otherUser.lastName || ""}`.trim()
      : "";
    return {
      title: fullName || conv.title || conv.name || "Direct Message",
      subtitle: "Direct Message",
      isTeam: false,
      avatarUrl: otherUser?.profilePicture,
    };
  };

  const filteredConversations = conversations.filter((conv) => {
    if (filter === "direct" && conv.chatType !== CHAT_TYPE.ONE_TO_ONE) {
      return false;
    }
    if (filter === "team" && conv.chatType !== CHAT_TYPE.WORK_EXPERIENCE) {
      return false;
    }
    if (searchQuery.trim()) {
      const meta = getConversationMeta(conv);
      const q = searchQuery.toLowerCase();
      return (
        meta.title.toLowerCase().includes(q) ||
        Boolean(conv.lastMessage?.message?.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const activeConv =
    conversations.find((c) => c._id === chat?._id) ||
    (chat as ChatListItem | null);
  const activeMeta = activeConv
    ? getConversationMeta(activeConv)
    : {
        title: "Team Chat",
        subtitle: "Work Experience Team Channel",
        isTeam: true,
        avatarUrl: undefined,
      };

  return (
    <div className="w-full flex flex-col lg:flex-row gap-4 lg:gap-6 items-stretch pt-2 font-inter h-[calc(100dvh-180px)] min-h-[500px] max-h-[760px]">
      {/* LEFT COLUMN: Filter Pills, Search Bar & Conversations List */}
      <div
        className={`w-full lg:w-[320px] xl:w-[350px] flex-col gap-3.5 shrink-0 bg-white px-3 py-4 rounded-2xl sm:rounded-3xl h-full overflow-hidden shadow-xs border border-[#ECEBF0]/70 ${
          mobileView === "list" ? "flex" : "hidden lg:flex"
        }`}
      >
        {/* Top Filters */}
        <div className="flex items-center justify-between gap-2 shrink-0 px-1">
          <Tabs
            aria-label="Messages filter"
            selectedKey={filter}
            onSelectionChange={(key) => setFilter(key as MessageFilter)}
            radius="full"
            variant="light"
            classNames={{
              base: "p-0",
              tabList: "bg-[#F9FAFB] p-1 rounded-full gap-1",
              cursor: "bg-[#1D1348] rounded-full shadow-xs",
              tab: "rounded-full px-3.5 py-1.5 h-auto text-xs font-semibold data-[selected=true]:text-white",
              tabContent:
                "group-data-[selected=true]:text-white text-[#475467] group-data-[hover=true]:text-[#1D1348] group-data-[selected=true]:font-semibold",
            }}
          >
            <Tab key="all" title="All" />
            <Tab key="direct" title="Direct" />
            <Tab key="team" title="Team" />
          </Tabs>
        </div>

        {/* Search Input */}
        <div className="relative w-full px-1 shrink-0">
          <RiSearchLine
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#64748B]"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search messages..."
            className="w-full bg-[#F9FAFB] border border-[#ECEBF0] rounded-full pl-9 pr-4 py-2 text-xs text-[#1C1C1E] placeholder-gray-400 focus:outline-none focus:border-[#5160E7] focus:bg-white transition-all"
          />
        </div>

        {/* Conversations List */}
        <div className="flex flex-col gap-1.5 flex-1 min-h-0 overflow-y-auto px-1">
          {loadingChats ? (
            <div className="flex-1 flex items-center justify-center">
              <Spinner size="sm" color="primary" />
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center flex-1 p-6 text-center text-[#64748B] gap-2">
              <Image
                src="/icons/sad.png"
                alt="No messages found"
                width={48}
                height={48}
                className="opacity-80"
              />
              <span className="text-xs font-medium">
                {filter === "direct"
                  ? "No direct messages yet"
                  : "No messages found"}
              </span>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const meta = getConversationMeta(conv);
              const isSelected = chat?._id === conv._id;
              const previewText =
                isSelected && messages.length > 0
                  ? messages[messages.length - 1]?.message
                  : conv.lastMessage?.message;
              const previewTime =
                isSelected && messages.length > 0
                  ? messages[messages.length - 1]?.createdAt
                  : conv.lastMessage?.createdAt || conv.updatedAt;

              return (
                <button
                  key={conv._id}
                  type="button"
                  onClick={() => {
                    setChat(conv);
                    setMobileView("chat");
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-2xl transition-all text-left cursor-pointer ${
                    isSelected
                      ? "bg-[#F2F4FF] border border-[#EEF0FF] shadow-xs"
                      : "hover:bg-gray-50 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    {meta.isTeam ? (
                      <div className="w-10 h-10 rounded-xl bg-[#5160E7] text-white font-bold text-sm flex items-center justify-center shrink-0">
                        <RiTeamLine size={18} />
                      </div>
                    ) : (
                      <Avatar
                        name={meta.title}
                        src={meta.avatarUrl}
                        className="w-10 h-10 text-xs font-bold shrink-0"
                      />
                    )}
                    <div className="flex flex-col overflow-hidden">
                      <span className="text-xs sm:text-sm font-bold text-[#1D1348] truncate">
                        {meta.title}
                      </span>
                      <span className="text-[11px] sm:text-xs text-[#475467] truncate mt-0.5">
                        {previewText || meta.subtitle}
                      </span>
                    </div>
                  </div>
                  {previewTime && (
                    <span className="text-[10px] sm:text-[11px] text-[#64748B] shrink-0 ml-2">
                      {formatTime(previewTime)}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: Active Chat Thread */}
      <div
        className={`flex-1 w-full flex-col h-full bg-white rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs border border-[#ECEBF0]/70 ${
          mobileView === "chat" ? "flex" : "hidden lg:flex"
        }`}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 sm:px-6 py-3.5 shrink-0 bg-white">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileView("list")}
              className="lg:hidden p-1.5 -ml-1.5 rounded-xl text-[#475467] hover:bg-[#F2F4FF] hover:text-[#1D1348] transition-colors cursor-pointer shrink-0"
              aria-label="Back to conversations"
            >
              <RiArrowLeftSLine size={22} />
            </button>

            {activeMeta.isTeam ? (
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#5160E7] text-white font-bold text-sm flex items-center justify-center shrink-0">
                <RiTeamLine size={18} />
              </div>
            ) : (
              <Avatar
                name={activeMeta.title}
                src={activeMeta.avatarUrl}
                className="w-9 h-9 sm:w-10 sm:h-10 text-xs font-bold shrink-0"
              />
            )}
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[#1D1348] truncate">
                  {activeMeta.title}
                </h3>
                {chat?._id && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E8FAF0] text-[#10B981] shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                    Live
                  </span>
                )}
              </div>
              <span className="text-[11px] sm:text-xs text-[#64748B] truncate">
                {activeMeta.subtitle}
              </span>
            </div>
          </div>
        </div>

        {/* Conversation Body Wrapper */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          {loadingChats || loadingMessages ? (
            <div className="flex-1 min-h-0 flex items-center justify-center">
              <Spinner size="md" color="primary" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center py-8 px-6 sm:px-8 overflow-y-auto my-auto">
              <div className="relative w-18 h-18 sm:w-22 sm:h-22 flex items-center justify-center mb-4 transition-transform hover:scale-105">
                <Image
                  src="/icons/happy.png"
                  alt="Happy face icon"
                  width={84}
                  height={84}
                  className="object-contain drop-shadow-sm"
                  priority
                />
              </div>
              <h2 className="text-lg sm:text-2xl font-bold text-[#1D1348] tracking-tight">
                Start a conversation with your team
              </h2>
              <p className="text-xs sm:text-sm text-[#475467] max-w-sm mt-2 leading-relaxed">
                This is the beginning of your work experience chat. Say hi, ask
                a question or discuss your work.
              </p>
            </div>
          ) : (
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto px-3 sm:px-6 py-4"
            >
              {loadingMore && (
                <div className="flex justify-center py-2">
                  <Spinner size="sm" color="primary" />
                </div>
              )}

              {messages.map((msg, index) => {
                const prevMsg = index > 0 ? messages[index - 1] : null;
                const showDateSeparator =
                  !prevMsg ||
                  formatDateLabel(prevMsg.createdAt) !==
                    formatDateLabel(msg.createdAt);

                return (
                  <React.Fragment key={msg._id}>
                    {showDateSeparator && msg.createdAt && (
                      <div className="flex items-center justify-center my-1">
                        <span className="bg-[#F2F4F7] text-[#64748B] text-[11px] font-semibold px-3 py-1 rounded-full">
                          {formatDateLabel(msg.createdAt)}
                        </span>
                      </div>
                    )}

                    <ChatCard
                      item={msg}
                      previousDate={msg.createdAt}
                      self={
                        msg.senderId === user?._id ||
                        msg.sender?._id === user?._id
                      }
                    />
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {showScrollButton && (
            <Button
              isIconOnly
              size="sm"
              radius="full"
              onPress={scrollToBottom}
              className="absolute bottom-4 right-4 sm:right-6 bg-[#5160E7] text-white shadow-md z-10"
              aria-label="Scroll to bottom"
            >
              <ArrowDown size={16} />
            </Button>
          )}
        </div>

        {/* BOTTOM INPUT BAR */}
        <div className="shrink-0 w-full border-t border-gray-100 py-2.5 sm:py-3 px-3 sm:px-5 bg-white">
          <ChatInputBar
            disabled={!chat?._id}
            isSending={sending}
            selectedFiles={selectedFile}
            onFilesChange={setSelectedFile}
            onSendMessage={handleSendMessage}
          />
        </div>
      </div>
    </div>
  );
}

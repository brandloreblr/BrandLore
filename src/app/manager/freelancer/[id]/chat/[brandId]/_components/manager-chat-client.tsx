"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { getSharedAblyRealtime, ensureRoomAuthorization } from "@/components/ably-chat-provider";
import { getConversationId } from "@/lib/conversation";
import {
  ArrowLeft, ShieldCheck, CheckCheck, X, Edit3,
  Clock, ChevronDown, ChevronUp, Send, Eye, EyeOff,
  MessageSquare, Loader2, AlertCircle
} from "lucide-react";
import Link from "next/link";

interface UserProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  title?: string;
  skills?: string[];
}

interface Props {
  managerId: string;
  freelancer: UserProfile;
  brand: UserProfile;
}

interface PendingMessage {
  id: string;
  content: string;
  original_content: string | null;
  sender_id: string;
  receiver_id: string;
  sender_role: string;
  created_at: string;
  status: string;
  admin_note: string | null;
  editedContent: string;
  isEditing: boolean;
  isExpanded: boolean;
  directReplyText?: string;
}

interface ForwardedMessage {
  id: string;
  content: string;
  original_content: string | null;
  sender_id: string;
  sender_role: string;
  created_at: string;
  status: string;
  admin_note: string | null;
}

type ActiveTab = "queue" | "history";

// ─── Helpers (module-level, never remounted) ──────────────────────────────────

function Avatar({
  user,
  size = "md",
  colorClass = "bg-primary/10 text-primary",
}: {
  user: { full_name: string; avatar_url: string | null };
  size?: "sm" | "md" | "lg";
  colorClass?: string;
}) {
  const sizeClass =
    size === "sm"
      ? "w-7 h-7 text-xs"
      : size === "lg"
      ? "w-11 h-11 text-base"
      : "w-9 h-9 text-sm";
  return (
    <div
      className={`${sizeClass} ${colorClass} rounded-full flex items-center justify-center font-bold overflow-hidden shrink-0 border border-white/20`}
    >
      {user.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={user.avatar_url}
          alt={user.full_name}
          className="w-full h-full object-cover"
        />
      ) : (
        user.full_name?.[0]?.toUpperCase() ?? "?"
      )}
    </div>
  );
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── PendingCard — defined OUTSIDE ManagerChatClient so it never remounts ─────

interface PendingCardProps {
  msg: PendingMessage;
  side: "freelancer" | "brand";
  senderName: string;
  receiverName: string;
  senderColorClass: string;
  senderUser: UserProfile;
  actionLoading: Record<string, boolean>;
  onUpdate: (side: "freelancer" | "brand", id: string, patch: Partial<PendingMessage>) => void;
  onForward: (msg: PendingMessage, side: "freelancer" | "brand") => Promise<void>;
  onDirectReply: (msg: PendingMessage, side: "freelancer" | "brand") => Promise<void>;
  onDismiss: (id: string) => void;
}

function PendingCard({
  msg,
  side,
  senderName,
  receiverName,
  senderColorClass,
  senderUser,
  actionLoading,
  onUpdate,
  onForward,
  onDirectReply,
  onDismiss,
}: PendingCardProps) {
  const [dismissing, setDismissing] = useState(false);
  const isForwarding = actionLoading[msg.id];
  const isReplying = actionLoading[`reply_${msg.id}`];
  const hasEdit = msg.editedContent.trim() !== msg.content;

  const handleDismissClick = () => {
    setDismissing(true);
    setTimeout(() => {
      onDismiss(msg.id);
    }, 300);
  };

  return (
    <div className={`rounded-2xl border bg-card overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 ${
      dismissing ? "opacity-0 translate-x-4 max-h-0 py-0 my-0 border-none pointer-events-none" : ""
    }`}>
      {/* Card header */}
      <div className="px-4 py-3 flex items-center gap-3 border-b bg-muted/30">
        <Avatar user={senderUser} size="sm" colorClass={senderColorClass} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 truncate">
            <p className="text-xs font-semibold truncate">{senderName}</p>
            <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
              side === "freelancer"
                ? "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-400 border border-teal-200/50"
                : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-400 border border-blue-200/50"
            }`}>
              {side === "freelancer" ? "Freelancer" : "Brand"}
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground flex items-center gap-1">
            <Clock className="w-2.5 h-2.5" />
            {timeAgo(msg.created_at)}
            <span className="mx-1">→</span>
            <span className="font-medium text-foreground/60">{receiverName}</span>
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onUpdate(side, msg.id, { isExpanded: !msg.isExpanded })}
            className="text-muted-foreground hover:text-foreground transition-colors p-1"
          >
            {msg.isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={handleDismissClick}
            className="text-muted-foreground hover:text-red-500 transition-colors p-1"
            title="Dismiss from queue"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {msg.isExpanded && (
        <div className="p-4 space-y-3">
          {/* Original message */}
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
              Original Message
              {msg.status === "pending" && (
                <span className="ml-2 bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 px-1.5 py-0.5 rounded text-[8px] font-medium tracking-normal">
                  Pending Approval
                </span>
              )}
            </p>
            <div className="bg-muted/40 rounded-xl px-3 py-2.5 text-sm text-foreground/80 leading-relaxed">
              {msg.content}
            </div>
          </div>

          {/* Editable field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                Edit Before Sending
              </p>
              {hasEdit && (
                <span className="text-[10px] text-amber-600 font-medium flex items-center gap-1">
                  <Edit3 className="w-2.5 h-2.5" />
                  Modified
                </span>
              )}
            </div>
            <textarea
              value={msg.editedContent}
              onChange={(e) =>
                onUpdate(side, msg.id, { editedContent: e.target.value })
              }
              rows={3}
              className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm
                focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring
                resize-none leading-relaxed transition-colors"
              placeholder="Edit message content..."
            />
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => onForward(msg, side)}
              disabled={isForwarding || isReplying || !msg.editedContent.trim()}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl
                bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed
                text-white text-xs font-semibold transition-colors"
            >
              {isForwarding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              {hasEdit
                ? `Forward Edited to ${receiverName}`
                : `Forward to ${receiverName}`}
            </button>
          </div>

          {/* Direct Reply */}
          <div className="mt-4 pt-3 border-t border-muted/80">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
              Send Direct Reply to {senderName}
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={msg.directReplyText ?? ""}
                onChange={(e) =>
                  onUpdate(side, msg.id, { directReplyText: e.target.value })
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" && msg.directReplyText?.trim()) {
                    e.preventDefault();
                    onDirectReply(msg, side);
                  }
                }}
                placeholder={`Message ${senderName}...`}
                disabled={isForwarding || isReplying}
                className="flex-1 rounded-xl border border-input bg-background px-3 py-1.5 text-xs
                  focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring
                  disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              />
              <button
                onClick={() => onDirectReply(msg, side)}
                disabled={isForwarding || isReplying || !msg.directReplyText?.trim()}
                className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl
                  bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed
                  text-white text-xs font-semibold transition-colors"
              >
                {isReplying ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Reply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyQueue({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center border-2 border-dashed rounded-2xl">
      <CheckCheck className="w-7 h-7 text-emerald-500 mb-2" />
      <p className="text-sm font-medium text-muted-foreground">
        All clear from {label}
      </p>
      <p className="text-xs text-muted-foreground/60 mt-0.5">
        No pending messages
      </p>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function ManagerChatClient({ managerId, freelancer, brand }: Props) {
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState<ActiveTab>("queue");
  const [freelancerPending, setFreelancerPending] = useState<PendingMessage[]>([]);
  const [brandPending, setBrandPending] = useState<PendingMessage[]>([]);
  const [history, setHistory] = useState<ForwardedMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const historyRef = useRef<HTMLDivElement>(null);

  const handleDismiss = useCallback((id: string) => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const loadMessages = useCallback(async () => {
    const { data } = await supabase
      .from("messages")
      .select(
        "id, content, original_content, sender_id, receiver_id, sender_role, created_at, status, admin_note"
      )
      .or(
        `and(sender_id.eq.${freelancer.id},receiver_id.eq.${brand.id}),` +
          `and(sender_id.eq.${brand.id},receiver_id.eq.${freelancer.id})`
      )
      .order("created_at", { ascending: true });

    const msgs = data ?? [];

    const fromFreelancer = msgs
      .filter((m) => m.sender_id === freelancer.id && m.status === "pending")
      .map((m) => ({
        ...m,
        editedContent: m.content,
        isEditing: false,
        isExpanded: true,
        directReplyText: "",
      }));

    const fromBrand = msgs
      .filter((m) => m.sender_id === brand.id && m.status === "pending")
      .map((m) => ({
        ...m,
        editedContent: m.content,
        isEditing: false,
        isExpanded: true,
        directReplyText: "",
      }));

    const forwarded = msgs
      .filter((m) => m.status === "forwarded" || m.status === "rejected")
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );

    setFreelancerPending(fromFreelancer);
    setBrandPending(fromBrand);
    setHistory(forwarded);
    setLoading(false);
  }, [supabase, freelancer.id, brand.id]);

  useEffect(() => {
    loadMessages();

    // Subscribe to core Supabase realtime messages
    const channel = supabase
      .channel("manager-intercept")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `sender_id=eq.${freelancer.id}`,
        },
        () => loadMessages()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `sender_id=eq.${brand.id}`,
        },
        () => loadMessages()
      )
      .subscribe();

    // Subscribe to this conversation's manager queue channel via the
    // shared Ably connection (getSharedAblyRealtime), rather than opening a
    // second Ably.Realtime connection here. Previously this also subscribed
    // to the single platform-wide "manager:queue" channel and discarded
    // every event that didn't match this room — now send/route.ts publishes
    // directly to a per-conversation channel, so this only ever receives
    // events relevant to this exact freelancer/brand pair.
    let isChannelClosed = false;
    const roomName = getConversationId(freelancer.id, brand.id);
    const realtime = getSharedAblyRealtime();
    let ablyChannel: ReturnType<NonNullable<typeof realtime>["channels"]["get"]> | null = null;

    const onNewMessage = (message: any) => {
      const incoming = message.data as {
        messageId: string;
        senderId: string;
        senderRole: string;
        receiverId: string;
        content: string;
        roomName: string;
        createdAt: string;
      };

      // Channel is already scoped to this room, but keep this check as a
      // harmless defense-in-depth guard in case of any naming edge case.
      if (incoming.roomName !== roomName) return;

      const newMsg: PendingMessage = {
        id: incoming.messageId,
        content: incoming.content,
        original_content: null,
        sender_id: incoming.senderId,
        receiver_id: incoming.receiverId,
        sender_role: incoming.senderRole,
        created_at: incoming.createdAt,
        status: "pending",
        admin_note: null,
        editedContent: incoming.content,
        isEditing: false,
        isExpanded: true,
        directReplyText: "",
      };

      if (incoming.senderId === freelancer.id) {
        setFreelancerPending((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
      } else if (incoming.senderId === brand.id) {
        setBrandPending((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
      }
    };

    const setupAbly = async () => {
      await ensureRoomAuthorization(roomName);
      if (isChannelClosed) return;
      const realtime = getSharedAblyRealtime();
      if (realtime) {
        ablyChannel = realtime.channels.get(`manager:${managerId}:queue:${roomName}`);
        ablyChannel.subscribe("new-message", onNewMessage);
      }
    };

    setupAbly();

    return () => {
      isChannelClosed = true;
      supabase.removeChannel(channel);
      if (ablyChannel) {
        ablyChannel.unsubscribe("new-message", onNewMessage);
      }
    };
  }, [loadMessages, supabase, freelancer.id, brand.id]);

  useEffect(() => {
    if (activeTab === "history") {
      setTimeout(
        () => historyRef.current?.scrollIntoView({ behavior: "smooth" }),
        100
      );
    }
  }, [activeTab, history.length]);

  const updatePending = useCallback(
    (
      side: "freelancer" | "brand",
      id: string,
      patch: Partial<PendingMessage>
    ) => {
      const setter =
        side === "freelancer" ? setFreelancerPending : setBrandPending;
      setter((prev) =>
        prev.map((m) => (m.id === id ? { ...m, ...patch } : m))
      );
    },
    []
  );

  const handleForward = useCallback(
    async (msg: PendingMessage, side: "freelancer" | "brand") => {
      setActionLoading((p) => ({ ...p, [msg.id]: true }));
      try {
        const wasEdited = msg.editedContent.trim() !== msg.content;
        const roomName = getConversationId(freelancer.id, brand.id);

        const res = await fetch("/api/chat/messages/forward", {   // ← fixed path
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messageId: msg.id,
            editedContent: wasEdited ? msg.editedContent.trim() : undefined,
            action: "forward",
            roomName,
          }),
        });

        if (res.ok) {
          await loadMessages();
        }
      } finally {
        setActionLoading((p) => ({ ...p, [msg.id]: false }));
      }
    },
    [freelancer.id, brand.id, loadMessages]
  );

  const handleDirectReply = useCallback(
    async (msg: PendingMessage, side: "freelancer" | "brand") => {
      const replyText = msg.directReplyText?.trim();
      if (!replyText) return;

      setActionLoading((p) => ({ ...p, [`reply_${msg.id}`]: true }));
      try {
        const replyRecipientId = msg.sender_id;
        const replySenderId = msg.sender_id === freelancer.id ? brand.id : freelancer.id;
        const replySenderRole = msg.sender_id === freelancer.id ? "brand" : "freelancer";
        const roomName = getConversationId(freelancer.id, brand.id);

        const res = await fetch("/api/chat/messages/reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: replyText,
            receiverId: replyRecipientId,
            senderId: replySenderId,
            senderRole: replySenderRole,
            roomName,
          }),
        });

        if (res.ok) {
          updatePending(side, msg.id, { directReplyText: "" });
          await loadMessages();
        }
      } finally {
        setActionLoading((p) => ({ ...p, [`reply_${msg.id}`]: false }));
      }
    },
    [freelancer.id, brand.id, loadMessages, updatePending]
  );

  const visibleFreelancerPending = freelancerPending.filter((msg) => !dismissedIds.has(msg.id));
  const visibleBrandPending = brandPending.filter((msg) => !dismissedIds.has(msg.id));
  const totalPending = visibleFreelancerPending.length + visibleBrandPending.length;

  return (
    <div className="min-h-screen bg-background">
      {/* Sticky Header */}
      <div className="sticky top-0 z-20 bg-card border-b shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href={`/manager/freelancer/${freelancer.id}`}
              className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>

            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="flex -space-x-2 shrink-0">
                <Avatar
                  user={freelancer}
                  size="sm"
                  colorClass="bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300"
                />
                <Avatar
                  user={brand}
                  size="sm"
                  colorClass="bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate leading-none">
                  <span className="text-teal-700 dark:text-teal-400">
                    {freelancer.full_name}
                  </span>
                  <span className="text-muted-foreground mx-1.5">↔</span>
                  <span className="text-blue-700 dark:text-blue-400">
                    {brand.full_name}
                  </span>
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  Intercepted conversation
                </p>
              </div>
            </div>

            <span className="flex items-center gap-1 text-[10px] bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 px-2 py-1 rounded-full border border-purple-100 dark:border-purple-900/30 font-semibold shrink-0">
              <ShieldCheck className="w-3 h-3" />
              Manager
            </span>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mt-3">
            <button
              onClick={() => setActiveTab("queue")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === "queue"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <MessageSquare className="w-3 h-3" />
              Queue
              {totalPending > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === "queue"
                      ? "bg-white/20 text-white"
                      : "bg-red-100 text-red-600"
                  }`}
                >
                  {totalPending}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === "history"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Eye className="w-3 h-3" />
              History
              {history.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === "history"
                      ? "bg-white/20 text-white"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {history.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-5xl mx-auto px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : activeTab === "queue" ? (
          <>
            {totalPending === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <CheckCheck className="w-10 h-10 text-emerald-500 mb-3" />
                <p className="text-base font-semibold">All queues are clear</p>
                <p className="text-sm text-muted-foreground mt-1">
                  No messages waiting for approval
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* LEFT — From Freelancer → To Brand */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-1">
                    <div className="w-2 h-2 rounded-full bg-teal-500 shrink-0" />
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      From {freelancer.full_name}
                    </p>
                    <span className="text-[10px] text-muted-foreground">
                      → going to {brand.full_name}
                    </span>
                    {visibleFreelancerPending.length > 0 && (
                      <span className="ml-auto text-[10px] bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400 px-2 py-0.5 rounded-full font-bold">
                        {visibleFreelancerPending.length} pending
                      </span>
                    )}
                  </div>

                  {visibleFreelancerPending.length === 0 ? (
                    <EmptyQueue label={freelancer.full_name} />
                  ) : (
                    visibleFreelancerPending.map((msg) => (
                      <PendingCard
                        key={msg.id}
                        msg={msg}
                        side="freelancer"
                        senderName={freelancer.full_name}
                        receiverName={brand.full_name}
                        senderColorClass="bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300"
                        senderUser={freelancer}
                        actionLoading={actionLoading}
                        onUpdate={updatePending}
                        onForward={handleForward}
                        onDirectReply={handleDirectReply}
                        onDismiss={handleDismiss}
                      />
                    ))
                  )}
                </div>

                {/* RIGHT — From Brand → To Freelancer */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-1">
                    <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      From {brand.full_name}
                    </p>
                    <span className="text-[10px] text-muted-foreground">
                      → going to {freelancer.full_name}
                    </span>
                    {visibleBrandPending.length > 0 && (
                      <span className="ml-auto text-[10px] bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded-full font-bold">
                        {visibleBrandPending.length} pending
                      </span>
                    )}
                  </div>

                  {visibleBrandPending.length === 0 ? (
                    <EmptyQueue label={brand.full_name} />
                  ) : (
                    visibleBrandPending.map((msg) => (
                      <PendingCard
                        key={msg.id}
                        msg={msg}
                        side="brand"
                        senderName={brand.full_name}
                        receiverName={freelancer.full_name}
                        senderColorClass="bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                        senderUser={brand}
                        actionLoading={actionLoading}
                        onUpdate={updatePending}
                        onForward={handleForward}
                        onDirectReply={handleDirectReply}
                        onDismiss={handleDismiss}
                      />
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          /* History tab */
          <div className="max-w-2xl mx-auto space-y-2" ref={historyRef}>
            {history.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center border-2 border-dashed rounded-2xl">
                <MessageSquare className="w-8 h-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  No forwarded messages yet
                </p>
              </div>
            ) : (
              history.map((msg) => {
                const fromFreelancer = msg.sender_id === freelancer.id;
                const isRejected = msg.status === "rejected";
                const wasEdited = !!msg.original_content;
                const isShowingOriginal = showOriginal[msg.id];

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      fromFreelancer ? "items-start" : "items-end"
                    }`}
                  >
                    <div
                      className={`flex items-end gap-2 max-w-[85%] ${
                        fromFreelancer ? "" : "flex-row-reverse"
                      }`}
                    >
                      <Avatar
                        user={fromFreelancer ? freelancer : brand}
                        size="sm"
                        colorClass={
                          fromFreelancer
                            ? "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300"
                            : "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                        }
                      />
                      <div className="space-y-1">
                        <div
                          className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
                            isRejected
                              ? "bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/30 line-through opacity-60"
                              : fromFreelancer
                              ? "bg-teal-50 dark:bg-teal-950/20 text-foreground border border-teal-100 dark:border-teal-900/30 rounded-bl-sm"
                              : "bg-blue-50 dark:bg-blue-950/20 text-foreground border border-blue-100 dark:border-blue-900/30 rounded-br-sm"
                          }`}
                        >
                          {isShowingOriginal && msg.original_content
                            ? msg.original_content
                            : msg.content}
                        </div>

                        <div
                          className={`flex items-center gap-2 px-1 ${
                            fromFreelancer ? "" : "justify-end"
                          }`}
                        >
                          <span className="text-[10px] text-muted-foreground">
                            {timeAgo(msg.created_at)}
                          </span>
                          {isRejected && (
                            <span className="text-[10px] text-red-500 font-semibold flex items-center gap-0.5">
                              <X className="w-2.5 h-2.5" />
                              Blocked
                            </span>
                          )}
                          {wasEdited && !isRejected && (
                            <button
                              onClick={() =>
                                setShowOriginal((p) => ({
                                  ...p,
                                  [msg.id]: !p[msg.id],
                                }))
                              }
                              className="text-[10px] text-amber-600 font-semibold flex items-center gap-0.5 hover:underline"
                            >
                              {isShowingOriginal ? (
                                <>
                                  <EyeOff className="w-2.5 h-2.5" />
                                  Show edited
                                </>
                              ) : (
                                <>
                                  <Eye className="w-2.5 h-2.5" />
                                  Edited — see original
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={historyRef} />
          </div>
        )}
      </div>

      {/* Alert banner if pending messages exist while on history tab */}
      {activeTab === "history" && totalPending > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30">
          <button
            onClick={() => setActiveTab("queue")}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg transition-colors"
          >
            <AlertCircle className="w-3.5 h-3.5" />
            {totalPending} message{totalPending > 1 ? "s" : ""} waiting in queue
          </button>
        </div>
      )}
    </div>
  );
}
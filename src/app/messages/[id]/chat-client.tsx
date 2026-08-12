"use client";
import { ChatRoomProvider, useMessages, useRoom } from "@ably/chat/react";
import { RoomStatus } from "@ably/chat";
import { Button } from "@/components/ui/button";
import { Send, ArrowLeft, ShieldCheck, Lock, Sparkles, Clock, FileCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getSharedAblyRealtime, ensureRoomAuthorization } from "@/components/ably-chat-provider";
import MilestoneTracker from "@/components/deliverables/MilestoneTracker";

interface UserProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  title?: string;
  skills?: string[];
  bio?: string;
}

interface Props {
  currentUser: UserProfile;
  partner: UserProfile;
  senderRole: "brand" | "freelancer" | "manager";
  managedFreelancerId: string | null;
  managedFreelancerData?: UserProfile | null;
  roomName: string;
  canSend?: boolean;
  showBackButton?: boolean;
}

interface ChatInterfaceProps {
  currentUser: UserProfile;
  partner: UserProfile;
  senderRole: "brand" | "freelancer" | "manager";
  managedFreelancerId: string | null;
  managedFreelancerData?: UserProfile | null;
  roomName: string;
  canSend: boolean;
  showBackButton: boolean;
}

interface DisplayMessage {
  id: string;
  senderId: string;
  text: string;
  createdAt: Date;
  storedRole: "brand" | "freelancer" | "business";
  behalfOfId: string | null;
  messageType?: string;
  // pending = sent by this user but awaiting manager approval
  pending?: boolean;
}

function RoomAuthWrapper({
  roomName,
  children,
}: {
  roomName: string;
  children: React.ReactNode;
}) {
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAuthorized(false);

    const runAuth = async () => {
      try {
        await ensureRoomAuthorization(roomName);
      } catch (err) {
        console.error("[RoomAuthWrapper] Error:", err);
      } finally {
        if (!cancelled) {
          setAuthorized(true);
        }
      }
    };

    runAuth();

    return () => {
      cancelled = true;
    };
  }, [roomName]);

  if (!authorized) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}

export default function AblyChatClient({
  currentUser,
  partner,
  senderRole,
  managedFreelancerId,
  managedFreelancerData,
  roomName,
  canSend = true,
  showBackButton = true,
}: Props) {
  if (!currentUser?.id || !partner?.id || !roomName) return null;

  const roomOptions = useMemo(() => ({}), []);

  return (
    <RoomAuthWrapper roomName={roomName}>
      <ChatRoomProvider name={roomName} options={roomOptions}>
        <ChatInterface
          currentUser={currentUser}
          partner={partner}
          senderRole={senderRole}
          managedFreelancerId={managedFreelancerId}
          managedFreelancerData={managedFreelancerData}
          roomName={roomName}
          canSend={canSend}
          showBackButton={showBackButton}
        />
      </ChatRoomProvider>
    </RoomAuthWrapper>
  );
}

function ChatInterface({
  currentUser,
  partner,
  senderRole,
  managedFreelancerId,
  managedFreelancerData,
  roomName,
  canSend,
  showBackButton,
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [enquiry, setEnquiry] = useState<any>(null);
  const [enquiryLoading, setEnquiryLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const supabase = createClient();

  const { roomStatus, attach } = useRoom();
  const isAttached = roomStatus === RoomStatus.Attached;

  useEffect(() => {
    if (roomStatus === RoomStatus.Failed) {
      const t = setTimeout(() => attach().catch(console.error), 1500);
      return () => clearTimeout(t);
    }
  }, [roomStatus, attach]);



useEffect(() => {
  if (!roomName) return;

  // Reuse the shared connection's underlying Ably.Realtime instance rather
  // than constructing a new Ably.Realtime(...) here. This was previously a
  // second, independent WebSocket connection per open chat — now it's just
  // a second channel subscription on the one connection the app already
  // holds. Pulled from AblyChatProvider's exported singleton getter rather
  // than the Chat SDK's internal client shape, which isn't guaranteed
  // stable across versions.
  const realtime = getSharedAblyRealtime();
  if (!realtime) return; // provider hasn't finished initializing yet

  let isChannelClosed = false;
  const channel = realtime.channels.get(`room:${roomName}`);

  channel.subscribe("message.created", (msg) => {
    if (isChannelClosed) return;
    const data = msg.data as {
      text: string;
      metadata: {
        storedRole: string;
        effectiveSenderId: string;
        behalfOfId: string | null;
        databaseId: string;
      };
    };
    const incoming: DisplayMessage = {
      id: data.metadata.databaseId,
      senderId: data.metadata.effectiveSenderId,
      text: data.text,
      createdAt: new Date(msg.timestamp ?? Date.now()),
      storedRole: data.metadata.storedRole as any,
      behalfOfId: data.metadata.behalfOfId ?? null,
      messageType: "regular",
      pending: false,
    };
    setMessages((prev) => {
      if (prev.some((m) => m.id === incoming.id)) return prev;
      const pendingIndex = prev.findIndex(
        (m) => m.pending && m.text === incoming.text
      );
      if (pendingIndex > -1) {
        const updated = [...prev];
        updated[pendingIndex] = incoming;
        return updated;
      }
      return [...prev, incoming];
    });
  });

  return () => {
    isChannelClosed = true;
    channel.unsubscribe();
    // Do NOT close the realtime connection here — it's the shared
    // singleton owned by AblyChatProvider and used across the whole app,
    // not something this component created or is responsible for tearing
    // down.
  };
}, [roomName]);

  const { sendMessage } = useMessages({
    listener: (event) => {
      const msg = event.message;
      const meta = (msg.metadata ?? {}) as {
        storedRole?: string;
        effectiveSenderId?: string;
        behalfOfId?: string;
        messageType?: string;
        databaseId?: string;
      };

      const incoming: DisplayMessage = {
        id: msg.serial,
        senderId: meta.effectiveSenderId ?? msg.clientId,
        text: msg.text ?? "",
        createdAt: new Date((msg as any).createdAt ?? Date.now()),
        storedRole: (meta.storedRole as any) ?? "freelancer",
        behalfOfId: meta.behalfOfId ?? null,
        messageType: meta.messageType ?? "regular",
        pending: false,
      };

      setMessages((prev) => {
        // If this exact incoming message (Ably serial) is already in the list, ignore it
        if (prev.some((m) => m.id === incoming.id)) return prev;

        // Try to deduplicate by database ID if available
        if (meta.databaseId) {
          const pendingIndex = prev.findIndex((m) => m.id === meta.databaseId);
          if (pendingIndex > -1) {
            const updated = [...prev];
            updated[pendingIndex] = incoming;
            return updated;
          }
        }

        // Fallback: deduplicate by pending state, sender, and text content
        const fallbackIndex = prev.findIndex(
          (m) =>
            m.pending &&
            m.senderId === incoming.senderId &&
            m.text === incoming.text
        );
        if (fallbackIndex > -1) {
          const updated = [...prev];
          updated[fallbackIndex] = incoming;
          return updated;
        }

        return [...prev, incoming];
      });
    },
  });

  const handleUpdateEnquiryStatus = async (
    newStatus: string,
    systemText: string
  ) => {
    if (!enquiry) return;
    try {
      const { error: updateError } = await supabase
        .from("influencer_enquiries")
        .update({ status: newStatus })
        .eq("id", enquiry.id);

      if (updateError) throw updateError;

      const effectiveSenderId =
        senderRole === "manager" && managedFreelancerId
          ? managedFreelancerId
          : currentUser.id;
      const storedRole =
        senderRole === "manager" ? "freelancer" : senderRole;
      const behalfOfId =
        senderRole === "manager" ? currentUser.id : null;

      await sendMessage({
        text: systemText,
        metadata: { storedRole, effectiveSenderId, behalfOfId, messageType: "system" },
      });

      await supabase.from("messages").insert({
        sender_id: effectiveSenderId,
        receiver_id: partner.id,
        content: systemText,
        sender_role: storedRole as any,
        behalf_of_id: behalfOfId,
        enquiry_id: enquiry.id,
        message_type: "system",
        status: "forwarded",
      });

      setEnquiry((prev: any) =>
        prev ? { ...prev, status: newStatus } : null
      );
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  // ── Load history ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isAttached || historyLoaded) return;

    const load = async () => {
      const freelancerId =
        managedFreelancerId ??
        (senderRole === "freelancer" ? currentUser.id : partner.id);
      const brandId =
        senderRole === "brand" ? currentUser.id : partner.id;

      const { data: activeEnquiry } = await supabase
        .from("influencer_enquiries")
        .select("id, brand_id, influencer_id, status")
        .or(
          `and(brand_id.eq.${brandId},influencer_id.eq.${freelancerId}),` +
            `and(brand_id.eq.${freelancerId},influencer_id.eq.${brandId})`
        )
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (activeEnquiry) setEnquiry(activeEnquiry);
      setEnquiryLoading(false);

      // Load forwarded messages OR pending messages sent by the current user
      const { data, error } = await supabase
        .from("messages")
        .select(
          "id, sender_id, content, created_at, sender_role, behalf_of_id, message_type, status"
        )
        .or(
          `and(sender_id.eq.${freelancerId},receiver_id.eq.${brandId}),` +
            `and(sender_id.eq.${brandId},receiver_id.eq.${freelancerId})`
        )
        .or(`status.eq.forwarded,sender_id.eq.${currentUser.id}`)
        .order("created_at", { ascending: true })
        .limit(100);

      if (error) {
        console.error("History load failed:", error.message);
      } else {
        setMessages(
          (data ?? [])
            .filter((row) => row.status === "forwarded" || (row.sender_id === currentUser.id && row.status === "pending"))
            .map((row) => ({
              id: row.id,
              senderId: row.sender_id,
              text: row.content,
              createdAt: new Date(row.created_at),
              storedRole: row.sender_role ?? "freelancer",
              behalfOfId: row.behalf_of_id ?? null,
              messageType: row.message_type ?? "regular",
              pending: row.status === "pending",
            }))
        );
      }
      setHistoryLoaded(true);
    };

    load();
  }, [isAttached, historyLoaded]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 144) + "px";
  }, [text]);

  // ── Send ──────────────────────────────────────────────────────────────────────
  const handleSend = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!canSend || sending) return;
      const content = text.trim();
      if (!content) return;

      setText("");
      if (textareaRef.current) textareaRef.current.style.height = "2.5rem";

      const isManager = senderRole === "manager";
      const effectiveSenderId =
        isManager && managedFreelancerId ? managedFreelancerId : currentUser.id;
      const storedRole: "brand" | "freelancer" | "business" = isManager
        ? "freelancer"
        : (senderRole as "brand" | "freelancer" | "business");
      const behalfOfId = isManager ? currentUser.id : null;

      if (isManager) {
        // ── Manager: send directly via Ably (already approved) ──────────────
        // No need for isAttached guard here since manager chat uses a different
        // UI — but guard anyway just in case.
        if (!isAttached) { setText(content); return; }

        setSending(true);
        try {
          await sendMessage({
            text: content,
            metadata: { storedRole, effectiveSenderId, behalfOfId },
          });

          const { error } = await supabase.from("messages").insert({
            sender_id: effectiveSenderId,
            receiver_id: partner.id,
            content,
            sender_role: storedRole,
            behalf_of_id: behalfOfId,
            status: "forwarded",
          });

          if (error) {
            console.error("Insert failed:", error.message);
            setText(content);
          }
        } catch (err) {
          console.error("Send failed:", err);
          setText(content);
        } finally {
          setSending(false);
        }
      } else {
        // ── Brand / Freelancer: route through manager intercept ──────────────
        // We do NOT need isAttached here — this goes to our API, not Ably.
        // Show an optimistic "pending" bubble so the sender knows it was sent.
        const tempId = `pending-${Date.now()}`;
        const optimistic: DisplayMessage = {
          id: tempId,
          senderId: currentUser.id,
          text: content,
          createdAt: new Date(),
          storedRole,
          behalfOfId: null,
          messageType: "regular",
          pending: true,   // renders with "awaiting approval" indicator
        };
        setMessages((prev) => [...prev, optimistic]);

        setSending(true);
        try {
          const res = await fetch("/api/chat/messages/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content,
              receiverId: partner.id,
              storedRole,
              effectiveSenderId,
              behalfOfId,
              roomName,
            }),
          });

          if (!res.ok) {
            const errText = await res.text();
            console.error("Send API failed:", errText);
            // Remove the optimistic bubble and restore text
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
            setText(content);
          } else {
            const resData = await res.json();
            if (resData.messageId) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempId ? { ...m, id: resData.messageId } : m
                )
              );
            }
          }
          // On success: keep the optimistic bubble. It will be replaced by
          // the real forwarded message when the manager approves (via Ably).
        } catch (err) {
          console.error("Send failed:", err);
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          setText(content);
        } finally {
          setSending(false);
        }
      }
    },
    [
      canSend,
      sending,
      text,
      isAttached,
      senderRole,
      managedFreelancerId,
      currentUser.id,
      partner.id,
      roomName,
      sendMessage,
      supabase,
    ]
  );

  const isMine = (m: DisplayMessage): boolean => {
    if (senderRole === "manager") {
      return (
        m.behalfOfId === currentUser.id || m.senderId === managedFreelancerId
      );
    }
    return m.senderId === currentUser.id;
  };

  const showManagerLabel = (m: DisplayMessage): boolean =>
    senderRole === "manager" && isMine(m) && !!m.behalfOfId;

  const statusColor =
    roomStatus === RoomStatus.Attached
      ? "bg-green-500"
      : roomStatus === RoomStatus.Attaching
      ? "bg-yellow-400 animate-pulse"
      : "bg-red-400 animate-pulse";

  // Send button is disabled only when text is empty or a send is in flight.
  // For brand/freelancer we do NOT require isAttached since we go via API.
  const canSubmit =
    !!text.trim() &&
    !sending &&
    (senderRole === "manager" ? isAttached : true);

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Header */}
      <div className="shrink-0 sticky top-0 z-10 p-4 border-b bg-card shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {showBackButton && (
              <Link
                href="/messages"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
            )}

            {senderRole === "manager" ? (
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2">
                  <div className="w-9 h-9 rounded-full border-2 border-background bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center text-xs font-bold text-teal-700 dark:text-teal-300 overflow-hidden">
                    {managedFreelancerData?.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={managedFreelancerData.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      managedFreelancerData?.full_name?.[0]?.toUpperCase() ?? "F"
                    )}
                  </div>
                  <div className="w-9 h-9 rounded-full border-2 border-background bg-primary/10 flex items-center justify-center text-xs font-bold text-primary overflow-hidden">
                    {partner.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={partner.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      partner.full_name?.[0]?.toUpperCase() ?? "B"
                    )}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    <span>{managedFreelancerData?.full_name ?? "Freelancer"}</span>
                    <span className="text-muted-foreground">↔</span>
                    <span className="text-primary">{partner.full_name}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    <ShieldCheck className="w-3 h-3 text-purple-500" />
                    <span className="text-[10px] text-purple-500 font-medium uppercase tracking-wide">
                      Supervising
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary overflow-hidden shrink-0">
                  {partner.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={partner.avatar_url} alt={partner.full_name} className="w-full h-full object-cover" />
                  ) : (
                    partner.full_name?.[0]?.toUpperCase() ?? "?"
                  )}
                </div>
                <div>
                  <p className="font-semibold text-sm leading-none">{partner.full_name}</p>
                  {partner.title && (
                    <p className="text-xs text-primary mt-0.5">{partner.title}</p>
                  )}
                  {senderRole === "freelancer" && (
                    <p className="text-xs text-muted-foreground mt-0.5">Brand</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {messages.length > 0 && (
              <Link href={`/messages/${partner.id}/deliverables${managedFreelancerId ? `?as=${managedFreelancerId}` : ''}`}>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 border-[#E8E5DF] text-xs font-bold text-[#0F0F0F] bg-white hover:bg-slate-50 rounded-xl flex items-center gap-1.5 shadow-2xs"
                >
                  <FileCheck className="w-3.5 h-3.5 text-amber-600" />
                  <span>Deliverables</span>
                </Button>
              </Link>
            )}
            <div className={`w-2.5 h-2.5 rounded-full ${statusColor}`} title={roomStatus} />
          </div>
        </div>

        {senderRole === "manager" && (
          <div className="mt-3 px-3 py-2 bg-purple-50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/30 rounded-lg flex items-start gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-purple-500 mt-0.5 shrink-0" />
            <p className="text-xs text-purple-700 dark:text-purple-300">
              Replying as{" "}
              <strong>{managedFreelancerData?.full_name ?? "the freelancer"}</strong>.
              The brand will not see your name.
            </p>
          </div>
        )}

        {!canSend && (
          <div className="mt-3 px-3 py-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 rounded-lg flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Your manager handles replies on your behalf. You can read this
              conversation but cannot send messages.
            </p>
          </div>
        )}
      </div>

      {/* Enquiry contract card */}
      {enquiry && (
        <div className="shrink-0 bg-amber-50/70 border-b border-amber-200/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
            <div className="text-xs">
              <span className="font-bold text-[#0F0F0F] block">Campaign Project Milestones</span>
              <div className="flex items-center gap-2 mt-0.5 font-medium">
                <span className="capitalize text-amber-700 bg-amber-100/60 px-2 py-0.5 rounded border border-amber-200 text-[10px] font-semibold">
                  Status: {enquiry.status}
                </span>
              </div>
            </div>
          </div>

          <div className="flex gap-2 shrink-0">
            {(senderRole === "freelancer" || senderRole === "manager") && (
              <>
                {enquiry.status === "pending" && (
                  <Button
                    size="sm"
                    className="h-8 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold"
                    onClick={() =>
                      handleUpdateEnquiryStatus("active", "⚡ Project Milestone Started — Work is now Active!")
                    }
                  >
                    Start Project Milestone
                  </Button>
                )}
                {enquiry.status === "active" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg text-[10px] border-[#0F0F0F] text-[#0F0F0F] bg-white hover:bg-slate-50 font-bold"
                    onClick={() =>
                      handleUpdateEnquiryStatus(
                        "active",
                        "🔔 Creator submitted milestone deliverable for review."
                      )
                    }
                  >
                    Submit Milestone for Review
                  </Button>
                )}
              </>
            )}

            {senderRole === "brand" && (
              <>
                {enquiry.status === "pending" && (
                  <Button
                    size="sm"
                    className="h-8 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold"
                    onClick={() =>
                      handleUpdateEnquiryStatus("active", "⚡ Campaign Milestone Activated!")
                    }
                  >
                    Activate Milestone
                  </Button>
                )}
                {enquiry.status === "active" && (
                  <Button
                    size="sm"
                    className="h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                    onClick={() =>
                      handleUpdateEnquiryStatus(
                        "completed",
                        "🎉 Project Milestone Approved & Completed!"
                      )
                    }
                  >
                    Mark Milestone Completed
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Message list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 dark:bg-transparent">
        {!isAttached && (
          <div className="flex justify-center">
            <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
              {roomStatus === RoomStatus.Failed
                ? "Connection failed — retrying..."
                : "Connecting..."}
            </span>
          </div>
        )}

        {isAttached && !historyLoaded && (
          <div className="flex justify-center">
            <span className="text-xs text-muted-foreground animate-pulse">
              Loading messages...
            </span>
          </div>
        )}

        {messages.map((m) => {
          if (m.messageType === "system") {
            return (
              <div key={m.id} className="flex justify-center my-3 w-full">
                <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200/50 px-4 py-2 rounded-xl shadow-sm flex items-center gap-2 max-w-[90%] text-center leading-relaxed">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 fill-amber-500/20" />
                  <span>{m.text}</span>
                </span>
              </div>
            );
          }

          const mine = isMine(m);
          return (
            <div
              key={m.id}
              className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
            >
              {showManagerLabel(m) && (
                <div className="flex items-center gap-1 mb-1 px-1">
                  <ShieldCheck className="w-3 h-3 text-purple-400" />
                  <span className="text-[10px] text-purple-500 font-medium">
                    Sent by you as freelancer
                  </span>
                </div>
              )}
              <div
                className={`px-4 py-2.5 rounded-2xl max-w-[75%] break-words shadow-sm ${
                  mine
                    ? "bg-primary text-primary-foreground rounded-br-sm"
                    : "bg-card border text-foreground rounded-bl-sm"
                }`}
              >
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.text}</p>
                <div className={`flex items-center gap-1 mt-1 ${mine ? "justify-end" : ""}`}>
                  <p className={`text-[10px] ${mine ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                    {m.createdAt.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={scrollRef} />
      </div>

      {/* Input */}
      {canSend ? (
        <form
          onSubmit={handleSend}
          className="shrink-0 p-4 border-t flex gap-2 bg-card items-end"
        >
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend(e as any);
              }
            }}
            placeholder={
              senderRole === "manager"
                ? `Reply as ${managedFreelancerData?.full_name ?? "freelancer"}…`
                : `Message ${partner.full_name}…`
            }
            // Only disable textarea for manager when Ably is disconnected.
            // Brand/freelancer go via API so always allow typing.
            disabled={senderRole === "manager" && !isAttached}
            autoComplete="off"
            rows={1}
            className="flex-1 resize-none rounded-md border border-input bg-background
              px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground
              focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring
              disabled:cursor-not-allowed disabled:opacity-50
              overflow-y-auto"
            style={{ minHeight: "2.5rem", maxHeight: "9rem" }}
          />
          <Button
            type="submit"
            disabled={!canSubmit}
            size="icon"
            className="shrink-0 mb-0.5"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      ) : (
        <div className="shrink-0 p-4 border-t bg-card flex items-center justify-center gap-2 text-muted-foreground">
          <Lock className="w-4 h-4" />
          <span className="text-sm">Read-only — your manager replies on your behalf</span>
        </div>
      )}
    </div>
  );
}


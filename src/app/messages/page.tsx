"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { MessageSquare } from "lucide-react";
import InlineChatPanel from "./_components/inline-chat-panel";

interface Conversation {
  partner: {
    id: string;
    full_name: string;
    avatar_url: string | null;
  };
  lastMessage: string;
  time: string;
}

export default function MessagesPage() {
  const supabase = createClient();
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Track which partner IDs have unread dots
  const [unreadPartners, setUnreadPartners] = useState<Set<string>>(new Set());

  // Keep ref so realtime callback always sees latest selectedPartnerId
  const selectedPartnerRef = useRef<string | null>(null);
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedPartnerRef.current = selectedPartnerId;
  }, [selectedPartnerId]);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      const { data: userRecord } = await supabase
        .from("users")
        .select("id, role")
        .eq("id", user.id)
        .maybeSingle();

      if (userRecord?.role === "manager") {
        router.push("/manager/dashboard");
        return;
      }

      setUserId(user.id);
      userIdRef.current = user.id;
      setUserRole(userRecord?.role ?? null);

      const { data: conversationsData, error: rpcError } = await supabase.rpc("get_conversations", {
        p_user_id: user.id,
      });

      interface GetConversationsResult {
        partner_id: string;
        last_message: string;
        last_message_time: string;
      }

      if (rpcError || !conversationsData || conversationsData.length === 0) {
        setLoading(false);
        return;
      }

      const partnerIds = (conversationsData as GetConversationsResult[]).map((c) => c.partner_id);

      const { data: userMatches } = await supabase
        .from("users")
        .select("id, full_name, avatar_url")
        .in("id", partnerIds);

      const partnerMap = new Map(userMatches?.map((u) => [u.id, u]) ?? []);

      const convos: Conversation[] = [];

      for (const row of conversationsData as GetConversationsResult[]) {
        const partner = partnerMap.get(row.partner_id);
        if (!partner) continue;

        convos.push({
          partner,
          lastMessage: row.last_message,
          time: new Date(row.last_message_time).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
        });
      }

      setConversations(convos);
      if (convos.length > 0 && window.innerWidth > 768) setSelectedPartnerId(convos[0].partner.id);
      setLoading(false);
    };

    load();
  }, []);

  // NOTE ON PORTAL ARCHITECTURE:
  // We maintain both an Ably client (scoped to the currently open chat room) and this Supabase
  // Realtime subscription. They serve genuinely different purposes that cannot be merged:
  // 1. The Ably WebSocket is localized only to the single active conversation room (roomName = freelancerId_brandId).
  // 2. This Supabase Realtime channel is globally filtered on `receiver_id = userId`. It listens across ALL possible
  //    rooms to dynamically update unread indicator dots and last message previews in the left-hand sidebar
  //    when other users message the current user, preventing missing notifications while in a different chat.
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`messages-unread-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `receiver_id=eq.${userId}`,
        },
        (payload) => {
          if (!payload.new) return;
          const msg = payload.new as { sender_id: string; receiver_id: string; content: string; status: string };
          
          // If message is not forwarded yet, recipient must not see it (neither sidebar preview nor notification dot)
          if (msg.status !== "forwarded") return;

          const senderId = msg.sender_id;

          // Only dot if this convo is NOT currently open
          if (selectedPartnerRef.current === senderId) return;

          setUnreadPartners((prev) => new Set(prev).add(senderId));

          // Also prepend/update conversation list with new last message
          setConversations((prev) => {
            const existing = prev.find((c) => c.partner.id === senderId);
            if (!existing) return prev;
            const updated = {
              ...existing,
              lastMessage: msg.content,
              time: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
            };
            return [updated, ...prev.filter((c) => c.partner.id !== senderId)];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const handleSelectPartner = (partnerId: string) => {
    setSelectedPartnerId(partnerId);
    // Clear dot for this convo
    setUnreadPartners((prev) => {
      const next = new Set(prev);
      next.delete(partnerId);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden bg-background">
      {/* Left panel */}
      <div className={`w-full md:w-80 shrink-0 border-r flex-col bg-card ${selectedPartnerId ? "hidden md:flex" : "flex"}`}>
        <div className="p-4 border-b shrink-0">
          <h1 className="text-lg font-bold">Messages</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {conversations.length} conversation{conversations.length !== 1 ? "s" : ""}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 p-8 text-center">
              <MessageSquare className="w-8 h-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No conversations yet. Start one from Discover.
              </p>
            </div>
          ) : (
            conversations.map((chat) => {
              const isSelected = selectedPartnerId === chat.partner.id;
              const hasUnread = unreadPartners.has(chat.partner.id);

              return (
                <button
                  key={chat.partner.id}
                  onClick={() => handleSelectPartner(chat.partner.id)}
                  className={`w-full text-left p-4 flex items-center gap-3 border-b
                    transition-colors hover:bg-muted/50
                    ${isSelected ? "bg-primary/5 border-l-2 border-l-primary" : ""}`}
                >
                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary overflow-hidden">
                      {chat.partner.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={chat.partner.avatar_url}
                          alt={chat.partner.full_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        chat.partner.full_name?.[0]?.toUpperCase() ?? "?"
                      )}
                    </div>
                    {/* Unread dot on avatar */}
                    {hasUnread && (
                      <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-red-500 border-2 border-card animate-pulse" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-0.5">
                      <p className={`text-sm font-semibold truncate ${isSelected ? "text-primary" : ""} ${hasUnread ? "text-foreground" : ""}`}>
                        {chat.partner.full_name}
                      </p>
                      <span className="text-[10px] text-muted-foreground shrink-0 ml-1">
                        {chat.time}
                      </span>
                    </div>
                    <p className={`text-xs truncate ${hasUnread ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                      {chat.lastMessage}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right panel */}
      <div className={`flex-1 overflow-hidden ${!selectedPartnerId ? "hidden md:flex" : "flex flex-col"}`}>
        {selectedPartnerId && userId && userRole ? (
          <>
  <div className="md:hidden flex items-center gap-2 px-4 py-3 border-b bg-card shrink-0">
    <button
      onClick={() => setSelectedPartnerId(null)}
      className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
    >
      Back
    </button>
  </div>
  <InlineChatPanel
    key={selectedPartnerId}
    partnerId={selectedPartnerId}
    currentUserId={userId}
    currentUserRole={userRole ?? "brand"}
  />
</>
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
            <MessageSquare className="w-10 h-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Select a conversation to start chatting
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
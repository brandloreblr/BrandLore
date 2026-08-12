"use client";

import * as Ably from "ably";
import { ChatClient } from "@ably/chat";
import { ChatClientProvider } from "@ably/chat/react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

import { getConversationId } from "@/lib/conversation";

// Module-level singleton — survives route changes, never recreated
// as long as the tab is open. Fixes reconnect lag on conversation switch.
let _realtimeInstance: Ably.Realtime | null = null;
let _chatClientInstance: ChatClient | null = null;
let _currentUserId: string | null = null;

function getOrCreateChatClient(userId: string): ChatClient {
  if (_chatClientInstance && _currentUserId === userId) {
    return _chatClientInstance;
  }
  // Close old instance if user changed
  if (_realtimeInstance) {
    _realtimeInstance.close();
    _realtimeInstance = null;
    _chatClientInstance = null;
  }
  _currentUserId = userId;
  _realtimeInstance = new Ably.Realtime({
    authCallback: async (data, callback) => {
      try {
        let roomName: string | null = null;
        let partnerId: string | null = null;

        if (typeof window !== "undefined") {
          const pathname = window.location.pathname;
          const searchParams = new URLSearchParams(window.location.search);

          if (searchParams.get("partnerId")) {
            partnerId = searchParams.get("partnerId");
          } else if (searchParams.get("otherUserId")) {
            partnerId = searchParams.get("otherUserId");
          }

          if (searchParams.get("roomName")) {
            roomName = searchParams.get("roomName");
          } else if (searchParams.get("conversationId")) {
            roomName = searchParams.get("conversationId");
          } else if (pathname.startsWith("/messages/")) {
            const parts = pathname.split("/").filter(Boolean);
            if (parts.length >= 2) {
              const pId = parts[1];
              partnerId = partnerId || pId;
              const asFreelancerId = searchParams.get("as");
              const userA = asFreelancerId || _currentUserId;
              if (userA && pId) {
                roomName = getConversationId(userA, pId);
              }
            }
          } else if (pathname.includes("/chat/")) {
            const parts = pathname.split("/").filter(Boolean);
            const chatIdx = parts.indexOf("chat");
            if (chatIdx > 0 && parts.length > chatIdx + 1) {
              const talentId = parts[chatIdx - 1];
              const brandId = parts[chatIdx + 1];
              if (talentId && brandId) {
                roomName = getConversationId(talentId, brandId);
                partnerId = partnerId || (_currentUserId === brandId ? talentId : brandId);
              }
            }
          }
        }

        let url = "/api/chat/auth";
        const queryParts: string[] = [];

        if (roomName) queryParts.push(`roomName=${encodeURIComponent(roomName)}`);
        if (partnerId) queryParts.push(`partnerId=${encodeURIComponent(partnerId)}`);

        if (queryParts.length > 0) {
          url += `?${queryParts.join("&")}`;
        }

        const res = await fetch(url, {
          method: "GET",
          headers: { "Cache-Control": "no-cache" },
        });

        if (!res.ok) {
          const errText = await res.text();
          callback(`Auth failed (${res.status}): ${errText}`, null);
          return;
        }

        const tokenData = await res.json();
        callback(null, tokenData);
      } catch (err: any) {
        callback(err?.message || String(err), null);
      }
    },
    clientId: userId,
    autoConnect: true,
  });

  _chatClientInstance = new ChatClient(_realtimeInstance);
  return _chatClientInstance;
}

let _lastAuthorizedRoom: string | null = null;

export async function ensureRoomAuthorization(roomName: string): Promise<void> {
  if (!_realtimeInstance) return;
  if (_lastAuthorizedRoom === roomName) return;

  try {
    await _realtimeInstance.auth.authorize();
    _lastAuthorizedRoom = roomName;
  } catch (err) {
    console.error("[Ably] Room re-authorization failed:", err);
  }
}

// Exposes the same underlying Ably.Realtime connection the ChatClient is
// built on, so other components (e.g. chat-client.tsx's raw-channel
// listener for the manager-forward flow) can subscribe to additional raw
// channels on the SAME connection instead of opening a second one. This is
// the one addition made for the duplicate-connection fix — no other logic
// in this file changed.
export function getSharedAblyRealtime(): Ably.Realtime | null {
  return _realtimeInstance;
}

export function AblyChatProvider({ children }: { children: React.ReactNode }) {
  const [chatClient, setChatClient] = useState<ChatClient | null>(null);

  useEffect(() => {
    const init = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setChatClient(getOrCreateChatClient(user.id));
    };
    init();
  }, []);

  if (!chatClient) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <ChatClientProvider client={chatClient}>
      {children}
    </ChatClientProvider>
  );
}
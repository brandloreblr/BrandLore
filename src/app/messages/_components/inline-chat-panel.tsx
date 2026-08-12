"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getConversationId } from "@/lib/conversation";
import AblyChatClient from "../[id]/chat-client";

interface Props {
  partnerId: string;
  currentUserId: string;
  currentUserRole: string;
}

interface UserProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  role?: string;
  title?: string;
  skills?: string[];
}

export default function InlineChatPanel({
  partnerId,
  currentUserId,
  currentUserRole,
}: Props) {
  const [ready, setReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [partner, setPartner] = useState<UserProfile | null>(null);
  const [roomName, setRoomName] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      setReady(false);

      const isBrand = ["brand", "business"].includes(currentUserRole);
      const freelancerId = isBrand ? partnerId : currentUserId;
      const brandId = isBrand ? currentUserId : partnerId;
      const room = getConversationId(freelancerId, brandId);

      const [cuResult, puResult, ppResult] = await Promise.all([
        supabase
          .from("users")
          .select("id, full_name, avatar_url, role")
          .eq("id", currentUserId)
          .maybeSingle(),
        supabase
          .from("users")
          .select("id, full_name, avatar_url, role")
          .eq("id", partnerId)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("title, skills")
          .eq("user_id", partnerId)
          .maybeSingle(),
        fetch(`/api/chat/auth?roomName=${room}`)
      ]);

      const cu = cuResult.data;
      const pu = puResult.data;
      const pp = ppResult.data;

      if (!cu || !pu) return;

      setCurrentUser({
        id: cu.id,
        full_name: cu.full_name ?? "You",
        avatar_url: cu.avatar_url ?? null,
        role: cu.role,
      });

      setPartner({
        id: pu.id,
        full_name: pu.full_name ?? "Unknown",
        avatar_url: pu.avatar_url ?? null,
        role: pu.role,
        title: pp?.title ?? undefined,
        skills: pp?.skills ?? [],
      });

      setRoomName(room);
      setReady(true);
    };

    load();
  }, [partnerId, currentUserId, currentUserRole]);

  if (!ready || !currentUser || !partner || !roomName) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const senderRole: "brand" | "freelancer" =
    ["brand", "business"].includes(currentUserRole) ? "brand" : "freelancer";

  return (
    <AblyChatClient
      currentUser={currentUser}
      partner={partner}
      senderRole={senderRole}
      canSend={true}
      managedFreelancerId={null}
      managedFreelancerData={null}
      roomName={roomName}
      showBackButton={false}
    />
  );
}
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getConversationId } from "@/lib/conversation";
import AblyChatClient from "./chat-client";
import ChatLayout from "../layout";
import Link from "next/link";

export default async function ChatRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ as?: string }>;
}) {
  const { id: partnerId } = await params;
  console.log("[ChatRoomPage] partnerId:", partnerId);
  const { as: asFreelancerId } = await searchParams;
  console.log("[ChatRoomPage] asFreelancerId:", asFreelancerId);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: currentUserRecord } = await supabase
    .from("users")
    .select("id, role, full_name, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (!currentUserRecord) redirect("/login");

  const role = currentUserRecord.role;

  const { data: partnerRecord } = await supabase
    .from("users")
    .select("id, role, full_name, avatar_url")
    .eq("id", partnerId)
    .maybeSingle();

  if (!partnerRecord) return notFound();

  const { data: partnerProfile } = await supabase
    .from("profiles")
    .select("title, skills, bio, experience_years")
    .eq("user_id", partnerId)
    .maybeSingle();

  const partner = {
    id: partnerRecord.id,
    full_name: partnerRecord.full_name ?? "Unknown",
    avatar_url: partnerRecord.avatar_url ?? undefined,
    role: partnerRecord.role,
    title: partnerProfile?.title ?? undefined,
    skills: partnerProfile?.skills ?? [],
  };

  const currentUser = {
    id: currentUserRecord.id,
    full_name: currentUserRecord.full_name ?? "You",
    avatar_url: currentUserRecord.avatar_url ?? undefined,
    role,
  };

  let senderRole: "brand" | "freelancer" | "manager" =
    role as "brand" | "freelancer" | "manager";
  let managedFreelancerId: string | null = null;
  let managedFreelancerData: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    title?: string;
    skills?: string[];
  } | null = null;

  if (role === "manager") {
    // Priority 1: explicit ?as=freelancerId passed from dashboard link
    if (asFreelancerId) {
      managedFreelancerId = asFreelancerId;
    } else {
      // Priority 2: scan existing messages to find freelancer in this convo
      const { data: convoMsgs } = await supabase
        .from("messages")
        .select("sender_id, receiver_id")
        .or(`sender_id.eq.${partnerId},receiver_id.eq.${partnerId}`)
        .limit(30);

      const candidateIds = Array.from(
        new Set(
          (convoMsgs ?? []).flatMap((m) => [m.sender_id, m.receiver_id])
        )
      ).filter((id) => id !== partnerId && id !== user.id);

      if (candidateIds.length > 0) {
        const { data: freelancerUser } = await supabase
          .from("users")
          .select("id, full_name, avatar_url")
          .in("id", candidateIds)
          .eq("role", "freelancer")
          .limit(1)
          .maybeSingle();

        if (freelancerUser) {
          managedFreelancerId = freelancerUser.id;
        }
      }
    }

    // Guard: cannot compute correct room without freelancer ID
    if (!managedFreelancerId) {
      console.error(
        `[Page] Manager missing freelancer context. partnerId=${partnerId}`
      );
      return (
        <div className="flex items-center justify-center min-h-screen bg-background">
          <div className="text-center p-8 max-w-sm">
            <p className="font-semibold mb-2">Missing context</p>
            <p className="text-sm text-muted-foreground mb-4">
              Open this conversation from the freelancer dashboard so the
              correct room can be identified.
            </p>
            <Link
              href="/manager/marketplace"
              className="text-xs text-primary hover:underline"
            >
              Back to marketplace
            </Link>
          </div>
        </div>
      );
    }

    // Resolve freelancer display data
    const { data: flUser } = await supabase
      .from("users")
      .select("id, full_name, avatar_url")
      .eq("id", managedFreelancerId)
      .maybeSingle();

    const { data: flProfile } = await supabase
      .from("profiles")
      .select("title, skills")
      .eq("user_id", managedFreelancerId)
      .maybeSingle();

    managedFreelancerData = {
      id: managedFreelancerId,
      full_name: flUser?.full_name ?? "Freelancer",
      avatar_url: flUser?.avatar_url ?? null,
      title: flProfile?.title ?? undefined,
      skills: flProfile?.skills ?? [],
    };
  } else {
    const isBrand = ["brand", "business"].includes(role);
    senderRole = isBrand ? "brand" : "freelancer";
  }

  // Room name — always sorted(freelancerId, brandId)
  // Manager MUST use managedFreelancerId — never their own ID
  const participantA = managedFreelancerId ?? currentUser.id;
  const roomName = getConversationId(participantA, partnerId);

  console.log(
    `[Page] role=${role} roomName=${roomName} managedFreelancerId=${managedFreelancerId} partnerId=${partnerId}`
  );
  console.log("[Page Debug]", { roomName, senderRole, currentUserId: currentUser.id });

  return (
    <ChatLayout roomName={roomName} isManager={role === "manager"}>
      <div className="flex flex-col h-full max-w-5xl mx-auto border-x bg-background">
        <AblyChatClient
          currentUser={currentUser}
          partner={partner}
          senderRole={senderRole}
          managedFreelancerId={managedFreelancerId}
          managedFreelancerData={managedFreelancerData}
          roomName={roomName}
        />
      </div>
    </ChatLayout>
  );
}
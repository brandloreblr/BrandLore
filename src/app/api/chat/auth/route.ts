import * as Ably from "ably";
import { createClient } from "@/lib/supabase/server";
import { NextResponse, NextRequest } from "next/server";
import { getConversationId } from "@/lib/conversation";

// Ably authentication route for real-time messaging
export const dynamic = "force-dynamic";
export const revalidate = 0;

const TOKEN_TTL_MS = 5 * 60 * 1000; // 5 minutes

const ROOM_OPS: Ably.CapabilityOp[] = ["publish", "subscribe", "presence", "history"];
const READONLY_OPS: Ably.CapabilityOp[] = ["subscribe"];

export async function GET(req: NextRequest) {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requestedConvoId =
    req.nextUrl.searchParams.get("conversationId") ||
    req.nextUrl.searchParams.get("roomName");

  try {
    // 1. Fetch manager record to get manager.id if authenticated user is a manager
    const { data: managerRow } = await supabase
      .from("managers")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    const managerId = managerRow?.id || null;
    const isManagerUser = !!managerId;

    const capability: Record<string, Ably.CapabilityOp[]> = {};

    // 2. Fetch user's direct messages participant conversations
    const { data: convRows } = await supabase
      .from("messages")
      .select("sender_id, receiver_id")
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);

    const authorizedConvoIds = new Set<string>();

    (convRows ?? []).forEach((row) => {
      const partnerId = row.sender_id === user.id ? row.receiver_id : row.sender_id;
      if (partnerId) {
        authorizedConvoIds.add(getConversationId(user.id, partnerId));
      }
    });

    // 3. If user is a manager, grant capability ONLY on their own queue channels and supervised convos
    if (isManagerUser && managerId) {
      // Grant capability for their own queue channels ONLY: manager:{managerId}:queue:*
      capability[`manager:${managerId}:queue:*`] = [...ROOM_OPS];

      const { data: managedFreelancers } = await supabase
        .from("freelancer_managers")
        .select("freelancer_id")
        .eq("manager_id", managerId);

      const { data: managedInfluencers } = await supabase
        .from("influencer_managers")
        .select("influencer_id")
        .or(`manager_id.eq.${managerId},manager_id.eq.${user.id}`);

      const managedUserIds = new Set<string>();
      (managedFreelancers ?? []).forEach((fm) => managedUserIds.add(fm.freelancer_id));
      (managedInfluencers ?? []).forEach((im) => managedUserIds.add(im.influencer_id));

      if (managedUserIds.size > 0) {
        const managedIdArray = Array.from(managedUserIds);
        const { data: managedMsgs } = await supabase
          .from("messages")
          .select("sender_id, receiver_id")
          .or(`sender_id.in.(${managedIdArray.join(",")}),receiver_id.in.(${managedIdArray.join(",")})`);

        (managedMsgs ?? []).forEach((row) => {
          authorizedConvoIds.add(getConversationId(row.sender_id, row.receiver_id));
        });
      }
    }

    // Helper to add chat room capabilities for specific convoId (NO queue capabilities for freelancers/brands)
    const addChatRoomCapability = (convoId: string) => {
      capability[convoId] = [...ROOM_OPS];
      capability[`${convoId}::*`] = [...ROOM_OPS];
      capability[`room:${convoId}`] = [...ROOM_OPS];

      if (isManagerUser && managerId) {
        capability[`manager:${managerId}:queue:${convoId}`] = [...ROOM_OPS];
      }
    };

    // If specific requested conversation or deal channel
    if (requestedConvoId) {
      if (requestedConvoId.startsWith("deal:")) {
        const parts = requestedConvoId.split(":");
        if (parts.length >= 3) {
          const dealType = parts[1];
          const dealId = parts[2];
          capability[`deal:${dealType}:${dealId}:updates`] = [...READONLY_OPS];
          capability[`deal:${dealType}:${dealId}`] = [...READONLY_OPS];
        }
      } else {
        const cleanConvoId = requestedConvoId.replace(/^room:/, "");
        addChatRoomCapability(cleanConvoId);
      }
    }

    // Grant chat room capabilities for all authorized conversations
    authorizedConvoIds.forEach((convoId) => {
      addChatRoomCapability(convoId);
    });

    // Deal update channels
    if (isManagerUser) {
      capability["deal:*"] = [...READONLY_OPS];
    } else {
      // Add user accessible deals
      const { data: userEnquiries } = await supabase
        .from("influencer_enquiries")
        .select("id, brand_id, influencer_id, influencer_profiles!inner(user_id)");

      (userEnquiries ?? []).forEach((e: any) => {
        const brandUserId = e.brand_id;
        const talentUserId = Array.isArray(e.influencer_profiles)
          ? e.influencer_profiles[0]?.user_id
          : e.influencer_profiles?.user_id;

        if (brandUserId === user.id || talentUserId === user.id) {
          capability[`deal:influencer_enquiry:${e.id}:updates`] = [...READONLY_OPS];
        }
      });

      const { data: userCampaignApps } = await supabase
        .from("campaign_applications")
        .select("id, freelancer_id, campaigns!inner(brand_id)");

      (userCampaignApps ?? []).forEach((app: any) => {
        const brandUserId = Array.isArray(app.campaigns)
          ? app.campaigns[0]?.brand_id
          : app.campaigns?.brand_id;
        const talentUserId = app.freelancer_id;

        if (brandUserId === user.id || talentUserId === user.id) {
          capability[`deal:campaign_application:${app.id}:updates`] = [...READONLY_OPS];
        }
      });
    }

    const rest = new Ably.Rest(process.env.ABLY_API_KEY!);
    const tokenRequest = await rest.auth.createTokenRequest({
      clientId: user.id,
      capability,
      ttl: TOKEN_TTL_MS,
    });

    return NextResponse.json(tokenRequest, {
      headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
    });
  } catch (err) {
    console.error("[Ably Auth] failed:", err);
    return NextResponse.json({ error: "Token generation failed" }, { status: 500 });
  }
}
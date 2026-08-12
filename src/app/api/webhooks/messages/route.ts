import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import * as Ably from "ably";
import { getConversationId } from "@/lib/conversation";

/**
 * Webhook handler triggered by Supabase Database Webhook on messages AFTER INSERT
 * whenever status = 'pending'.
 * Partitions manager notifications to scoped manager:{manager_id}:queue channels.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const record = body.record || (body.type === "INSERT" ? body.record : body);

    if (!record || record.status !== "pending") {
      return NextResponse.json({ ignored: true });
    }

    const { id, sender_id, receiver_id, sender_role, content, created_at } = record;
    if (!sender_id || !receiver_id) {
      return NextResponse.json({ error: "Missing sender_id or receiver_id" }, { status: 400 });
    }

    const computedRoomName = getConversationId(sender_id, receiver_id);
    const supabase = await createClient();

    // 1. Fetch assigned managers from freelancer_managers & influencer_managers mapping
    const [{ data: freelancerMgrs }, { data: influencerMgrs }] = await Promise.all([
      supabase
        .from("freelancer_managers")
        .select("manager_id, managers!inner(user_id)")
        .or(`freelancer_id.eq.${sender_id},freelancer_id.eq.${receiver_id}`),
      supabase
        .from("influencer_managers")
        .select("manager_id")
        .or(`influencer_id.eq.${sender_id},influencer_id.eq.${receiver_id}`),
    ]);

    const targetManagerUserIds = new Set<string>();

    (freelancerMgrs ?? []).forEach((fm: any) => {
      const mUser = Array.isArray(fm.managers) ? fm.managers[0]?.user_id : fm.managers?.user_id;
      if (mUser) targetManagerUserIds.add(mUser);
    });

    (influencerMgrs ?? []).forEach((im: any) => {
      if (im.manager_id) targetManagerUserIds.add(im.manager_id);
    });

    // Fallback: If no direct assignment row found, fetch all manager user_ids
    if (targetManagerUserIds.size === 0) {
      const { data: allManagers } = await supabase
        .from("managers")
        .select("user_id");

      (allManagers ?? []).forEach((m) => {
        if (m.user_id) targetManagerUserIds.add(m.user_id);
      });
    }

    const rest = new Ably.Rest(process.env.ABLY_API_KEY!);
    const payload = {
      messageId: id,
      senderId: sender_id,
      senderRole: sender_role,
      receiverId: receiver_id,
      content,
      roomName: computedRoomName,
      createdAt: created_at,
    };

    // 2. Publish to partitioned manager:{manager_id}:queue channels
    const targetIdsArray = Array.from(targetManagerUserIds);
    await Promise.all(
      targetIdsArray.flatMap((mgrUserId) => [
        rest.channels.get(`manager:${mgrUserId}:queue`).publish("new-message", payload),
        rest.channels.get(`manager:${mgrUserId}:queue:${computedRoomName}`).publish("new-message", payload),
      ])
    );

    return NextResponse.json({
      success: true,
      roomName: computedRoomName,
      notifiedManagersCount: targetIdsArray.length,
    });
  } catch (err: any) {
    console.error("[Webhook Error] Failed to publish manager queue notification:", err);
    return NextResponse.json({ error: err.message || "Webhook processing failed" }, { status: 500 });
  }
}

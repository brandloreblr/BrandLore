import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import * as Ably from "ably";
import { getConversationId } from "@/lib/conversation";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Verify manager role
  const { data: me } = await supabase.from("users").select("role").eq("id", user.id).single();
  if (me?.role !== "manager") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { content, receiverId, senderId, senderRole, roomName } = await req.json();

  // Save reply directly as forwarded (since it's manager-approved/created)
  const { data: message, error: insertError } = await supabase
    .from("messages")
    .insert({
      sender_id: senderId,
      receiver_id: receiverId,
      content,
      sender_role: senderRole,
      behalf_of_id: user.id,
      status: "forwarded",
    })
    .select()
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // Publish directly to the Ably room — recipient sees it in real-time
  const rest = new Ably.Rest(process.env.ABLY_API_KEY!);
  const convoId = roomName || getConversationId(senderId, receiverId);
  const channelName = `${convoId}::$chat`;

  const payload = {
    id: message.id,
    clientId: senderId,
    data: {
      text: content,
    },
    metadata: {
      storedRole: senderRole,
      effectiveSenderId: senderId,
      behalfOfId: user.id,
      databaseId: message.id,
    },
    headers: {},
    createdAt: Date.now(),
  };

  await rest.channels.get(channelName).publish("message.created", payload);

  return NextResponse.json({ success: true, messageId: message.id });
}

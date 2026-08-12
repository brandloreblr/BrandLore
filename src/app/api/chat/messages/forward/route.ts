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

  const { messageId, editedContent, adminNote, action, roomName } = await req.json();
  if (!messageId) {
    return NextResponse.json({ error: "Missing messageId" }, { status: 400 });
  }

  // Handle Reject action with Optimistic Locking (WHERE id = messageId AND status = 'pending')
  if (action === "reject") {
    const { data: rejectedMsg, error: rejectError } = await supabase
      .from("messages")
      .update({ status: "rejected", admin_note: adminNote ?? null })
      .eq("id", messageId)
      .eq("status", "pending")
      .select()
      .maybeSingle();

    if (rejectError) {
      return NextResponse.json({ error: rejectError.message }, { status: 500 });
    }

    if (!rejectedMsg) {
      return NextResponse.json(
        {
          success: false,
          alreadyProcessed: true,
          message: "Message has already been processed by another manager.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ success: true, status: "rejected" });
  }

  // Handle Forward action with Optimistic Locking (WHERE id = messageId AND status = 'pending')
  const { data: msg, error: selectError } = await supabase
    .from("messages")
    .select("*")
    .eq("id", messageId)
    .single();

  if (selectError || !msg) {
    return NextResponse.json({ error: selectError?.message || "Message not found" }, { status: 404 });
  }

  const finalContent = editedContent ?? msg.content;
  const wasEdited = editedContent && editedContent !== msg.content;

  // Optimistic lock update
  const { data: updatedMsg, error: updateError } = await supabase
    .from("messages")
    .update({
      status: "forwarded",
      content: finalContent,
      original_content: wasEdited ? msg.content : null,
      admin_note: adminNote ?? null,
    })
    .eq("id", messageId)
    .eq("status", "pending")
    .select()
    .maybeSingle();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  if (!updatedMsg) {
    return NextResponse.json(
      {
        success: false,
        alreadyProcessed: true,
        message: "Message has already been processed by another manager.",
      },
      { status: 409 }
    );
  }

  // Only the winning manager broadcasts to Ably chat room
  const isBrandSender = msg.sender_role === "brand" || msg.sender_role === "business";
  const freelancerId = isBrandSender ? msg.receiver_id : msg.sender_id;
  const brandId = isBrandSender ? msg.sender_id : msg.receiver_id;

  const roomName_computed = roomName || getConversationId(freelancerId, brandId);
  const channelName = `room:${roomName_computed}`;

  const rest = new Ably.Rest(process.env.ABLY_API_KEY!);

  const payload = {
    text: finalContent,
    metadata: {
      storedRole: msg.sender_role,
      effectiveSenderId: msg.sender_id,
      behalfOfId: msg.behalf_of_id ?? null,
      databaseId: msg.id,
    },
  };
  await rest.channels.get(channelName).publish("message.created", payload);

  return NextResponse.json({ success: true, status: "forwarded" });
}
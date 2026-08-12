import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (!user || error) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { content, receiverId } = await req.json();

  if (!content || typeof content !== "string" || !receiverId) {
    return NextResponse.json({ error: "Missing content or receiverId" }, { status: 400 });
  }

  // Derive the sender's identity and role from the authenticated session —
  // never trust these from the request body.
  const { data: senderRecord, error: senderLookupError } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (senderLookupError || !senderRecord) {
    return NextResponse.json({ error: "Could not verify sender" }, { status: 403 });
  }

  const effectiveSenderId = user.id;
  const storedRole = senderRecord.role === "business" ? "brand" : senderRecord.role;

  // Single source of truth: Save message with status: 'pending'.
  // Dual-write race condition eliminated. Manager queue push notifications are reliably
  // triggered via Postgres AFTER INSERT trigger / Supabase Database Webhook on pending status.
  const { data: message, error: insertError } = await supabase
    .from("messages")
    .insert({
      sender_id: effectiveSenderId,
      receiver_id: receiverId,
      content,
      sender_role: storedRole,
      behalf_of_id: null,
      status: "pending",
    })
    .select()
    .single();

  if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });

  return NextResponse.json({ success: true, messageId: message.id });
}
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { detectExternalContact } from "@/lib/moderation/contact-filter";
import * as Ably from "ably";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (!user || authError) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: deliverableId } = await params;

  // Fetch comments with author details
  const { data: comments, error } = await supabase
    .from("deliverable_comments")
    .select(`
      id,
      deliverable_id,
      author_id,
      body,
      created_at,
      users (
        full_name,
        avatar_url,
        role
      )
    `)
    .eq("deliverable_id", deliverableId)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Fetch pending moderation flags for this deliverable to filter un-cleared comments
  const { data: pendingFlags } = await supabase
    .from("moderation_flags")
    .select("flagged_text")
    .eq("deliverable_id", deliverableId)
    .eq("status", "pending_review");

  const pendingTexts = new Set((pendingFlags ?? []).map((f) => f.flagged_text));

  // Filter out comments from non-authors if comment is pending moderation review
  const filteredComments = (comments ?? []).filter((c) => {
    if (c.author_id === user.id) return true; // Author can see their own comment
    if (pendingTexts.has(c.body)) return false; // Hide un-cleared flagged comments from counterparty
    return true;
  });

  return NextResponse.json({ success: true, comments: filteredComments });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (!user || authError) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: deliverableId } = await params;
  const body = await req.json().catch(() => ({}));
  const commentText = (body.body || "").trim();

  if (!commentText) {
    return NextResponse.json({ error: "Comment body is required" }, { status: 400 });
  }

  // 1. Fetch deliverable to verify access and obtain deal context for Ably publish
  const { data: deliverable, error: delivErr } = await supabase
    .from("deliverables")
    .select("id, deal_type, deal_id, submitted_by")
    .eq("id", deliverableId)
    .single();

  if (delivErr || !deliverable) {
    return NextResponse.json({ error: "Deliverable not found" }, { status: 404 });
  }

  // 2. Scan comment text through contact-info moderation filter
  const filterResult = detectExternalContact(commentText);

  if (filterResult.flagged && filterResult.reason) {
    await supabase.from("moderation_flags").insert({
      deliverable_id: deliverableId,
      flagged_text: filterResult.snippet || commentText,
      reason: filterResult.reason,
      status: "pending_review"
    });
  }

  // 3. Insert comment record
  const { data: comment, error: insertError } = await supabase
    .from("deliverable_comments")
    .insert({
      deliverable_id: deliverableId,
      author_id: user.id,
      body: commentText
    })
    .select(`
      id,
      deliverable_id,
      author_id,
      body,
      created_at,
      users (
        full_name,
        avatar_url,
        role
      )
    `)
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // 4. Publish real-time event on deal updates channel via Ably
  try {
    if (process.env.ABLY_API_KEY) {
      const rest = new Ably.Rest(process.env.ABLY_API_KEY);
      const channel = rest.channels.get(`deal:${deliverable.deal_type}:${deliverable.deal_id}:updates`);
      await channel.publish("comment_created", {
        type: "comment_created",
        dealId: deliverable.deal_id,
        deliverableId,
        commentId: comment.id
      });
    }
  } catch (ablyErr) {
    console.error("[Ably Publish Error]:", ablyErr);
  }

  return NextResponse.json({
    success: true,
    comment,
    flagged: filterResult.flagged,
    moderationReason: filterResult.reason || null
  }, { status: 201 });
}

import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { detectExternalContact } from "@/lib/moderation/contact-filter";
import * as Ably from "ably";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (!user || authError) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Missing deliverable ID" }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const { action, feedback_text, brand_feedback } = body;

  const rawFeedback = (feedback_text || brand_feedback || "").trim();

  // Validate action
  if (!action || !["approve", "request_changes"].includes(action)) {
    return NextResponse.json(
      { error: "Invalid action. Must be 'approve' or 'request_changes'" },
      { status: 400 }
    );
  }

  const newStatus = action === "approve" ? "approved" : "changes_requested";

  // 1. Fetch the deliverable to verify existence and deal ownership
  const { data: deliverable, error: fetchError } = await supabase
    .from("deliverables")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchError || !deliverable) {
    return NextResponse.json({ error: "Deliverable not found" }, { status: 404 });
  }

  // 2. Verify the authenticated user is the brand on this deal
  let isBrand = false;

  if (deliverable.deal_type === "campaign_application") {
    const { data: app, error: appError } = await supabase
      .from("campaign_applications")
      .select("campaign_id, campaigns!inner(brand_id)")
      .eq("id", deliverable.deal_id)
      .single();

    if (!appError && app) {
      const campaign = Array.isArray(app.campaigns) ? app.campaigns[0] : app.campaigns;
      if (campaign && campaign.brand_id === user.id) {
        isBrand = true;
      }
    }
  } else if (deliverable.deal_type === "influencer_enquiry") {
    const { data: enquiry, error: enquiryError } = await supabase
      .from("influencer_enquiries")
      .select("brand_id")
      .eq("id", deliverable.deal_id)
      .single();

    if (!enquiryError && enquiry && enquiry.brand_id === user.id) {
      isBrand = true;
    }
  }

  if (!isBrand) {
    return NextResponse.json(
      { error: "Only the brand on this deal can review deliverables" },
      { status: 403 }
    );
  }

  // 3. Scan feedback_text using contact-info filter utility
  let filterResult: ReturnType<typeof detectExternalContact> = { flagged: false };
  if (rawFeedback) {
    filterResult = detectExternalContact(rawFeedback);

    if (filterResult.flagged && filterResult.reason) {
      await supabase.from("moderation_flags").insert({
        deliverable_id: id,
        flagged_text: filterResult.snippet || rawFeedback,
        reason: filterResult.reason,
        status: "pending_review"
      });
    }

    // Insert feedback into deliverable_comments thread so the thread is the single source of truth
    await supabase.from("deliverable_comments").insert({
      deliverable_id: id,
      author_id: user.id,
      body: rawFeedback
    });
  }

  // 4. Update deliverable status and brand_feedback
  const { data: updatedDeliverable, error: updateError } = await supabase
    .from("deliverables")
    .update({
      status: newStatus,
      brand_feedback: rawFeedback || null
    })
    .eq("id", id)
    .select()
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  // 5. If approved and linked to a milestone, update milestone status to 'approved'
  let milestoneUpdated = false;
  if (action === "approve" && deliverable.milestone_id) {
    const { error: milestoneErr } = await supabase
      .from("milestones")
      .update({ status: "approved" })
      .eq("id", deliverable.milestone_id);

    if (!milestoneErr) {
      milestoneUpdated = true;
    }
  }

  // 6. Publish real-time event on Ably channel
  try {
    if (process.env.ABLY_API_KEY) {
      const rest = new Ably.Rest(process.env.ABLY_API_KEY);
      const channel = rest.channels.get(`deal:${deliverable.deal_type}:${deliverable.deal_id}:updates`);
      await channel.publish("deliverable_reviewed", {
        type: "deliverable_reviewed",
        dealId: deliverable.deal_id,
        deliverableId: id,
        status: newStatus
      });
    }
  } catch (ablyErr) {
    console.error("[Ably Publish Error]:", ablyErr);
  }

  return NextResponse.json({
    success: true,
    deliverable: updatedDeliverable,
    milestoneUpdated,
    flagged: filterResult.flagged,
    moderationReason: filterResult.reason || null
  });
}

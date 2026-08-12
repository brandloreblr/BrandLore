import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import * as Ably from "ably";

export async function PATCH(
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
  const { status } = body;

  if (!status || !["in_progress", "completed", "submitted", "approved"].includes(status)) {
    return NextResponse.json(
      { error: "Invalid status. Must be 'in_progress' or 'completed'" },
      { status: 400 }
    );
  }

  // 1. Fetch deliverable to check existence and deal permissions
  const { data: deliverable, error: fetchErr } = await supabase
    .from("deliverables")
    .select("id, deal_type, deal_id, submitted_by, milestone_id")
    .eq("id", id)
    .single();

  if (fetchErr || !deliverable) {
    return NextResponse.json({ error: "Deliverable not found" }, { status: 404 });
  }

  // 2. Verify requesting user is a participant (talent, brand, or manager) on this deal
  let isParticipant = deliverable.submitted_by === user.id;

  if (!isParticipant) {
    if (deliverable.deal_type === "campaign_application") {
      const { data: app } = await supabase
        .from("campaign_applications")
        .select("freelancer_id, campaigns!inner(brand_id)")
        .eq("id", deliverable.deal_id)
        .single();

      if (app) {
        const campaign = Array.isArray(app.campaigns) ? app.campaigns[0] : app.campaigns;
        if (app.freelancer_id === user.id || (campaign && campaign.brand_id === user.id)) {
          isParticipant = true;
        }
      }
    } else if (deliverable.deal_type === "influencer_enquiry") {
      const { data: enquiry } = await supabase
        .from("influencer_enquiries")
        .select("brand_id, influencer_id, influencer_profiles!inner(user_id)")
        .eq("id", deliverable.deal_id)
        .single();

      if (enquiry) {
        const profile = Array.isArray(enquiry.influencer_profiles)
          ? enquiry.influencer_profiles[0]
          : enquiry.influencer_profiles;
        if (enquiry.brand_id === user.id || (profile && profile.user_id === user.id)) {
          isParticipant = true;
        }
      }
    }
  }

  // Check manager fallback
  if (!isParticipant) {
    const { data: uRecord } = await supabase.from("users").select("role").eq("id", user.id).single();
    if (uRecord?.role === "manager") isParticipant = true;
  }

  if (!isParticipant) {
    return NextResponse.json(
      { error: "Only deal participants can update deliverable status" },
      { status: 403 }
    );
  }

  // 3. Update deliverable status
  const targetStatus = status === "completed" ? "completed" : "in_progress";
  const { data: updated, error: updateErr } = await supabase
    .from("deliverables")
    .update({ status: targetStatus })
    .eq("id", id)
    .select()
    .single();

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  // 4. Update linked milestone status if applicable
  if (deliverable.milestone_id) {
    const milestoneStatus = targetStatus === "completed" ? "approved" : "pending";
    await supabase
      .from("milestones")
      .update({ status: milestoneStatus })
      .eq("id", deliverable.milestone_id);
  }

  // 5. Publish real-time update event via Ably
  try {
    if (process.env.ABLY_API_KEY) {
      const rest = new Ably.Rest(process.env.ABLY_API_KEY);
      const channel = rest.channels.get(`deal:${deliverable.deal_type}:${deliverable.deal_id}:updates`);
      await channel.publish("deliverable_status_updated", {
        type: "deliverable_status_updated",
        dealId: deliverable.deal_id,
        deliverableId: id,
        status: targetStatus
      });
    }
  } catch (ablyErr) {
    console.error("[Ably Status Publish Error]:", ablyErr);
  }

  return NextResponse.json({ success: true, deliverable: updated });
}

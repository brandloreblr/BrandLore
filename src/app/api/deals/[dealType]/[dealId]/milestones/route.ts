import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ dealType: string; dealId: string }> }
) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (!user || authError) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { dealType, dealId } = await params;

  if (!["campaign_application", "influencer_enquiry"].includes(dealType)) {
    return NextResponse.json(
      { error: "Invalid dealType. Must be campaign_application or influencer_enquiry" },
      { status: 400 }
    );
  }

  // 1. Verify user is a participant (talent or brand) on this deal
  let isParticipant = false;

  if (dealType === "campaign_application") {
    const { data: app, error: appErr } = await supabase
      .from("campaign_applications")
      .select("freelancer_id, campaigns!inner(brand_id)")
      .eq("id", dealId)
      .single();

    if (!appErr && app) {
      const campaign = Array.isArray(app.campaigns) ? app.campaigns[0] : app.campaigns;
      if (app.freelancer_id === user.id || (campaign && campaign.brand_id === user.id)) {
        isParticipant = true;
      }
    }
  } else if (dealType === "influencer_enquiry") {
    const { data: enquiry, error: enqErr } = await supabase
      .from("influencer_enquiries")
      .select("brand_id, influencer_id, influencer_profiles!inner(user_id)")
      .eq("id", dealId)
      .single();

    if (!enqErr && enquiry) {
      const profile = Array.isArray(enquiry.influencer_profiles)
        ? enquiry.influencer_profiles[0]
        : enquiry.influencer_profiles;
      if (enquiry.brand_id === user.id || (profile && profile.user_id === user.id)) {
        isParticipant = true;
      }
    }
  }

  if (!isParticipant) {
    return NextResponse.json(
      { error: "Only deal participants (brand or talent) can create milestones" },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const { title, description, order_index, due_date } = body;

  if (!title || typeof title !== "string" || !title.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const { data: milestone, error: createError } = await supabase
    .from("milestones")
    .insert({
      deal_type: dealType,
      deal_id: dealId,
      title: title.trim(),
      description: description ? String(description).trim() : null,
      order_index: typeof order_index === "number" ? order_index : 1,
      due_date: due_date || null,
      status: "pending"
    })
    .select()
    .single();

  if (createError) {
    return NextResponse.json({ error: createError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, milestone }, { status: 201 });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ dealType: string; dealId: string }> }
) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (!user || authError) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { dealType, dealId } = await params;

  if (!["campaign_application", "influencer_enquiry"].includes(dealType)) {
    return NextResponse.json(
      { error: "Invalid dealType. Must be campaign_application or influencer_enquiry" },
      { status: 400 }
    );
  }

  // Query milestones for the specified deal
  const { data: milestones, error: milestoneError } = await supabase
    .from("milestones")
    .select("*")
    .eq("deal_type", dealType)
    .eq("deal_id", dealId)
    .order("order_index", { ascending: true });

  if (milestoneError) {
    return NextResponse.json({ error: milestoneError.message }, { status: 500 });
  }

  // Fetch linked deliverables and milestone_attachments for these milestones
  const milestoneIds = (milestones || []).map(m => m.id);
  
  let deliverables: any[] = [];
  let attachments: any[] = [];

  if (milestoneIds.length > 0) {
    const { data: delivs } = await supabase
      .from("deliverables")
      .select("*, deliverable_files(*)")
      .in("milestone_id", milestoneIds)
      .order("created_at", { ascending: false });

    if (delivs) deliverables = delivs;

    const { data: atts } = await supabase
      .from("milestone_attachments")
      .select("*")
      .in("milestone_id", milestoneIds);

    if (atts) attachments = atts;
  }

  // Nest deliverables and attachments under their respective milestone
  const result = (milestones || []).map(m => ({
    ...m,
    deliverables: deliverables.filter(d => d.milestone_id === m.id),
    attachments: attachments.filter(a => a.milestone_id === m.id)
  }));

  return NextResponse.json({ success: true, milestones: result });
}

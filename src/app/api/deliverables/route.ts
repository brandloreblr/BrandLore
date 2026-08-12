import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (!user || authError) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { deal_type, deal_id, files, milestone_id, notes } = body;

  if (!deal_type || !deal_id || !Array.isArray(files) || files.length === 0) {
    return NextResponse.json(
      { error: "Missing deal_type, deal_id, or files array" },
      { status: 400 }
    );
  }

  if (deal_type !== "campaign_application" && deal_type !== "influencer_enquiry") {
    return NextResponse.json(
      { error: "Invalid deal_type. Must be campaign_application or influencer_enquiry" },
      { status: 400 }
    );
  }

  // 1. Verify the authenticated user is a participant (talent or brand) on this deal
  let isParticipant = false;

  if (deal_type === "campaign_application") {
    const { data: app, error: appError } = await supabase
      .from("campaign_applications")
      .select("freelancer_id, campaigns!inner(brand_id)")
      .eq("id", deal_id)
      .single();

    if (!appError && app) {
      const campaign = Array.isArray(app.campaigns) ? app.campaigns[0] : app.campaigns;
      if (app.freelancer_id === user.id || (campaign && campaign.brand_id === user.id)) {
        isParticipant = true;
      }
    }
  } else if (deal_type === "influencer_enquiry") {
    const { data: enquiry, error: enquiryError } = await supabase
      .from("influencer_enquiries")
      .select("brand_id, influencer_id, influencer_profiles!inner(user_id)")
      .eq("id", deal_id)
      .single();

    if (!enquiryError && enquiry) {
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
      { error: "Only participants (brand or talent) assigned to this deal can add deliverables" },
      { status: 403 }
    );
  }

  // 2. Calculate next version number
  const { data: existingDeliverables } = await supabase
    .from("deliverables")
    .select("version")
    .eq("deal_type", deal_type)
    .eq("deal_id", deal_id)
    .order("version", { ascending: false })
    .limit(1);

  const nextVersion =
    existingDeliverables && existingDeliverables.length > 0
      ? existingDeliverables[0].version + 1
      : 1;

  // 3. Insert deliverable record with status 'submitted' and optional milestone_id
  const { data: deliverable, error: insertError } = await supabase
    .from("deliverables")
    .insert({
      deal_type,
      deal_id,
      submitted_by: user.id,
      version: nextVersion,
      status: "submitted",
      milestone_id: milestone_id || null,
      brand_feedback: notes ? String(notes).trim() : null
    })
    .select()
    .single();

  if (insertError || !deliverable) {
    return NextResponse.json(
      { error: insertError?.message || "Failed to create deliverable" },
      { status: 500 }
    );
  }

  // 4. Insert related deliverable_files records
  const fileInserts = files.map((file: { file_type?: string; file_url: string; file_name?: string }) => ({
    deliverable_id: deliverable.id,
    file_type: file.file_type || "other",
    file_url: file.file_url,
    file_name: file.file_name || null,
  }));

  const { data: insertedFiles, error: filesError } = await supabase
    .from("deliverable_files")
    .insert(fileInserts)
    .select();

  if (filesError) {
    return NextResponse.json(
      { error: `Deliverable created, but file records failed: ${filesError.message}` },
      { status: 500 }
    );
  }

  // 5. If milestone_id provided, set milestone status to 'submitted'
  if (milestone_id) {
    await supabase
      .from("milestones")
      .update({ status: "submitted" })
      .eq("id", milestone_id);
  }

  return NextResponse.json({
    success: true,
    deliverable: {
      ...deliverable,
      deliverable_files: insertedFiles,
    },
  }, { status: 201 });
}

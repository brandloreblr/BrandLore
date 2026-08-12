import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (!user || authError) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { deal_type, deal_id, files } = body;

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

  // Verify the authenticated user is the talent for this deal
  let isTalent = false;

  if (deal_type === "campaign_application") {
    const { data: app, error: appError } = await supabase
      .from("campaign_applications")
      .select("freelancer_id")
      .eq("id", deal_id)
      .single();

    if (!appError && app && app.freelancer_id === user.id) {
      isTalent = true;
    }
  } else if (deal_type === "influencer_enquiry") {
    const { data: enquiry, error: enquiryError } = await supabase
      .from("influencer_enquiries")
      .select("influencer_id, influencer_profiles!inner(user_id)")
      .eq("id", deal_id)
      .single();

    if (!enquiryError && enquiry) {
      const profile = Array.isArray(enquiry.influencer_profiles)
        ? enquiry.influencer_profiles[0]
        : enquiry.influencer_profiles;
      if (profile && profile.user_id === user.id) {
        isTalent = true;
      }
    }
  }

  if (!isTalent) {
    return NextResponse.json(
      { error: "Only the talent assigned to this deal can submit deliverables" },
      { status: 403 }
    );
  }

  // Calculate next version number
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

  // 1. Insert deliverable record
  const { data: deliverable, error: insertError } = await supabase
    .from("deliverables")
    .insert({
      deal_type,
      deal_id,
      submitted_by: user.id,
      version: nextVersion,
      status: "submitted",
    })
    .select()
    .single();

  if (insertError || !deliverable) {
    return NextResponse.json(
      { error: insertError?.message || "Failed to create deliverable" },
      { status: 500 }
    );
  }

  // 2. Insert related deliverable_files records
  const filesToInsert = files.map(
    (file: { file_type?: string; type?: string; file_url?: string; url?: string; file_name?: string; name?: string }) => ({
      deliverable_id: deliverable.id,
      file_type: file.file_type || file.type || "other",
      file_url: file.file_url || file.url,
      file_name: file.file_name || file.name || null,
    })
  );

  const { data: insertedFiles, error: filesError } = await supabase
    .from("deliverable_files")
    .insert(filesToInsert)
    .select();

  if (filesError) {
    return NextResponse.json(
      { error: filesError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    deliverable,
    files: insertedFiles,
  });
}

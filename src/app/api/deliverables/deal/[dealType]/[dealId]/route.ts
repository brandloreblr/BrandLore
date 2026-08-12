import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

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

  if (!dealType || !dealId) {
    return NextResponse.json(
      { error: "Missing dealType or dealId parameter" },
      { status: 400 }
    );
  }

  if (dealType !== "campaign_application" && dealType !== "influencer_enquiry") {
    return NextResponse.json(
      { error: "Invalid dealType. Must be campaign_application or influencer_enquiry" },
      { status: 400 }
    );
  }

  const { data: deliverables, error: fetchError } = await supabase
    .from("deliverables")
    .select(`
      *,
      files:deliverable_files(*)
    `)
    .eq("deal_type", dealType)
    .eq("deal_id", dealId)
    .order("version", { ascending: false });

  if (fetchError) {
    return NextResponse.json(
      { error: fetchError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    deliverables: deliverables || [],
  });
}

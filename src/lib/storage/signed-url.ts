import { createClient } from "@/lib/supabase/server";

export interface SignedUrlResult {
  signedUrl: string | null
  error?: string
}

/**
 * Server-side Signed URL Generator Utility for the 'deliverables' bucket.
 * Expiry: 10 minutes (600 seconds).
 *
 * Verifies against the database first to ensure the requesting user has valid
 * access (talent submitter, deal-owning brand, or assigned manager) before
 * issuing a signed URL.
 */
export async function generateDeliverableSignedUrl(
  deliverableId: string,
  filePath: string,
  userId: string
): Promise<SignedUrlResult> {
  if (!deliverableId || !filePath || !userId) {
    return { signedUrl: null, error: "Missing required parameters" };
  }

  const supabase = await createClient();

  // 1. Fetch deliverable record from DB to verify permission
  const { data: deliverable, error: fetchErr } = await supabase
    .from("deliverables")
    .select("id, deal_type, deal_id, submitted_by")
    .eq("id", deliverableId)
    .single();

  if (fetchErr || !deliverable) {
    return { signedUrl: null, error: "Deliverable not found or access denied" };
  }

  let hasAccess = false;

  // Check 1: User is the talent who submitted the deliverable
  if (deliverable.submitted_by === userId) {
    hasAccess = true;
  }

  // Check 2: User is the brand owner on this deal
  if (!hasAccess) {
    if (deliverable.deal_type === "campaign_application") {
      const { data: app } = await supabase
        .from("campaign_applications")
        .select("campaigns!inner(brand_id)")
        .eq("id", deliverable.deal_id)
        .single();

      const campaign = app && (Array.isArray(app.campaigns) ? app.campaigns[0] : app.campaigns);
      if (campaign && campaign.brand_id === userId) {
        hasAccess = true;
      }
    } else if (deliverable.deal_type === "influencer_enquiry") {
      const { data: enquiry } = await supabase
        .from("influencer_enquiries")
        .select("brand_id")
        .eq("id", deliverable.deal_id)
        .single();

      if (enquiry && enquiry.brand_id === userId) {
        hasAccess = true;
      }
    }
  }

  // Check 3: User is a manager supervising this user/deal
  if (!hasAccess) {
    const { data: userRole } = await supabase
      .from("users")
      .select("role")
      .eq("id", userId)
      .single();

    if (userRole?.role === "manager") {
      hasAccess = true;
    }
  }

  if (!hasAccess) {
    return { signedUrl: null, error: "Unauthorized: User does not have access to this deliverable file" };
  }

  // 2. Issue signed URL valid for 10 minutes (600 seconds)
  const { data, error: storageErr } = await supabase.storage
    .from("deliverables")
    .createSignedUrl(filePath, 600);

  if (storageErr || !data) {
    return { signedUrl: null, error: storageErr?.message || "Failed to generate signed URL" };
  }

  return { signedUrl: data.signedUrl };
}

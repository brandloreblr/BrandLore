import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { ArrowLeft, Package, Sparkles } from "lucide-react";
import MilestoneTracker from "@/components/deliverables/MilestoneTracker";
import { Button } from "@/components/ui/button";
import { normalizeRole } from "@/lib/utils";

interface DeliverablesPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ as?: string }>;
}

export default async function DeliverablesPage({
  params,
  searchParams,
}: DeliverablesPageProps) {
  const { id: partnerId } = await params;
  const { as: asFreelancerId } = await searchParams;

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (!user || authError) redirect("/login");

  // Fetch current user details
  const { data: currentUserRecord } = await supabase
    .from("users")
    .select("id, role, full_name")
    .eq("id", user.id)
    .single();

  if (!currentUserRecord) redirect("/login");

  const userRole = normalizeRole(currentUserRecord.role);
  let managedFreelancerId: string | null = null;

  if (userRole === "manager") {
    managedFreelancerId = asFreelancerId || null;
  }

  // Determine effective freelancer & brand IDs
  const freelancerId =
    managedFreelancerId ??
    (userRole === "freelancer" ? user.id : partnerId);
  const brandId = userRole === "brand" ? user.id : partnerId;

  // 1. Check for matching influencer_enquiry
  let dealType: "campaign_application" | "influencer_enquiry" | null = null;
  let dealId: string | null = null;

  const { data: enquiry } = await supabase
    .from("influencer_enquiries")
    .select("id")
    .or(
      `and(brand_id.eq.${brandId},influencer_id.eq.${freelancerId}),` +
        `and(brand_id.eq.${freelancerId},influencer_id.eq.${brandId})`
    )
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (enquiry) {
    dealType = "influencer_enquiry";
    dealId = enquiry.id;
  } else {
    // 2. Fallback check for campaign_application
    const { data: app } = await supabase
      .from("campaign_applications")
      .select("id")
      .or(`freelancer_id.eq.${freelancerId},freelancer_id.eq.${brandId}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (app) {
      dealType = "campaign_application";
      dealId = app.id;
    }
  }

  const backUrl = `/messages/${partnerId}${managedFreelancerId ? `?as=${managedFreelancerId}` : ""}`;

  return (
    <div className="min-h-full bg-[#FAF9F6]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-10 bg-white border-b border-[#E8E5DF] px-6 py-4 shadow-xs">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href={backUrl}
              className="p-2 rounded-xl border border-[#E8E5DF] hover:bg-[#F7F6F3] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-black" />
            </Link>
            <div>
              <h1 className="text-base font-bold text-black flex items-center gap-2" style={{ fontFamily: "'Georgia', serif" }}>
                <span>Deliverables Workspace</span>
                <Sparkles className="w-4 h-4 text-amber-500 fill-amber-400" />
              </h1>
              <p className="text-xs text-[#6B6B6B]">
                Track milestones, review submissions, and manage post-deal workflow
              </p>
            </div>
          </div>

          <Link href={backUrl}>
            <Button variant="outline" size="sm" className="h-8 text-xs font-semibold border-[#E8E5DF] rounded-xl">
              Back to Conversation
            </Button>
          </Link>
        </div>
      </header>

      {/* Main Workspace Area */}
      <main className="max-w-5xl mx-auto py-8 px-4 sm:px-6">
        {!dealType || !dealId ? (
          <div className="bg-white border border-[#E8E5DF] rounded-2xl p-8 text-center shadow-sm space-y-4 max-w-md mx-auto my-12">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-black" style={{ fontFamily: "'Georgia', serif" }}>
                No Active Deal Yet
              </h3>
              <p className="text-xs text-[#6B6B6B] mt-1 leading-relaxed">
                There is currently no active enquiry or campaign application associated with this conversation. Once a deal is started, milestones and deliverable submissions will appear here.
              </p>
            </div>
            <Link href={backUrl} className="inline-block">
              <Button size="sm" className="h-9 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white text-xs font-bold rounded-xl px-4">
                Return to Chat
              </Button>
            </Link>
          </div>
        ) : (
          <MilestoneTracker
            dealType={dealType}
            dealId={dealId}
            userRole={userRole}
            currentUserId={user.id}
          />
        )}
      </main>
    </div>
  );
}

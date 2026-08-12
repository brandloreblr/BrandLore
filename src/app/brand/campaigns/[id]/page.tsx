import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import {
  ArrowLeft, Calendar, DollarSign, Tag,
  Users, FileText, CheckCircle, Clock, PauseCircle
} from "lucide-react";
import ApplicantCard from "../_components/applicant-card";
import { Button } from "@/components/ui/button";
import ShareButton from "../_components/share-button";
import InviteButton from "../_components/invite-button";

const STATUS_CONFIG = {
  active:  { label: "Active",  icon: CheckCircle, color: "text-green-600 bg-green-50 border-green-200" },
  paused:  { label: "Paused",  icon: PauseCircle, color: "text-amber-600 bg-amber-50 border-amber-200" },
  closed:  { label: "Closed",  icon: Clock,       color: "text-[#9B9B9B] bg-[#F7F6F3] border-[#E8E5DF]" },
};

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: userData } = await supabase
    .from("users").select("role").eq("id", user.id).single();

  const isBrand = userData?.role === "brand" || userData?.role === "business";
  const isFreelancer = userData?.role === "freelancer";
  const isInfluencer = userData?.role === "influencer";

  if (!isBrand && !isFreelancer && !isInfluencer) redirect("/login");

  // Fetch campaign
  let campaignQuery = supabase
    .from("campaigns")
    .select("id, title, description, requirements, budget_min, budget_max, deadline, category, status, created_at, brand_id")
    .eq("id", id);

  if (isBrand) {
    campaignQuery = campaignQuery.eq("brand_id", user.id);
  }

  const { data: campaign } = await campaignQuery.maybeSingle();

  if (!campaign) return notFound();

  // Fetch application if user is freelancer/influencer
  const { data: existingApp } = await supabase
    .from("campaign_applications")
    .select("id")
    .eq("campaign_id", id)
    .eq("freelancer_id", user.id)
    .maybeSingle();

  const hasApplied = !!existingApp;

  async function applyForCampaign() {
    "use server";
    const supabaseClient = await createClient();
    const { data: { user: currentUser } } = await supabaseClient.auth.getUser();
    if (!currentUser) redirect("/login");

    const templateMsg = "Hi, I am interested in collaborating on this campaign. Please find my profile for reference. Looking forward to hearing from you.";

    const { error: insertError } = await supabaseClient
      .from("campaign_applications")
      .insert({
        campaign_id: id,
        freelancer_id: currentUser.id,
        cover_letter: templateMsg,
        status: "pending"
      });

    if (insertError) {
      console.error("Apply campaign error:", insertError.message);
    }

    revalidatePath(`/brand/campaigns/${id}`);
  }

  // Fetch applications with freelancer profile data
  const { data: applications } = await supabase
    .from("campaign_applications")
    .select(`
      id,
      freelancer_id,
      cover_letter,
      status,
      created_at,
      users!inner (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("campaign_id", id)
    .order("created_at", { ascending: false });

  // Fetch freelancer profiles for skills/title
  const freelancerIds = (applications ?? []).map((a: any) => a.freelancer_id);
  const { data: freelancerProfiles } = freelancerIds.length > 0
    ? await supabase
        .from("profiles")
        .select("user_id, title, skills")
        .in("user_id", freelancerIds)
    : { data: [] };

  const profileMap = new Map(
    (freelancerProfiles ?? []).map((p: any) => [p.user_id, p])
  );

  const applicants = (applications ?? []).map((a: any) => {
    const u = Array.isArray(a.users) ? a.users[0] : a.users;
    const profile = profileMap.get(a.freelancer_id);
    return {
      id: a.id,
      freelancer_id: a.freelancer_id,
      full_name: u?.full_name ?? "Freelancer",
      avatar_url: u?.avatar_url ?? null,
      title: profile?.title ?? null,
      skills: profile?.skills ?? [],
      cover_letter: a.cover_letter,
      status: a.status,
      created_at: a.created_at,
    };
  });

  const cfg = STATUS_CONFIG[campaign.status as keyof typeof STATUS_CONFIG];
  const StatusIcon = cfg.icon;

  const daysLeft = campaign.deadline
    ? Math.ceil((new Date(campaign.deadline).getTime() - Date.now()) / 86400000)
    : null;

  const byStatus = {
    pending:   applicants.filter((a) => a.status === "pending"),
    reviewing: applicants.filter((a) => a.status === "reviewing"),
    accepted:  applicants.filter((a) => a.status === "accepted"),
    rejected:  applicants.filter((a) => a.status === "rejected"),
  };

  // Public shareable URL — resolves to /campaigns/[id]
  const publicUrl = `/campaigns/${id}`;

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">

        {/* Back nav */}
        <div className="flex items-center gap-2 text-xs text-[#9B9B9B]">
          <Link href="/brand/campaigns" className="flex items-center gap-1.5 hover:text-[#3D3D3D] transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            Campaigns
          </Link>
          <span>/</span>
          <span className="text-[#3D3D3D] font-medium truncate max-w-[200px]">{campaign.title}</span>
        </div>

        {/* Campaign header card */}
        <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-3">
                {campaign.category && (
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full uppercase tracking-wide">
                    <Tag className="w-2.5 h-2.5" />
                    {campaign.category}
                  </span>
                )}
                <span className={`flex items-center gap-1 text-[10px] font-semibold px-2.5 py-1 rounded-full border ${cfg.color}`}>
                  <StatusIcon className="w-2.5 h-2.5" />
                  {cfg.label}
                </span>
              </div>
              <h1
                className="text-2xl font-bold text-[#0F0F0F]"
                style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
              >
                {campaign.title}
              </h1>
            </div>

            {/* Share + Invite — brand only */}
            {isBrand && (
              <div className="flex items-center gap-2 shrink-0">
                {/* Client component: copies /campaigns/[id] to clipboard */}
                <ShareButton publicUrl={publicUrl} />

                {/* Client component: opens InviteModal */}
                <InviteButton
                  campaignId={id}
                  campaignTitle={campaign.title}
                />
              </div>
            )}
          </div>

          {/* Meta row */}
          <div className="flex items-center gap-5 flex-wrap mt-4 pt-4 border-t border-[#F0EDE7]">
            {(campaign.budget_min || campaign.budget_max) && (
              <div className="flex items-center gap-1.5 text-sm text-[#3D3D3D]">
                <DollarSign className="w-4 h-4 text-amber-500" />
                {campaign.budget_min && campaign.budget_max
                  ? `₹${campaign.budget_min.toLocaleString()} – ₹${campaign.budget_max.toLocaleString()}`
                  : campaign.budget_min
                  ? `From ₹${campaign.budget_min.toLocaleString()}`
                  : `Up to ₹${campaign.budget_max!.toLocaleString()}`}
              </div>
            )}
            {daysLeft !== null && (
              <div className={`flex items-center gap-1.5 text-sm ${daysLeft < 3 ? "text-red-500" : "text-[#3D3D3D]"}`}>
                <Calendar className="w-4 h-4" />
                Deadline:{" "}
                {new Date(campaign.deadline!).toLocaleDateString("en-US", {
                  month: "short", day: "numeric", year: "numeric"
                })}
                {daysLeft >= 0 && <span className="text-xs">({daysLeft}d left)</span>}
              </div>
            )}
            <div className="flex items-center gap-1.5 text-sm text-[#3D3D3D]">
              <Users className="w-4 h-4 text-amber-500" />
              {applicants.length} applicant{applicants.length !== 1 ? "s" : ""}
            </div>
          </div>
        </div>

        {/* Description + Requirements */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {campaign.description && (
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="w-4 h-4 text-amber-500" />
                <h2 className="font-bold text-[#0F0F0F] text-sm" style={{ fontFamily: "'Georgia', serif" }}>Description</h2>
              </div>
              <p className="text-sm text-[#3D3D3D] leading-relaxed whitespace-pre-wrap">{campaign.description}</p>
            </div>
          )}
          {campaign.requirements && (
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle className="w-4 h-4 text-amber-500" />
                <h2 className="font-bold text-[#0F0F0F] text-sm" style={{ fontFamily: "'Georgia', serif" }}>Requirements</h2>
              </div>
              <p className="text-sm text-[#3D3D3D] leading-relaxed whitespace-pre-wrap">{campaign.requirements}</p>
            </div>
          )}
        </div>

        {/* Applicants */}
        {isBrand ? (
          <div>
            <h2
              className="text-xl font-bold text-[#0F0F0F] mb-5"
              style={{ fontFamily: "'Georgia', serif" }}
            >
              Applications
            </h2>

            {applicants.length === 0 ? (
              <div className="bg-white rounded-2xl border-2 border-dashed border-[#E8E5DF] p-12 text-center">
                <Users className="w-8 h-8 text-amber-300 mx-auto mb-3" />
                <p className="text-sm text-[#9B9B9B]">No applications yet. Share your campaign to attract freelancers.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {(["pending", "reviewing", "accepted", "rejected"] as const).map((s) => {
                  const group = byStatus[s];
                  if (group.length === 0) return null;
                  const labels = { pending: "Pending", reviewing: "Under Review", accepted: "Accepted", rejected: "Rejected" };
                  return (
                    <div key={s}>
                      <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-3">
                        {labels[s]} ({group.length})
                      </h3>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {group.map((applicant) => (
                          <ApplicantCard
                            key={applicant.id}
                            applicant={applicant}
                            campaignId={id}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E8E5DF] p-8 text-center shadow-sm">
            <h2 className="text-lg font-bold text-[#0F0F0F] mb-2" style={{ fontFamily: "'Georgia', serif" }}>
              Interested in this campaign?
            </h2>
            <p className="text-sm text-[#6B6B6B] mb-6 max-w-md mx-auto">
              Submit your interest to let the brand know you would love to collaborate on this campaign!
            </p>
            {hasApplied ? (
              <Button disabled className="rounded-xl h-11 bg-emerald-600 hover:bg-emerald-600 text-white font-bold px-8 cursor-not-allowed">
                Applied
              </Button>
            ) : (
              <form action={applyForCampaign}>
                <Button type="submit" className="rounded-xl h-11 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white font-bold px-8">
                  Apply Now
                </Button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
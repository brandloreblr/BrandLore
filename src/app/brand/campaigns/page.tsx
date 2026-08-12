import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import {
  Megaphone, Calendar, DollarSign, Users,
  Tag, ChevronRight, Clock, CheckCircle, PauseCircle,
  IndianRupee
} from "lucide-react";
import CampaignForm from "./_components/campaign-form";

interface Campaign {
  id: string;
  title: string;
  description: string | null;
  requirements: string | null;
  budget_min: number | null;
  budget_max: number | null;
  deadline: string | null;
  category: string | null;
  status: "active" | "paused" | "closed";
  created_at: string;
  _applicant_count?: number;
}

const STATUS_CONFIG = {
  active:  { label: "Active",  icon: CheckCircle, color: "text-green-600 bg-green-50 border-green-200" },
  paused:  { label: "Paused",  icon: PauseCircle, color: "text-amber-600 bg-amber-50 border-amber-200" },
  closed:  { label: "Closed",  icon: Clock,       color: "text-[#9B9B9B] bg-[#F7F6F3] border-[#E8E5DF]" },
};

export default async function BrandCampaignsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: userData } = await supabase
    .from("users").select("role, full_name").eq("id", user.id).single();

  const role = userData?.role;
  const isBrand = role === "brand" || role === "business";
  const isFreelancer = role === "freelancer";
  const isInfluencer = role === "influencer";

  if (!isBrand && !isFreelancer && !isInfluencer) redirect("/login");

  let campaignsQuery = supabase
    .from("campaigns")
    .select("id, title, description, requirements, budget_min, budget_max, deadline, category, status, created_at, brand_id");

  if (isBrand) {
    campaignsQuery = campaignsQuery.eq("brand_id", user.id);
  } else {
    campaignsQuery = campaignsQuery.eq("status", "active");
  }

  const { data: campaignsData } = await campaignsQuery.order("created_at", { ascending: false });

  // Get applicant counts
  const campaigns: Campaign[] = await Promise.all(
    (campaignsData ?? []).map(async (c) => {
      const { count } = await supabase
        .from("campaign_applications")
        .select("id", { count: "exact", head: true })
        .eq("campaign_id", c.id);
      return { ...c, _applicant_count: count ?? 0 };
    })
  );

  const totalApplications = campaigns.reduce((sum, c) => sum + (c._applicant_count ?? 0), 0);
  const activeCampaigns = campaigns.filter((c) => c.status === "active").length;

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 ">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link href="/brand" className="text-xs text-[#9B9B9B] hover:text-[#6B6B6B] transition-colors">
                Dashboard
              </Link>
              <span className="text-[#9B9B9B] text-xs">/</span>
              <span className="text-xs text-[#3D3D3D] font-medium">Campaigns</span>
            </div>
            <h1
              className="text-3xl font-bold text-[#0F0F0F]"
              style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
            >
              Campaigns
            </h1>
            <p className="text-sm text-[#6B6B6B] mt-1">Post work and discover freelancers who apply</p>
          </div>
          {isBrand && <CampaignForm brandId={user.id} />}
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { label: "Total Campaigns", value: campaigns.length, icon: Megaphone },
            { label: "Active", value: activeCampaigns, icon: CheckCircle },
            { label: "Applications", value: totalApplications, icon: Users },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="bg-white rounded-2xl border border-[#E8E5DF] p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-1">
                <Icon className="w-4 h-4 text-amber-500" />
                <span className="text-xs text-[#9B9B9B] font-medium">{label}</span>
              </div>
              <p className="text-2xl font-bold text-[#0F0F0F]">{value}</p>
            </div>
          ))}
        </div>

        {/* Campaign list */}
        {campaigns.length === 0 ? (
          <div className="bg-white rounded-2xl border-2 border-dashed border-[#E8E5DF] p-16 text-center">
            <Megaphone className="w-10 h-10 text-amber-300 mx-auto mb-4" />
            <h3 className="font-semibold text-[#0F0F0F] mb-1" style={{ fontFamily: "'Georgia', serif" }}>
              No campaigns yet
            </h3>
            <p className="text-sm text-[#9B9B9B] mb-6 max-w-xs mx-auto">
              {isBrand 
                ? "Create your first campaign to start receiving applications from talented freelancers."
                : "Check back later for active campaigns."}
            </p>
            {isBrand && <CampaignForm brandId={user.id} />}
          </div>
        ) : (
          <div className="space-y-4">
            {campaigns.map((campaign) => {
              const cfg = STATUS_CONFIG[campaign.status];
              const StatusIcon = cfg.icon;
              const daysLeft = campaign.deadline
                ? Math.ceil((new Date(campaign.deadline).getTime() - Date.now()) / 86400000)
                : null;

              return (
                <Link key={campaign.id} href={`/brand/campaigns/${campaign.id}`}>
                  <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 mb-2 shadow-sm hover:shadow-md transition-all hover:border-black cursor-pointer group">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          {campaign.category && (
                            <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full uppercase tracking-wide">
                              <Tag className="w-2.5 h-2.5" />
                              {campaign.category}
                            </span>
                          )}
                          <span className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${cfg.color}`}>
                            <StatusIcon className="w-2.5 h-2.5" />
                            {cfg.label}
                          </span>
                        </div>

                        <h3 className="font-bold text-[#0F0F0F] group-hover:text-amber-600 transition-colors" style={{ fontFamily: "'Georgia', serif" }}>
                          {campaign.title}
                        </h3>

                        {campaign.description && (
                          <p className="text-sm text-[#6B6B6B] mt-1 line-clamp-2 leading-relaxed">
                            {campaign.description}
                          </p>
                        )}

                        <div className="flex items-center gap-4 mt-3 flex-wrap">
                          {(campaign.budget_min || campaign.budget_max) && (
                            <span className="flex items-center gap-1 text-xs text-[#3D3D3D]">
                              <IndianRupee className="w-3.5 h-3.5 text-amber-500" />
                              {campaign.budget_min && campaign.budget_max
                                ? `${campaign.budget_min.toLocaleString()} – ${campaign.budget_max.toLocaleString()}`
                                : campaign.budget_min
                                ? `From ${campaign.budget_min.toLocaleString()}`
                                : `Up to ${campaign.budget_max!.toLocaleString()}`}
                            </span>
                          )}
                          {daysLeft !== null && (
                            <span className={`flex items-center gap-1 text-xs ${daysLeft < 3 ? "text-red-500" : "text-[#6B6B6B]"}`}>
                              <Calendar className="w-3.5 h-3.5" />
                              {daysLeft < 0 ? "Deadline passed" : daysLeft === 0 ? "Due today" : `${daysLeft}d left`}
                            </span>
                          )}
                          <span className="flex items-center gap-1 text-xs text-[#6B6B6B]">
                            <Users className="w-3.5 h-3.5 text-amber-500" />
                            {campaign._applicant_count} applicant{campaign._applicant_count !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>

                      <ChevronRight className="w-5 h-5 text-[#C0BDB7] group-hover:text-amber-500 transition-colors shrink-0 mt-1" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
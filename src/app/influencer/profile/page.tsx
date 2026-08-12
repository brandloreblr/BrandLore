import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  MapPin, Pencil, Sparkles, Globe, 
  IndianRupee, ShieldCheck, Inbox, Lock 
} from "lucide-react"
import { YoutubeIcon, TwitterIcon, InstagramIcon } from "@/components/ui/brand-icons"
import AvailabilityToggle from "./_components/availability-toggle"

export default async function InfluencerDashboardProfilePage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: userData } = await supabase
    .from("users")
    .select("id, full_name, avatar_url, role")
    .eq("id", user.id)
    .single()

  if (userData?.role !== "influencer") redirect("/dashboard")

  const { data: profile } = await supabase
    .from("influencer_profiles")
    .select("bio, city, avg_engagement_rate, is_available, languages, niches")
    .eq("user_id", user.id)
    .maybeSingle()

  const { data: socials } = await supabase
    .from("influencer_socials")
    .select("platform, follower_count")
    .eq("influencer_id", user.id)

  const { data: enquiries } = await supabase
    .from("influencer_enquiries")
    .select("id, brand_id, status, created_at")
    .eq("influencer_id", user.id)
    .order("created_at", { ascending: false })

  let brandProfileMap = new Map()
  let brandUserMap = new Map()

  if (enquiries && enquiries.length > 0) {
    const brandIds = Array.from(new Set(enquiries.map((e) => e.brand_id)))
    const [{ data: brandProfiles }, { data: brandUsers }] = await Promise.all([
      supabase.from("brand_profiles").select("user_id, business_name").in("user_id", brandIds),
      supabase.from("users").select("id, full_name, avatar_url").in("id", brandIds)
    ])
    brandProfiles?.forEach(bp => brandProfileMap.set(bp.user_id, bp.business_name))
    brandUsers?.forEach(bu => brandUserMap.set(bu.id, bu))
  }

  const formatFollowers = (count: number) => {
    if (count >= 1000000) return (count / 1000000).toFixed(1) + "M"
    if (count >= 1000) return (count / 1000).toFixed(1) + "K"
    return count.toString()
  }

  const getPlatformIcon = (platform: string) => {
    switch (platform.toLowerCase()) {
      case "instagram": return <InstagramIcon className="w-4 h-4 text-pink-600 shrink-0" />
      case "youtube": return <YoutubeIcon className="w-4 h-4 text-red-600 shrink-0 fill-current" />
      case "twitter":
      case "x": return <TwitterIcon className="w-4 h-4 text-slate-800 shrink-0 fill-current" />
      default: return <Globe className="w-4 h-4 text-slate-500 shrink-0" />
    }
  }

  const getPlatformColor = (platform: string) => {
    switch (platform.toLowerCase()) {
      case "instagram": return "bg-pink-50 border-pink-100"
      case "youtube": return "bg-red-50 border-red-100"
      case "twitter":
      case "x": return "bg-slate-50 border-slate-200"
      default: return "bg-slate-50 border-slate-200"
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case "active": return <Badge className="bg-amber-500/10 text-amber-600 border border-amber-500/25 font-bold text-[10px]">Active</Badge>
      case "completed": return <Badge className="bg-blue-500/10 text-blue-600 border border-blue-500/25 font-bold text-[10px]">Completed</Badge>
      case "cancelled": return <Badge className="bg-rose-500/10 text-rose-600 border border-rose-500/25 font-bold text-[10px]">Cancelled</Badge>
      default: return <Badge variant="outline" className="text-slate-500 bg-slate-50 border-slate-200 text-[10px] font-semibold">Pending</Badge>
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F6F3]">

      {/* ── Hero Banner ── */}
      <div className="relative w-full h-48 sm:h-56 bg-gradient-to-br from-amber-100 via-orange-50 to-purple-100 overflow-hidden">
        <div className="absolute inset-0"
          style={{
            backgroundImage: "radial-gradient(circle at 20% 50%, #f59e0b33 0%, transparent 55%), radial-gradient(circle at 80% 20%, #a855f733 0%, transparent 55%)"
          }}
        />
        {/* Edit Profile button top-right of banner */}
        <div className="absolute top-4 right-4">
          <Link href="/influencer/profile/edit">
            <Button className="rounded-xl bg-white/80 backdrop-blur-sm hover:bg-white text-[#0F0F0F] font-bold h-9 shadow-sm border border-white/60">
              <Pencil className="w-3.5 h-3.5 mr-2" />
              Edit Profile
            </Button>
          </Link>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">

        {/* ── Profile Card with overlapping avatar ── */}
        <div className="relative -mt-14 mb-6">
          <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm overflow-visible pt-16 px-6 pb-6">

            {/* Avatar — positioned to straddle banner and card */}
            <div className="absolute -top-10 left-6">
              <div className="w-24 h-24 rounded-2xl bg-amber-100 border-4 border-white overflow-hidden shadow-md">
                {userData?.avatar_url ? (
                  <Image
                    src={userData.avatar_url}
                    alt={userData.full_name || "Avatar"}
                    width={96} height={96}
                    className="w-full h-full object-cover"
                    priority
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-white text-3xl font-bold">
                    {userData?.full_name?.charAt(0) ?? "I"}
                  </div>
                )}
              </div>
            </div>

            {/* Name + meta row */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-extrabold text-[#0F0F0F] tracking-tight" style={{ fontFamily: "'Georgia', serif" }}>
                    {userData?.full_name}
                  </h1>
                  <Sparkles className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
                </div>

                <div className="flex flex-wrap items-center gap-3 mt-1.5">
                  {profile?.city && (
                    <span className="text-xs text-[#6B6B6B] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {profile.city}
                    </span>
                  )}
                  {profile?.avg_engagement_rate && (
                    <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full">
                      {profile.avg_engagement_rate}% engagement
                    </span>
                  )}
                </div>

                {profile?.bio && (
                  <p className="text-sm text-[#6B6B6B] mt-2 leading-relaxed line-clamp-2">
                    {profile.bio}
                  </p>
                )}
              </div>

              <div className="shrink-0">
                <AvailabilityToggle
                  userId={user.id}
                  initialValue={profile?.is_available ?? true}
                />
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-6">

          {/* ── Social Reach Grid ── */}
          {socials && socials.length > 0 && (
            <div>
              <h2 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-3">
                Social Reach
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {socials.map((s, idx) => (
                  <Card
                    key={idx}
                    className={`border rounded-2xl p-4 shadow-sm flex flex-col items-center gap-2 ${getPlatformColor(s.platform)}`}
                  >
                    <div className="p-2 bg-white rounded-xl border border-white/80 shadow-sm">
                      {getPlatformIcon(s.platform)}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#9B9B9B] capitalize">
                      {s.platform}
                    </span>
                    <span className="text-xl font-extrabold text-[#0F0F0F]">
                      {formatFollowers(s.follower_count)}
                    </span>
                    <span className="text-[9px] text-[#9B9B9B]">followers</span>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* ── Manager supervision banner ── */}
          <Card className="border border-purple-200 bg-purple-50/30 p-4 shadow-inner flex items-start gap-3 rounded-2xl">
            <ShieldCheck className="w-5 h-5 text-purple-600 mt-0.5 shrink-0" />
            <div>
              <h4 className="text-xs font-bold text-purple-800">Manager Supervision Active</h4>
              <p className="text-[11px] text-purple-700/80 leading-normal mt-0.5">
                Your platform manager handles all brand communications and contract negotiations on your behalf. Direct messaging controls are gated.
              </p>
            </div>
          </Card>

          {/* ── Brand Enquiries ── */}
          <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-6 shadow-sm">
            <h3 className="text-lg font-bold text-black pb-4 border-b" style={{ fontFamily: "'Georgia', serif" }}>
              Brand Campaign Bookings
            </h3>

            {enquiries && enquiries.length > 0 ? (
              <div className="divide-y divide-[#E8E5DF]">
                {enquiries.map((e) => {
                  const brandUser = brandUserMap.get(e.brand_id)
                  const brandBusiness = brandProfileMap.get(e.brand_id)
                  return (
                    <div key={e.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 overflow-hidden shrink-0 border flex items-center justify-center font-bold text-sm text-primary">
                          {brandUser?.avatar_url ? (
                            <Image
                              src={brandUser.avatar_url}
                              alt={brandUser.full_name || "Brand"}
                              width={40} height={40}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            brandUser?.full_name?.charAt(0) ?? "B"
                          )}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-[#0F0F0F]">
                            {brandBusiness || brandUser?.full_name || "Premium Brand"}
                          </h4>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#9B9B9B] mt-0.5 font-medium">
                            <span>
                              {new Date(e.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}
                            </span>
                            <span>•</span>
                            <span className="text-[#6B6B6B]">Audited by Manager</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 justify-between sm:justify-end shrink-0">
                        <div className="text-right">
                          <span className="text-[10px] text-[#9B9B9B] block font-bold uppercase tracking-wider">Milestone</span>
                          <span className="text-xs font-semibold text-[#0F0F0F] capitalize">
                            {e.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          {getStatusBadge(e.status)}
                          <Button disabled className="h-8 rounded-lg bg-slate-50 border text-slate-400 font-bold hover:bg-slate-50 cursor-not-allowed text-[10px] px-3.5">
                            <Lock className="w-3 h-3 mr-1" /> View only
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-20 border-2 border-dashed rounded-xl bg-slate-50/50 mt-4 p-8">
                <Inbox className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                <p className="text-sm text-[#9B9B9B] italic">No campaign booking enquiries yet.</p>
              </div>
            )}
          </Card>

        </div>
      </div>
    </div>
  )
}
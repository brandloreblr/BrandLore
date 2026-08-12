import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  MapPin, Pencil, Sparkles, Globe, 
  IndianRupee, TrendingUp, Calendar, CheckCircle2, MessageSquare 
} from "lucide-react"
import { YoutubeIcon, TwitterIcon, InstagramIcon } from "@/components/ui/brand-icons"

export default async function InfluencerDashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  // Fetch user meta data
  const { data: userData } = await supabase
    .from("users")
    .select("id, full_name, avatar_url, role")
    .eq("id", user.id)
    .single()

  if (userData?.role !== "influencer") {
    redirect("/dashboard")
  }

  // Fetch influencer profile
  const { data: profile } = await supabase
    .from("influencer_profiles")
    .select("bio, city, languages, niches, content_types, avg_engagement_rate, is_available")
    .eq("user_id", user.id)
    .maybeSingle()

  // Fetch social accounts
  const { data: socials } = await supabase
    .from("influencer_socials")
    .select("platform, profile_url, follower_count")
    .eq("influencer_id", user.id)

  // Fetch past collaborations
  const { data: collaborations } = await supabase
    .from("influencer_collaborations")
    .select("brand_name, work_type, year, description")
    .eq("influencer_id", user.id)

  // Fetch brand enquiries
  const { data: enquiries } = await supabase
    .from("influencer_enquiries")
    .select("id, brand_id, status, created_at")
    .eq("influencer_id", user.id)
    .order("created_at", { ascending: false })

  // Map brand details separately to guarantee relation robustness
  let brandMap = new Map()
  if (enquiries && enquiries.length > 0) {
    const brandIds = Array.from(new Set(enquiries.map((e) => e.brand_id)))
    const { data: brands } = await supabase
      .from("users")
      .select("id, full_name, avatar_url")
      .in("id", brandIds)
    brands?.forEach((b) => brandMap.set(b.id, b))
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
      case "x": return <TwitterIcon className="w-4 h-4 text-sky-500 shrink-0 fill-current" />
      default: return <Globe className="w-4 h-4 text-slate-500" />
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case "active": return <Badge className="bg-amber-500/10 text-amber-600 border border-amber-500/25">Active</Badge>
      case "completed": return <Badge className="bg-blue-500/10 text-blue-600 border border-blue-500/25">Completed</Badge>
      case "cancelled": return <Badge className="bg-rose-500/10 text-rose-600 border border-rose-500/25">Cancelled</Badge>
      default: return <Badge variant="outline" className="text-slate-500 bg-slate-50 border-slate-200">Pending</Badge>
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      {/* Banner */}
      <div className="relative h-48 md:h-64 w-full bg-[#0F0F0F] overflow-hidden">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.4'/%3E%3C/svg%3E")`,
          }}
        />
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500" />
        <div className="absolute top-8 right-12 w-40 h-40 rounded-full border border-white/5" />
        <div className="absolute top-16 right-24 w-20 h-20 rounded-full border border-white/5" />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Avatar + General Meta */}
        <div className="relative -mt-14 md:-mt-16 mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="flex items-end gap-5">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden border-4 border-[#F7F6F3] shadow-xl bg-amber-100 shrink-0">
              {userData?.avatar_url ? (
                <Image src={userData.avatar_url} alt={userData.full_name || "Avatar"} width={128} height={128} className="w-full h-full object-cover" priority />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-white text-3xl font-bold">
                  {userData?.full_name?.charAt(0) ?? "I"}
                </div>
              )}
            </div>
            <div className="pb-1 hidden sm:block mt-20">
              <div className="flex items-center gap-2">
                <h1 className="text-3xl md:text-4xl font-bold text-black leading-tight tracking-tight"
                  style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}>
                  {userData?.full_name}
                </h1>
                <span className="flex items-center gap-1 text-xs bg-amber-400/25 text-amber-800 border border-amber-400/50 font-bold px-2 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3 text-amber-700 fill-amber-700" />
                  Influencer
                </span>
              </div>
              {profile?.city && (
                <p className="flex items-center gap-1 text-sm text-[#6B6B6B] mt-1.5 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#9B9B9B]" />
                  {profile.city}
                </p>
              )}
            </div>
          </div>

          <Link href="/influencer/profile/edit" className="shrink-0">
            <Button variant="outline" className="rounded-xl border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#0F0F0F] hover:text-white transition-colors font-bold">
              <Pencil className="w-4 h-4 mr-2" />
              Edit Creator Specs
            </Button>
          </Link>
        </div>

        {/* Mobile View Title */}
        <div className="sm:hidden mb-6 px-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>
              {userData?.full_name}
            </h1>
            <Badge className="bg-amber-400/25 text-amber-800 font-bold">Influencer</Badge>
          </div>
          {profile?.city && (
            <p className="flex items-center gap-1 text-xs text-[#6B6B6B] mt-1 font-medium">
              <MapPin className="w-3 h-3 text-[#9B9B9B]" />
              {profile.city}
            </p>
          )}
        </div>

        {/* Setup Prompt */}
        {(!profile || !profile.bio) && (
          <div className="mb-8 bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center shadow-sm">
            <p className="text-sm text-amber-800 font-bold mb-3">Initialize your digital creator card to get booked by top brands!</p>
            <Link href="/influencer/profile/edit">
              <Button className="bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white rounded-xl font-bold">
                Complete Setup Now →
              </Button>
            </Link>
          </div>
        )}

        {/* Dashboard Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 pb-24">
          
          {/* LEFT: Creator Details */}
          <div className="space-y-8">
            
            {/* Overview Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
                <CardContent className="pt-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B]">Engagement Rate</p>
                      <h3 className="text-2xl font-bold text-[#0F0F0F] mt-2 flex items-center">
                        {profile?.avg_engagement_rate ?? 0}%
                        <TrendingUp className="w-5 h-5 text-emerald-500 ml-1.5" />
                      </h3>
                      <p className="text-[10px] text-[#6B6B6B] mt-1">average engagement</p>
                    </div>
                    <div className="p-2.5 bg-emerald-50 rounded-xl text-emerald-600 border border-emerald-100">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
                <CardContent className="pt-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B]">Availability</p>
                      <h3 className="text-2xl font-bold mt-2">
                        {profile?.is_available ? (
                          <span className="text-emerald-600">Available</span>
                        ) : (
                          <span className="text-rose-600">Busy</span>
                        )}
                      </h3>
                      <p className="text-[10px] text-[#6B6B6B] mt-1">open to brand offers</p>
                    </div>
                    <div className="p-2.5 bg-indigo-50 rounded-xl text-indigo-600 border border-indigo-100">
                      <Calendar className="w-5 h-5" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Profile Bio */}
            {profile?.bio && (
              <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-6 shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-3">About Me</h3>
                <p className="text-sm leading-relaxed text-[#3B3B3B]">{profile.bio}</p>
              </Card>
            )}

            {/* Social Accounts */}
            <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-6 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-5">Social Reach</h3>
              {socials && socials.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {socials.map((s, idx) => (
                    <a 
                      key={idx} 
                      href={s.profile_url.startsWith("http") ? s.profile_url : `https://${s.profile_url}`}
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-4 rounded-xl border border-[#E8E5DF] hover:border-amber-400 hover:bg-[#FDFCF9] transition-all group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-slate-50 border border-slate-100 rounded-lg group-hover:bg-amber-50 group-hover:border-amber-100 transition-colors">
                          {getPlatformIcon(s.platform)}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#0F0F0F] capitalize">{s.platform}</p>
                          <p className="text-xs text-[#9B9B9B] truncate max-w-[150px]">Link to Profile</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-bold text-[#0F0F0F]">{formatFollowers(s.follower_count)}</p>
                        <p className="text-[10px] text-[#6B6B6B]">Followers</p>
                      </div>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#9B9B9B] italic text-center py-6">
                  No social accounts linked yet.{" "}
                  <Link href="/influencer/profile/edit" className="text-amber-600 hover:underline">Link them now →</Link>
                </p>
              )}
            </Card>

            {/* Collaborations */}
            <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex justify-between items-center mb-5">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B]">Past Partnerships</h3>
                <Link href="/influencer/profile/edit">
                  <Button variant="outline" size="sm" className="rounded-xl text-xs">+ Add Partnership</Button>
                </Link>
              </div>
              {collaborations && collaborations.length > 0 ? (
                <div className="space-y-4">
                  {collaborations.map((col: any, idx: number) => (
                    <div key={idx} className="flex gap-4 p-4 border rounded-xl bg-[#F7F6F3]/50">
                      <div className="w-10 h-10 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center font-bold text-amber-700 shrink-0 uppercase text-xs">
                        {col.brand_name?.charAt(0) ?? "B"}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h4 className="font-bold text-sm text-[#0F0F0F]">{col.brand_name}</h4>
                          <span className="text-xs text-amber-600 font-semibold bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100">
                            {col.work_type}
                          </span>
                          <span className="text-[10px] text-[#9B9B9B] font-medium">({col.year})</span>
                        </div>
                        {col.description && (
                          <p className="text-xs text-[#6B6B6B] mt-1.5 leading-relaxed">{col.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#9B9B9B] italic text-center py-6">
                  No past collaborations declared.{" "}
                  <Link href="/influencer/profile/edit" className="text-amber-600 hover:underline">Declare work history →</Link>
                </p>
              )}
            </Card>
          </div>

          {/* RIGHT SIDEBAR: Enquiries & Niches */}
          <div className="space-y-6">
            
            {/* Niches & Languages */}
            <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-5 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-4">Niches & Specialization</h4>
              
              <div className="space-y-4">
                <div>
                  <p className="text-[10px] font-bold text-[#6B6B6B] uppercase tracking-wider mb-2">Category Niches</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile?.niches && profile.niches.length > 0 ? (
                      profile.niches.map((n: string) => (
                        <Badge key={n} variant="secondary" className="rounded-lg bg-amber-50 text-amber-700 border border-amber-200/50 hover:bg-amber-100 text-xs px-2.5 py-1">
                          {n}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs italic text-[#9B9B9B]">None set</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-bold text-[#6B6B6B] uppercase tracking-wider mb-2">Content Formats</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile?.content_types && profile.content_types.length > 0 ? (
                      profile.content_types.map((c: string) => (
                        <Badge key={c} variant="outline" className="rounded-lg bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 text-xs px-2.5 py-1">
                          {c}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs italic text-[#9B9B9B]">None set</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-bold text-[#6B6B6B] uppercase tracking-wider mb-2">Languages</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile?.languages && profile.languages.length > 0 ? (
                      profile.languages.map((l: string) => (
                        <Badge key={l} variant="outline" className="rounded-lg border-[#E8E5DF] text-[#6B6B6B] text-xs px-2 py-0.5">
                          {l}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs italic text-[#9B9B9B]">None set</span>
                    )}
                  </div>
                </div>
              </div>
            </Card>

            {/* Brand Bookings / Enquiries */}
            <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-5 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-4">Brand Booking Enquiries</h4>
              
              {enquiries && enquiries.length > 0 ? (
                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                  {enquiries.map((e) => {
                    const brand = brandMap.get(e.brand_id)
                    return (
                      <div key={e.id} className="p-3 border rounded-xl bg-[#F7F6F3]/30 hover:border-amber-400 hover:bg-white transition-all flex flex-col gap-2">
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-primary/10 overflow-hidden shrink-0 border flex items-center justify-center font-bold text-xs text-primary">
                              {brand?.avatar_url ? (
                                <Image src={brand.avatar_url} alt={brand?.full_name || "Brand"} width={32} height={32} className="w-full h-full object-cover" />
                              ) : (
                                brand?.full_name?.charAt(0) ?? "B"
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate text-[#0F0F0F]">
                                {brand?.full_name ?? "Brand User"}
                              </p>
                              <p className="text-[9px] text-[#9B9B9B]">
                                {new Date(e.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                              </p>
                            </div>
                          </div>
                          {getStatusBadge(e.status)}
                        </div>

                        <div className="flex justify-between items-center text-[11px] pt-1.5 border-t border-dashed">
                          <div>
                            <span className="text-[#9B9B9B] block text-[8px] uppercase font-bold tracking-wide">Project Milestone</span>
                            <span className="font-semibold text-[#0F0F0F] capitalize">
                              {e.status}
                            </span>
                          </div>
                        </div>

                        <Link href="/messages" className="w-full mt-1">
                          <Button size="sm" variant="outline" className="w-full text-[10px] h-8 rounded-lg">
                            <MessageSquare className="w-3.5 h-3.5 mr-1" />
                            Open Messages
                          </Button>
                        </Link>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-xl bg-slate-50/50">
                  <Calendar className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs">No brand bookings received yet.</p>
                </div>
              )}
            </Card>

          </div>
        </div>
      </div>
    </div>
  )
}

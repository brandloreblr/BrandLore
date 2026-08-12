import { redirect, notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  MapPin, Sparkles, Globe, 
  IndianRupee, TrendingUp, Calendar, ArrowRight, ShieldCheck, Pencil, 
  Sparkle, Lock 
} from "lucide-react"
import { YoutubeIcon, TwitterIcon, InstagramIcon } from "@/components/ui/brand-icons"

// Dynamic Metadata Generator
export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  
  const { data: profile } = await supabase
    .from("influencer_profiles")
    .select("user_id")
    .or(`id.eq.${id},user_id.eq.${id}`)
    .maybeSingle()

  if (!profile) return { title: "Influencer Profile | BrandLore" }

  const { data: u } = await supabase
    .from("users")
    .select("full_name")
    .eq("id", profile.user_id)
    .maybeSingle()

  const name = u?.full_name ?? "Influencer"
  return {
    title: `${name} - Premium Influencer Media Kit | BrandLore`,
    description: `View ${name}'s audience reach, engagement rates, social specs, past partnerships, and pricing metrics.`
  }
}

export default async function PublicInfluencerProfilePage({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id: influencerId } = await params
  const supabase = await createClient()

  // 1. Fetch influencer profile and auth user concurrently
  const [profileResult, authResult] = await Promise.all([
    supabase
      .from("influencer_profiles")
      .select("id, user_id, bio, city, languages, niches, content_types, avg_engagement_rate, is_available")
      .or(`id.eq.${influencerId},user_id.eq.${influencerId}`)
      .maybeSingle(),
    supabase.auth.getUser(),
  ])

  const { data: profile } = profileResult
  const { data: { user } } = authResult

  if (!profile) return notFound()

  // 2. Fetch target user, socials, collaborations, and visitor concurrently
  const [targetUserResult, socialsResult, collaborationsResult, visitorResult] = await Promise.all([
    supabase
      .from("users")
      .select("id, full_name, avatar_url, role")
      .eq("id", profile.user_id)
      .maybeSingle(),
    supabase
      .from("influencer_socials")
      .select("platform, profile_url, follower_count")
      .eq("influencer_id", profile.user_id),
    supabase
      .from("influencer_collaborations")
      .select("brand_name, work_type, year, description")
      .eq("influencer_id", profile.user_id),
    user
      ? supabase
          .from("users")
          .select("role")
          .eq("id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const { data: targetUser } = targetUserResult
  const { data: socials } = socialsResult
  const { data: collaborations } = collaborationsResult
  const { data: visitor } = visitorResult

  if (!targetUser || targetUser.role !== "influencer") return notFound()

  let visitorRole: string | null = null
  let isOwnProfile = false

  if (user) {
    visitorRole = visitor?.role ?? null
    isOwnProfile = user.id === targetUser.id
  }

  // Formatting helpers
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
      case "twitter/x":
      case "x": return <TwitterIcon className="w-4 h-4 text-slate-800 shrink-0 fill-current" />
      default: return <Globe className="w-4 h-4 text-slate-500 shrink-0" />
    }
  }

  const isBrand = visitorRole === "brand" || visitorRole === "business"
  const isManager = visitorRole === "manager"

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      
      {/* Banner Backdrop */}
      <div className="relative h-48 md:h-64 w-full bg-[#0F0F0F] overflow-hidden">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.4'/%3E%3C/svg%3E")`,
          }}
        />
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500" />
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* HEADER SECTION */}
        <div className="relative -mt-14 md:-mt-16 mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="flex items-end gap-5">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden border-4 border-[#F7F6F3] shadow-xl bg-amber-100 shrink-0">
              {targetUser?.avatar_url ? (
                <Image src={targetUser.avatar_url} alt={targetUser.full_name || "Avatar"} width={128} height={128} className="w-full h-full object-cover" priority />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-white text-3xl font-bold">
                  {targetUser?.full_name?.charAt(0) ?? "I"}
                </div>
              )}
            </div>
            <div className="pb-1">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-bold text-black leading-tight tracking-tight animate-fade-in"
                  style={{ fontFamily: "'Georgia', serif" }}>
                  {targetUser?.full_name}
                </h1>
                {profile?.is_available ? (
                  <Badge className="bg-emerald-500 text-white font-bold text-[10px]">Available</Badge>
                ) : (
                  <Badge variant="secondary" className="bg-slate-200 text-slate-600 font-bold text-[10px]">Currently Unavailable</Badge>
                )}
              </div>
              {profile?.city && (
                <p className="flex items-center gap-1 text-xs md:text-sm text-[#6B6B6B] mt-1.5 font-semibold">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  {profile.city}
                </p>
              )}
            </div>
          </div>

          {/* Quick Action Top Right trigger */}
          <div className="shrink-0 flex gap-2">
            {isOwnProfile && (
              <Link href="/influencer/profile/edit">
                <Button className="rounded-xl bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white font-bold">
                  <Pencil className="w-4 h-4 mr-2" />
                  Edit Specs
                </Button>
              </Link>
            )}
            {isBrand && profile?.is_available && (
              <Link href={`/brand/influencers/${targetUser.id}/enquire`}>
                <Button className="rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold">
                  Book Campaign Spot
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* PROFILE CRADLES */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8 pb-24">
          
          {/* LEFT PANELS */}
          <div className="space-y-8">
            
            {/* Engagement card */}
            <div className="grid grid-cols-1 gap-4">
              <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm p-6 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#9B9B9B]">Engagement Rate</p>
                  <h3 className="text-3xl font-extrabold text-emerald-600 mt-1 flex items-center">
                    {profile?.avg_engagement_rate ?? "N/A"}
                    {profile?.avg_engagement_rate !== null && <span className="text-xl ml-0.5">%</span>}
                  </h3>
                  <p className="text-[9px] text-[#6B6B6B] mt-0.5">Average audience interaction</p>
                </div>
                <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100/50 text-emerald-600">
                  <Sparkle className="w-6 h-6" />
                </div>
              </Card>
            </div>

            {/* Profile Bio */}
            {profile?.bio && (
              <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-6 shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-3">About Creator</h3>
                <p className="text-sm leading-relaxed text-[#3B3B3B]">{profile.bio}</p>
              </Card>
            )}

            {/* SOCIAL MEDIA SECTION */}
            <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-6 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-5">Social Reach</h3>
              {socials && socials.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {socials.map((s, idx) => (
                    <a 
                      key={idx} 
                      href={s.profile_url} 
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
                          <p className="text-[10px] text-amber-600 font-bold group-hover:underline">Visit profile →</p>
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
                <p className="text-sm text-[#9B9B9B] italic text-center py-6">No connected social channels declared.</p>
              )}
            </Card>

            {/* PAST COLLABORATIONS SECTION */}
            <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-6 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-5">Past Collaborations</h3>
              {collaborations && collaborations.length > 0 ? (
                <div className="space-y-4">
                  {collaborations.map((col: any, idx: number) => (
                    <div key={idx} className="flex gap-4 p-4 border border-[#E8E5DF] rounded-xl bg-[#F7F6F3]/50 hover:bg-white transition-all shadow-sm">
                      <div className="w-10 h-10 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center font-extrabold text-amber-700 shrink-0 uppercase text-xs">
                        {col.brand_name?.charAt(0) ?? "B"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h4 className="font-bold text-sm text-[#0F0F0F] truncate">{col.brand_name}</h4>
                          <span className="text-xs text-amber-600 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-100 text-[10px]">
                            {col.work_type}
                          </span>
                          <span className="text-[10px] text-[#9B9B9B] font-semibold">({col.year})</span>
                        </div>
                        {col.description && (
                          <p className="text-xs text-[#6B6B6B] mt-1.5 leading-relaxed">{col.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#9B9B9B] italic text-center py-6">No brand campaign history logged.</p>
              )}
            </Card>

          </div>

          {/* RIGHT PANELS */}
          <div className="space-y-6">
            
            {/* NICHES, CONTENT TYPES, LANGUAGES BADGES */}
            <Card className="border border-[#E8E5DF] rounded-2xl bg-white p-5 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-4">Creator Specifications</h4>
              
              <div className="space-y-5">
                {/* Niches */}
                <div>
                  <p className="text-[9px] font-bold text-[#6B6B6B] uppercase tracking-wider mb-2">Category Niches</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile?.niches && profile.niches.length > 0 ? (
                      profile.niches.map((n: string) => (
                        <Badge key={n} variant="secondary" className="rounded-lg bg-amber-50 text-amber-700 border border-amber-200/50 text-[10px] px-2.5 py-0.5 font-bold">
                          {n}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs italic text-[#9B9B9B]">None set</span>
                    )}
                  </div>
                </div>

                {/* Formats */}
                <div>
                  <p className="text-[9px] font-bold text-[#6B6B6B] uppercase tracking-wider mb-2">Content Types</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile?.content_types && profile.content_types.length > 0 ? (
                      profile.content_types.map((c: string) => (
                        <Badge key={c} variant="outline" className="rounded-lg border-[#E8E5DF] text-[#6B6B6B] text-[10px] px-2 py-0.5 font-semibold">
                          {c}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs italic text-[#9B9B9B]">None set</span>
                    )}
                  </div>
                </div>

                {/* Languages */}
                <div>
                  <p className="text-[9px] font-bold text-[#6B6B6B] uppercase tracking-wider mb-2">Languages Spoken</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profile?.languages && profile.languages.length > 0 ? (
                      profile.languages.map((l: string) => (
                        <Badge key={l} variant="outline" className="rounded-lg border-[#E8E5DF] text-[#6B6B6B] text-[10px] px-2 py-0.5 font-semibold">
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

            {/* BOTTOM ENQUIRE CTA WIDGET */}
            <Card className="border border-amber-300 bg-amber-50/10 p-5 shadow-sm rounded-2xl">
              <h4 className="text-sm font-bold text-black flex items-center gap-1.5" style={{ fontFamily: "'Georgia', serif" }}>
                <Sparkle className="w-4 h-4 text-amber-500 fill-amber-500" />
                Book Partnership
              </h4>
              <p className="text-xs text-muted-foreground mt-1.5 leading-normal mb-4">
                Connect directly with top verified creators for your brand campaigns.
              </p>

              {/* Personal Creator edit trigger */}
              {isOwnProfile ? (
                <Link href="/influencer/profile/edit" className="block">
                  <Button className="w-full h-11 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white rounded-xl font-bold transition-all text-xs flex items-center justify-center">
                    <Pencil className="w-4 h-4 mr-2" /> Edit Creator Media Specs
                  </Button>
                </Link>
              ) : isBrand ? (
                profile?.is_available ? (
                  <Link href={`/brand/influencers/${targetUser.id}/enquire`} className="block">
                    <Button className="w-full h-11 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white rounded-xl font-bold transition-all text-xs flex items-center justify-center">
                      Enquire & Unlock <ArrowRight className="w-4 h-4 ml-1.5" />
                    </Button>
                  </Link>
                ) : (
                  <Button disabled className="w-full h-11 bg-slate-200 text-slate-500 rounded-xl font-bold text-xs flex items-center justify-center cursor-not-allowed">
                    <Lock className="w-4 h-4 mr-2" /> Booking Busy
                  </Button>
                )
              ) : user ? (
                <div className="space-y-2">
                  <Button disabled className="w-full h-11 bg-slate-100 text-slate-400 rounded-xl text-xs font-semibold flex items-center justify-center cursor-not-allowed">
                    Only Brands can Book
                  </Button>
                  {isManager && (
                    <Link href={`/manager/influencer/${targetUser.id}`} className="block">
                      <Button className="w-full h-11 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold transition-all text-xs flex items-center justify-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" /> Supervise Creator
                      </Button>
                    </Link>
                  )}
                </div>
              ) : (
                <Link href="/login" className="block">
                  <Button className="w-full h-11 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white rounded-xl font-bold transition-all text-xs flex items-center justify-center">
                    Login to Enquire
                  </Button>
                </Link>
              )}
            </Card>

          </div>

        </div>

      </div>
    </div>
  )
}

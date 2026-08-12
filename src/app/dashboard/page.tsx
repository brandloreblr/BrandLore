import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { MapPin, Pencil, Briefcase, Trophy } from "lucide-react"

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: userData } = await supabase
    .from("users")
    .select("id, role, avatar_url, full_name")
    .eq("id", user.id)
    .single()

  if (userData?.role === "manager") redirect("/manager/dashboard")
  else if (userData?.role === "brand" || userData?.role === "business") redirect("/brand/profile")
  else if (userData?.role === "influencer") redirect("/influencer/profile")
  else if (userData?.role === "freelancer") redirect(`/profile/${userData?.id}`)

  const { data: profile } = await supabase
    .from("profiles")
    .select("title, location, skills")
    .eq("user_id", user.id)
    .maybeSingle()

  const { data: projects } = await supabase
    .from("projects")
    .select("id, image_url, title, description")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })

  const { data: experiences } = await supabase
    .from("experiences")
    .select("id, role, company, duration")
    .eq("user_id", user.id)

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
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500" />
        <div className="absolute top-8 right-12 w-40 h-40 rounded-full border border-white/5" />
        <div className="absolute top-16 right-24 w-20 h-20 rounded-full border border-white/5" />
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Avatar + Name */}
        <div className="relative -mt-14 md:-mt-16 mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="flex items-end gap-5">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden border-4 border-[#F7F6F3] shadow-xl bg-amber-100 shrink-0">
              {userData?.avatar_url ? (
                <Image src={userData.avatar_url} alt={userData.full_name ?? "Avatar"} width={128} height={128} className="w-full h-full object-cover" priority />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-amber-300 to-orange-400 flex items-center justify-center text-white text-3xl font-bold">
                  {userData?.full_name?.charAt(0) ?? "F"}
                </div>
              )}
            </div>
            <div className="pb-1 hidden sm:block">
              <h1 className="text-3xl md:text-4xl font-bold text-black leading-tight tracking-tight"
                style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}>
                {userData?.full_name}
              </h1>
              <p className="text-xs text-black font-semibold mt-0.5 tracking-widest uppercase">
                {profile?.title || "Freelancer"}
              </p>
              {profile?.location && (
                <p className="flex items-center gap-1 text-sm text-[#6B6B6B] mt-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {profile.location}
                </p>
              )}
            </div>
          </div>

          <Link href={`/profile/${user.id}`} className="shrink-0">
            <Button variant="outline" className="rounded-xl border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#0F0F0F] hover:text-white transition-colors">
              <Pencil className="w-4 h-4 mr-2" />
              View Profile
            </Button>
          </Link>
        </div>

        {/* Mobile name */}
        <div className="sm:hidden mb-6">
          <h1 className="text-2xl font-bold text-white leading-tight" style={{ fontFamily: "'Georgia', serif" }}>
            {userData?.full_name}
          </h1>
          <p className="text-xs text-amber-500 font-semibold mt-0.5 tracking-widest uppercase">
            {profile?.title || "Freelancer"}
          </p>
        </div>

        {/* No profile prompt */}
        {!profile && (
          <div className="mb-8 bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center">
            <p className="text-sm text-amber-700 font-medium mb-3">Complete your profile to get discovered.</p>
            <Link href="/profile/edit">
              <Button className="bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white rounded-xl">
                Set Up Profile →
              </Button>
            </Link>
          </div>
        )}

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-8 pb-24">
          {/* Left */}
          <div className="space-y-8">
            {/* Projects */}
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <h2 className="text-lg font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>
                    Portfolio
                  </h2>
                </div>
                <Link href="/profile/edit">
                  <Button variant="outline" size="sm" className="rounded-xl text-xs">+ Add Project</Button>
                </Link>
              </div>
              {projects && projects.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {projects.map((p: any) => (
                    <div key={p.id} className="rounded-xl border border-[#E8E5DF] overflow-hidden bg-[#F7F6F3]">
                      {p.image_url && (
                        <div className="aspect-video overflow-hidden relative">
                          <Image src={p.image_url} alt={p.title ?? "Project screenshot"} width={400} height={225} className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div className="p-4">
                        <h3 className="font-bold text-[#0F0F0F] text-sm">{p.title}</h3>
                        {p.description && (
                          <p className="text-xs text-[#6B6B6B] mt-1 line-clamp-2">{p.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#9B9B9B] italic text-center py-6">
                  No projects yet.{" "}
                  <Link href="/projects/new" className="text-amber-600 hover:underline">Add one →</Link>
                </p>
              )}
            </div>

            {/* Experience */}
            {experiences && experiences.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-5">
                  <Briefcase className="w-4 h-4 text-amber-500" />
                  <h2 className="text-lg font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>
                    Experience
                  </h2>
                </div>
                <div className="space-y-4">
                  {experiences.map((exp: any) => (
                    <div key={exp.id} className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-[#0F0F0F] text-sm">{exp.role}</p>
                        <p className="text-xs text-amber-600">{exp.company}</p>
                      </div>
                      <span className="text-xs text-[#9B9B9B] bg-[#F7F6F3] border border-[#E8E5DF] px-2 py-1 rounded-full">
                        {exp.duration}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right sidebar */}
          <div className="space-y-5">
            {/* Skills */}
            {profile?.skills?.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#E8E5DF] p-5 shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-4">Skills</h3>
                <div className="flex flex-wrap gap-2">
                  {profile?.skills?.map((s: string) => (
                    <span key={s} className="text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Quick actions */}
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-4">Quick Actions</h3>
              <div className="space-y-2">
                <Link href="/discover" className="block">
                  <button className="w-full text-sm font-semibold border border-[#0F0F0F] rounded-xl py-2.5 hover:bg-[#0F0F0F] hover:text-white transition-colors">
                    Browse Freelancers
                  </button>
                </Link>
                <Link href="/messages" className="block">
                  <button className="w-full text-sm font-medium text-[#6B6B6B] border border-[#E8E5DF] rounded-xl py-2.5 hover:bg-[#F7F6F3] transition-colors">
                    View Messages
                  </button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
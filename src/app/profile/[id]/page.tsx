import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import Image from "next/image";
import {
  MapPin, Mail, Globe, Pencil,
  Briefcase, GraduationCap, Star, Clock, DollarSign, Languages,
  Link as LinkIcon, GitBranch
} from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function FreelancerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const profileUserId = resolvedParams.id;
  const isOwner = user.id === profileUserId;

  // Fetch user data
  const { data: userData } = await supabase
    .from("users")
    .select("role, full_name, avatar_url")
    .eq("id", profileUserId)
    .single();

  if (!userData) redirect("/dashboard");

  // If brand visiting their own profile page, redirect to brand profile
  if (isOwner && (userData.role === "brand" || userData.role === "business")) {
    redirect("/brand/profile");
  }

  // If not owner and not freelancer, redirect to dashboard
  if (userData.role !== "freelancer" && !isOwner) {
    redirect("/dashboard");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("avatar_url, title, location, availability, bio, skills, languages, portfolio_url, linkedin_url, github_url")
    .eq("user_id", profileUserId)
    .maybeSingle();

  const { data: experiences } = await supabase
    .from("experiences")
    .select("id, role, company, start_date, end_date, is_current, description")
    .eq("user_id", profileUserId)
    .order("start_date", { ascending: false });

  const { data: education } = await supabase
    .from("education")
    .select("id, degree, field, institution, start_year, end_year")
    .eq("user_id", profileUserId)
    .order("start_year", { ascending: false });

  const { data: internships } = await supabase
    .from("internships")
    .select("id, role, company, start_date, end_date, description")
    .eq("user_id", profileUserId)
    .order("start_date", { ascending: false });

  const displayName = userData?.full_name ?? "Freelancer";
  const avatar = profile?.avatar_url || userData?.avatar_url;

  const availabilityLabel: Record<string, string> = {
    available: "Available now",
    part_time: "Available part-time",
    busy: "Not available",
  };

  const availabilityColor: Record<string, string> = {
    available: "bg-green-100 text-green-700 border-green-200",
    part_time: "bg-amber-100 text-amber-700 border-amber-200",
    busy: "bg-red-100 text-red-600 border-red-200",
  };

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      {/* Banner */}
      <div className="relative h-48 md:h-60 w-full bg-[#0F0F0F] overflow-hidden">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.4'/%3E%3C/svg%3E")`,
          }}
        />
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500" />
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Avatar + Name row */}
        <div className="relative -mt-14 md:-mt-16 mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="flex items-end gap-5">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden border-4 border-[#F7F6F3] shadow-xl bg-amber-100 shrink-0 relative">
              {avatar ? (
                <Image src={avatar} alt={displayName} width={128} height={128} className="w-full h-full object-cover" priority />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-amber-300 to-orange-400 flex items-center justify-center text-white text-3xl font-bold">
                  {displayName.charAt(0)}
                </div>
              )}
            </div>
            <div className="pb-1 hidden sm:block">
              <h1
                className="text-3xl md:text-4xl font-bold text-amber-600 mt-20 leading-tight tracking-tight"
                style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
              >
                {displayName}
              </h1>
              {profile?.title && (
                <p className="text-sm text-[#3D3D3D] mt-0.5">{profile.title}</p>
              )}
              <p className="text-xs text-amber-600 font-semibold mt-0.5 tracking-widest uppercase">Freelancer</p>
              {profile?.location && (
                <p className="flex items-center gap-1 text-sm text-[#6B6B6B] mt-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {profile.location}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Availability badge */}
            {profile?.availability && (
              <span className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${availabilityColor[profile.availability] ?? "bg-gray-100 text-gray-600 border-gray-200"}`}>
                {availabilityLabel[profile.availability] ?? profile.availability}
              </span>
            )}
            {isOwner && (
              <Link href="/profile/edit">
                <Button variant="outline" className="rounded-xl border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#0F0F0F] hover:text-white transition-colors">
                  <Pencil className="w-4 h-4 mr-2" />
                  Edit Profile
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Mobile name */}
        <div className="sm:hidden mb-6">
          <h1 className="text-2xl font-bold text-[#0F0F0F] leading-tight" style={{ fontFamily: "'Georgia', serif" }}>
            {displayName}
          </h1>
          {profile?.title && <p className="text-sm text-[#3D3D3D] mt-0.5">{profile.title}</p>}
          <p className="text-xs text-amber-600 font-semibold mt-0.5 tracking-widest uppercase">Freelancer</p>
          {profile?.location && (
            <p className="flex items-center gap-1 text-sm text-[#6B6B6B] mt-1.5">
              <MapPin className="w-3.5 h-3.5" />
              {profile.location}
            </p>
          )}
        </div>

        {/* No profile banner for owner */}
        {isOwner && !profile && (
          <div className="mb-8 bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center">
            <p className="text-sm text-amber-700 font-medium mb-3">
              Your profile isn't set up yet.
            </p>
            <Link href="/profile/edit">
              <Button className="bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white rounded-xl">
                Create Profile →
              </Button>
            </Link>
          </div>
        )}

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-8 pb-24">
          {/* Left column */}
          <div className="space-y-8">
            {/* Bio */}
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
              <h2 className="text-lg font-bold text-[#0F0F0F] mb-4" style={{ fontFamily: "'Georgia', serif" }}>About</h2>
              {profile?.bio ? (
                <p className="text-[#3D3D3D] leading-relaxed text-sm">{profile.bio}</p>
              ) : (
                <p className="text-[#9B9B9B] text-sm italic">No bio added yet.{isOwner && <> <Link href="/profile/edit" className="text-amber-600 hover:underline">Add one →</Link></>}</p>
              )}
            </div>

            {/* Skills */}
            {(profile?.skills?.length > 0) && (
              <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                  <Star className="w-4 h-4 text-amber-500" />
                  <h2 className="text-lg font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Skills</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {profile?.skills?.map((skill: string) => (
                    <span key={skill} className="text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-full">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Experience */}
            {experiences && experiences.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-5">
                  <Briefcase className="w-4 h-4 text-amber-500" />
                  <h2 className="text-lg font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Experience</h2>
                </div>
                <div className="space-y-5">
                  {experiences.map((exp: any, i: number) => (
                    <div key={exp.id ?? i} className={i > 0 ? "pt-5 border-t border-[#F0EDE8]" : ""}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#0F0F0F] text-sm">{exp.role}</p>
                          <p className="text-xs text-amber-600 font-medium mt-0.5">{exp.company}</p>
                        </div>
                        <p className="text-xs text-[#9B9B9B] shrink-0">
                          {exp.start_date ? new Date(exp.start_date).getFullYear() : ""}
                          {exp.end_date ? ` – ${new Date(exp.end_date).getFullYear()}` : exp.is_current ? " – Present" : ""}
                        </p>
                      </div>
                      {exp.description && (
                        <p className="text-xs text-[#6B6B6B] mt-2 leading-relaxed">{exp.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Education */}
            {education && education.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-5">
                  <GraduationCap className="w-4 h-4 text-amber-500" />
                  <h2 className="text-lg font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Education</h2>
                </div>
                <div className="space-y-5">
                  {education.map((edu: any, i: number) => (
                    <div key={edu.id ?? i} className={i > 0 ? "pt-5 border-t border-[#F0EDE8]" : ""}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#0F0F0F] text-sm">{edu.degree}{edu.field ? ` in ${edu.field}` : ""}</p>
                          <p className="text-xs text-amber-600 font-medium mt-0.5">{edu.institution}</p>
                        </div>
                        <p className="text-xs text-[#9B9B9B] shrink-0">
                          {edu.start_year}{edu.end_year ? ` – ${edu.end_year}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Internships */}
            {internships && internships.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-5">
                  <Briefcase className="w-4 h-4 text-amber-500" />
                  <h2 className="text-lg font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Internships</h2>
                </div>
                <div className="space-y-5">
                  {internships.map((int: any, i: number) => (
                    <div key={int.id ?? i} className={i > 0 ? "pt-5 border-t border-[#F0EDE8]" : ""}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#0F0F0F] text-sm">{int.role}</p>
                          <p className="text-xs text-amber-600 font-medium mt-0.5">{int.company}</p>
                        </div>
                        <p className="text-xs text-[#9B9B9B] shrink-0">
                          {int.start_date ? new Date(int.start_date).getFullYear() : ""}
                          {int.end_date ? ` – ${new Date(int.end_date).getFullYear()}` : ""}
                        </p>
                      </div>
                      {int.description && (
                        <p className="text-xs text-[#6B6B6B] mt-2 leading-relaxed">{int.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right sidebar */}
          <div className="space-y-5">
            {/* Rate + Availability */}
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-4">Details</h3>
              <div className="space-y-3">
                {profile?.availability && (
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-amber-500" />
                    <span className="text-xs text-[#3D3D3D]">
                      {availabilityLabel[profile.availability] ?? profile.availability}
                    </span>
                  </div>
                )}
                {profile?.languages?.length > 0 && (
                  <div className="flex items-start gap-2.5">
                    <Languages className="w-4 h-4 text-amber-500 mt-0.5" />
                    <span className="text-xs text-[#3D3D3D]">{profile?.languages?.join(", ")}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Links */}
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-4">Links</h3>
              <div className="space-y-3">
                {(isOwner && user?.email) && (
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-amber-500" />
                    <span className="text-xs text-[#3D3D3D] truncate">{user.email}</span>
                  </div>
                )}
                {profile?.portfolio_url && (
                  <div className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4 text-amber-500" />
                    <a href={profile.portfolio_url.startsWith("http") ? profile.portfolio_url : `https://${profile.portfolio_url}`}
                      target="_blank" rel="noopener noreferrer"
                      className="text-xs text-amber-600 hover:underline truncate">
                      Portfolio
                    </a>
                  </div>
                )}
                {profile?.linkedin_url && (
                  <div className="flex items-center gap-2.5">
                    <LinkIcon className="w-4 h-4 text-amber-500" />
                    <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer"
                      className="text-xs text-amber-600 hover:underline truncate">
                      LinkedIn
                    </a>
                  </div>
                )}
                {profile?.github_url && (
                  <div className="flex items-center gap-2.5">
                    <GitBranch className="w-4 h-4 text-amber-500" />
                    <a href={profile.github_url} target="_blank" rel="noopener noreferrer"
                      className="text-xs text-amber-600 hover:underline truncate">
                      GitHub
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Quick actions (non-owner) */}
            {!isOwner && (
              <div className="bg-white rounded-2xl border border-[#E8E5DF] p-5 shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-4">Quick Actions</h3>
                <Link href={`/messages?userId=${profileUserId}`} className="block">
                  <button className="w-full text-sm font-semibold border border-[#0F0F0F] rounded-xl py-2.5 hover:bg-[#0F0F0F] hover:text-white transition-colors">
                    Message Freelancer
                  </button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
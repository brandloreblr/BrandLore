import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { MapPin, Mail, Phone, Globe, Building2, Pencil } from "lucide-react";

export default async function BrandProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: userData } = await supabase
    .from("users")
    .select("id, role, avatar_url, full_name")
    .eq("id", user.id)
    .single();

  const isBrand = userData?.role === "brand" || userData?.role === "business";
  if (!isBrand) redirect("/dashboard");

  const { data: brandProfile } = await supabase
    .from("brand_profiles")
    .select("banner_image, profile_image, business_name, location, description, industry, contact_email, phone, website")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      {/* Cover / Banner */}
      <div className="relative h-48 md:h-64 w-full bg-[#0F0F0F] overflow-hidden">
        {brandProfile?.banner_image ? (
          <Image
            src={brandProfile.banner_image}
            alt="Brand banner"
            fill
            className="absolute inset-0 w-full h-full object-cover"
            priority
          />
        ) : (
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.4'/%3E%3C/svg%3E")`,
            }}
          />
        )}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500" />
        <div className="absolute top-8 right-12 w-40 h-40 rounded-full border border-white/5" />
        <div className="absolute top-16 right-24 w-20 h-20 rounded-full border border-white/5" />
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Avatar + Name row */}
        <div className="relative -mt-14 md:-mt-16 mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="flex items-end gap-5">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden border-4 border-[#F7F6F3] shadow-xl bg-amber-100 shrink-0">
              {(brandProfile?.profile_image || userData?.avatar_url) ? (
                <Image
                  src={brandProfile?.profile_image || userData?.avatar_url}
                  alt={userData?.full_name ?? "Brand Profile Image"}
                  width={128}
                  height={128}
                  className="w-full h-full object-cover"
                  priority
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-amber-300 to-orange-400 flex items-center justify-center text-white text-3xl font-bold">
                  {(brandProfile?.business_name || userData?.full_name)?.charAt(0) ?? "B"}
                </div>
              )}
            </div>
            <div className="pb-1 hidden sm:block">
              <h1
                className="text-3xl md:text-4xl font-bold text-amber-600 mt-20 leading-tight tracking-tight"
                style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
              >
                {brandProfile?.business_name || userData?.full_name}
              </h1>
              <p className="text-xs text-amber-600 font-semibold mt-0.5 tracking-widest uppercase">Brand</p>
              {brandProfile?.location && (
                <p className="flex items-center gap-1 text-sm text-[#6B6B6B] mt-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {brandProfile.location}
                </p>
              )}
            </div>
          </div>

          <Link href="/brand/profile/edit" className="shrink-0">
            <Button variant="outline" className="rounded-xl border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#0F0F0F] hover:text-white transition-colors">
              <Pencil className="w-4 h-4 mr-2" />
              {brandProfile ? "Edit Profile" : "Create Profile"}
            </Button>
          </Link>
        </div>

        {/* Mobile name */}
        <div className="sm:hidden mb-6">
          <h1 className="text-2xl font-bold text-white leading-tight" style={{ fontFamily: "'Georgia', serif" }}>
            {brandProfile?.business_name || userData?.full_name}
          </h1>
          <p className="text-xs text-amber-600 font-semibold mt-0.5 tracking-widest uppercase">Brand</p>
          {brandProfile?.location && (
            <p className="flex items-center gap-1 text-sm text-[#6B6B6B] mt-1.5">
              <MapPin className="w-3.5 h-3.5" />
              {brandProfile.location}
            </p>
          )}
        </div>

        {/* No profile banner */}
        {!brandProfile && (
          <div className="mb-8 bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center">
            <p className="text-sm text-amber-700 font-medium mb-3">
              Your brand profile isn't set up yet.
            </p>
            <Link href="/brand/profile/edit">
              <Button className="bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white rounded-xl">
                Create Profile →
              </Button>
            </Link>
          </div>
        )}

        {/* Main content */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-8 pb-24">
          <div className="space-y-8">
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <Building2 className="w-4 h-4 text-amber-500" />
                <h2 className="text-lg font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>
                  About
                </h2>
              </div>
              {brandProfile?.description ? (
                <p className="text-[#3D3D3D] leading-relaxed text-sm">{brandProfile.description}</p>
              ) : (
                <p className="text-[#9B9B9B] text-sm italic">
                  No description added yet.{" "}
                  <Link href="/brand/profile/edit" className="text-amber-600 hover:underline">Add one →</Link>
                </p>
              )}
            </div>

            {brandProfile?.industry && (
              <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-sm">
                <h2 className="text-lg font-bold text-[#0F0F0F] mb-3" style={{ fontFamily: "'Georgia', serif" }}>
                  Industry
                </h2>
                <span className="text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-full">
                  {brandProfile.industry}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#9B9B9B] mb-4">Contact Info</h3>
              <div className="space-y-3">
                {(brandProfile?.contact_email || user?.email) && (
                  <ContactRow
                    icon={<Mail className="w-4 h-4 text-amber-500" />}
                    value={brandProfile?.contact_email || user.email}
                  />
                )}
                {brandProfile?.phone && (
                  <ContactRow
                    icon={<Phone className="w-4 h-4 text-amber-500" />}
                    value={brandProfile.phone}
                  />
                )}
                {brandProfile?.website && (
                  <ContactRow
                    icon={<Globe className="w-4 h-4 text-amber-500" />}
                    value={brandProfile.website}
                    href={brandProfile.website}
                  />
                )}
                {brandProfile?.location && (
                  <ContactRow
                    icon={<MapPin className="w-4 h-4 text-amber-500" />}
                    value={brandProfile.location}
                  />
                )}
                {!brandProfile && (
                  <p className="text-xs text-[#9B9B9B] italic">No contact details yet.</p>
                )}
              </div>
            </div>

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
  );
}
function ContactRow({ icon, value, href }: { icon: React.ReactNode; value: string; href?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      {icon}
      {href ? (
        
         <a href={href.startsWith("http") ? href : `https://${href}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-amber-600 hover:underline truncate"
        >
          {value}
        </a>
      ) : (
        <span className="text-xs text-[#3D3D3D] truncate">{value}</span>
      )}
    </div>
  );
}
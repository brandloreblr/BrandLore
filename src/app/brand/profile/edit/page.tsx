"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Building2, MapPin, Mail, Phone, Globe, Tag, ImageIcon } from "lucide-react"

const INDUSTRIES = [
  "Fashion & Apparel",
  "Food & Beverage",
  "Technology",
  "Health & Wellness",
  "Beauty & Cosmetics",
  "Media & Entertainment",
  "E-commerce & Retail",
  "Finance & Fintech",
  "Education",
  "Real Estate",
  "Travel & Hospitality",
  "Sports & Fitness",
  "Non-profit",
  "Other",
]

export default function BrandProfileEditPage() {
  const router = useRouter()
  const supabase = createClient()

  const [fetching, setFetching] = useState(true)
  const [loading, setLoading] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [isNew, setIsNew] = useState(false)

  // Form fields
  const [businessName, setBusinessName] = useState("")
  const [description, setDescription] = useState("")
  const [location, setLocation] = useState("")
  const [contactEmail, setContactEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [website, setWebsite] = useState("")
  const [industry, setIndustry] = useState("")

  // Image state
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null)
  const [bannerImageFile, setBannerImageFile] = useState<File | null>(null)
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null)
  const [bannerImagePreview, setBannerImagePreview] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push("/login"); return }

      const { data: userData } = await supabase
        .from("users").select("role").eq("id", user.id).single()

      const isBrand = userData?.role === "brand" || userData?.role === "business"
      if (!isBrand) { router.push("/dashboard"); return }

      setUserId(user.id)

      const { data: bp } = await supabase
        .from("brand_profiles")
        .select("business_name, description, location, contact_email, phone, website, industry, profile_image, banner_image")
        .eq("user_id", user.id)
        .maybeSingle()

      if (bp) {
        setBusinessName(bp.business_name || "")
        setDescription(bp.description || "")
        setLocation(bp.location || "")
        setContactEmail(bp.contact_email || "")
        setPhone(bp.phone || "")
        setWebsite(bp.website || "")
        setIndustry(bp.industry || "")
        if (bp.profile_image) setProfileImagePreview(bp.profile_image)
        if (bp.banner_image) setBannerImagePreview(bp.banner_image)
        setIsNew(false)
      } else {
        setIsNew(true)
      }

      setFetching(false)
    }
    load()
  }, [])

  const uploadImage = async (file: File, bucket: string, userId: string): Promise<string> => {
    const ext = file.name.split(".").pop()
    const path = `${userId}/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true })
    if (error) throw error
    const { data } = supabase.storage.from(bucket).getPublicUrl(path)
    return data.publicUrl
  }

 

  const handleSave = async (e: React.FormEvent) => {
    
    e.preventDefault()
    if (!userId) return
    setLoading(true)

    const { data: { user } } = await supabase.auth.getUser()
    console.log("saving as:", user?.id, "payload user_id:", userId)

    try {
      let profileImageUrl: string | undefined
      let bannerImageUrl: string | undefined

      if (profileImageFile) {
        profileImageUrl = await uploadImage(profileImageFile, "brand_profiles", userId)
      }
      if (bannerImageFile) {
        bannerImageUrl = await uploadImage(bannerImageFile, "brand_profiles", userId)
      }

      const payload = {
        user_id: userId,
        business_name: businessName.trim(),
        description: description.trim(),
        location: location.trim(),
        contact_email: contactEmail.trim(),
        phone: phone.trim(),
        website: website.trim(),
        industry,
        ...(profileImageUrl && { profile_image: profileImageUrl }),
        ...(bannerImageUrl && { banner_image: bannerImageUrl }),
        updated_at: new Date().toISOString(),
      }

      const { error } = await supabase
        .from("brand_profiles")
        .upsert(payload, { onConflict: "user_id" })

      if (error) throw error

      router.push("/brand/profile")
      router.refresh()
    } catch (err: any) {
      alert("Error saving: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  if (fetching) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <form onSubmit={handleSave} className="min-h-screen bg-[#F7F6F3]">
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1
              className="text-2xl font-bold text-[#0F0F0F]"
              style={{ fontFamily: "'Georgia', serif" }}
            >
              {isNew ? "Create Brand Profile" : "Edit Brand Profile"}
            </h1>
            <p className="text-sm text-[#9B9B9B] mt-0.5">
              {isNew
                ? "Set up your profile to start hiring freelancers"
                : "Keep your profile updated to attract top talent"}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white"
            >
              {loading ? "Saving..." : isNew ? "Create Profile" : "Save Changes"}
            </Button>
          </div>
        </div>

        {/* Images */}
        <Card className="border-[#E8E5DF] shadow-sm rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#0F0F0F]">
              <ImageIcon className="w-4 h-4 text-amber-500" />
              Profile Images
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Profile Photo */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                Profile Photo
              </Label>
              {profileImagePreview && (
                <img
                  src={profileImagePreview}
                  alt="Profile preview"
                  className="w-20 h-20 rounded-xl object-cover mb-2 border border-[#E8E5DF]"
                />
              )}
              <Input
                type="file"
                accept="image/*"
                className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/30"
                onChange={e => {
                  const f = e.target.files?.[0] ?? null
                  setProfileImageFile(f)
                  if (f) setProfileImagePreview(URL.createObjectURL(f))
                }}
              />
            </div>

            {/* Banner Image */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                Banner Image
              </Label>
              {bannerImagePreview && (
                <img
                  src={bannerImagePreview}
                  alt="Banner preview"
                  className="w-full h-28 rounded-xl object-cover mb-2 border border-[#E8E5DF]"
                />
              )}
              <Input
                type="file"
                accept="image/*"
                className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/30"
                onChange={e => {
                  const f = e.target.files?.[0] ?? null
                  setBannerImageFile(f)
                  if (f) setBannerImagePreview(URL.createObjectURL(f))
                }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Business Info */}
        <Card className="border-[#E8E5DF] shadow-sm rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#0F0F0F]">
              <Building2 className="w-4 h-4 text-amber-500" />
              Business Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                Business Name <span className="text-amber-500">*</span>
              </Label>
              <Input
                required
                autoComplete="off"
                value={businessName}
                onChange={e => setBusinessName(e.target.value)}
                placeholder="e.g. Acme Studios"
                className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/30"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                Description
              </Label>
              <Textarea
                autoComplete="off"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Tell freelancers what your brand does, your values, and the kind of work you're looking for..."
                rows={4}
                className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/30 resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide flex items-center gap-1">
                <Tag className="w-3 h-3" /> Industry
              </Label>
              <select
                value={industry}
                onChange={e => setIndustry(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#E8E5DF] rounded-xl bg-white
                  focus:outline-none focus:ring-2 focus:ring-amber-400/30 text-[#3D3D3D]"
              >
                <option value="">Select industry…</option>
                {INDUSTRIES.map(i => (
                  <option key={i} value={i}>{i}</option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Location */}
        <Card className="border-[#E8E5DF] shadow-sm rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#0F0F0F]">
              <MapPin className="w-4 h-4 text-amber-500" />
              Location
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                City / Country
              </Label>
              <Input
                autoComplete="off"
                value={location}
                onChange={e => setLocation(e.target.value)}
                placeholder="e.g. Mumbai, India"
                className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/30"
              />
            </div>
          </CardContent>
        </Card>

        {/* Contact */}
        <Card className="border-[#E8E5DF] shadow-sm rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#0F0F0F]">
              <Mail className="w-4 h-4 text-amber-500" />
              Contact Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide flex items-center gap-1">
                <Mail className="w-3 h-3" /> Contact Email
              </Label>
              <Input
                type="email"
                autoComplete="off"
                value={contactEmail}
                onChange={e => setContactEmail(e.target.value)}
                placeholder="hello@yourbrand.com"
                className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/30"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide flex items-center gap-1">
                <Phone className="w-3 h-3" /> Phone (optional)
              </Label>
              <Input
                type="tel"
                autoComplete="off"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/30"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide flex items-center gap-1">
                <Globe className="w-3 h-3" /> Website (optional)
              </Label>
              <Input
                type="url"
                autoComplete="off"
                value={website}
                onChange={e => setWebsite(e.target.value)}
                placeholder="https://yourbrand.com"
                className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/30"
              />
            </div>
          </CardContent>
        </Card>

        {/* Bottom save */}
        <div className="flex justify-end pb-10">
          <Button
            type="submit"
            size="lg"
            disabled={loading}
            className="rounded-xl bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white px-8"
          >
            {loading ? "Saving..." : isNew ? "Create Profile" : "Save All Changes"}
          </Button>
        </div>

      </div>
    </form>
  )
}
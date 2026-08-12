"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { 
  Plus, Trash2, ArrowLeft, Save, Sparkles, 
  Globe, Info 
} from "lucide-react"
import Link from "next/link"

interface Social {
  platform: string
  profile_url: string
  follower_count: number
}

interface Collab {
  brand_name: string
  work_type: string
  year: string
  description: string
}

interface Profile {
  bio: string
  city: string
  languages: string[]
  niches: string[]
  content_types: string[]
  avg_engagement_rate: number
  is_available: boolean
}

interface Props {
  userId: string
  initialProfile: Profile
  initialSocials: Social[]
  initialCollaborations: Collab[]
}

const PREDEFINED_NICHES = [
  "Fashion", "Beauty", "Travel", "Fitness", "Technology", 
  "Food", "Lifestyle", "Gaming", "Business & Finance", "Education"
]

const PREDEFINED_FORMATS = [
  "Reels", "YouTube Videos", "Short-form Videos", "Sponsored Posts", 
  "Story Posts", "Blog Posts", "Event Appearances"
]

const PREDEFINED_LANGUAGES = [
  "English", "Hindi", "Punjabi", "Bengali", "Tamil", "Telugu", "Spanish"
]

export default function EditProfileForm({
  userId,
  initialProfile,
  initialSocials,
  initialCollaborations
}: Props) {
  const router = useRouter()
  const supabase = createClient()

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  // Form states
  const [bio, setBio] = useState(initialProfile.bio)
  const [city, setCity] = useState(initialProfile.city)
  const [engagementRate, setEngagementRate] = useState(initialProfile.avg_engagement_rate)
  const [isAvailable, setIsAvailable] = useState(initialProfile.is_available)

  // Array / Tag states
  const [selectedNiches, setSelectedNiches] = useState<string[]>(initialProfile.niches)
  const [selectedFormats, setSelectedFormats] = useState<string[]>(initialProfile.content_types)
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(initialProfile.languages)

  // Dynamic lists
  const [socials, setSocials] = useState<Social[]>(initialSocials)
  const [collaborations, setCollaborations] = useState<Collab[]>(initialCollaborations)

  // Tag toggle helpers
  const toggleNiche = (niche: string) => {
    setSelectedNiches(prev => 
      prev.includes(niche) ? prev.filter(n => n !== niche) : [...prev, niche]
    )
  }

  const toggleFormat = (format: string) => {
    setSelectedFormats(prev => 
      prev.includes(format) ? prev.filter(f => f !== format) : [...prev, format]
    )
  }

  const toggleLanguage = (lang: string) => {
    setSelectedLanguages(prev => 
      prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang]
    )
  }

  // Social account dynamic rows
  const addSocialRow = () => {
    setSocials([...socials, { platform: "instagram", profile_url: "", follower_count: 0 }])
  }

  const updateSocialRow = (index: number, key: keyof Social, value: any) => {
    const next = [...socials]
    next[index] = { ...next[index], [key]: value }
    setSocials(next)
  }

  const removeSocialRow = (index: number) => {
    setSocials(socials.filter((_, i) => i !== index))
  }

  // Collab dynamic rows
  const addCollabRow = () => {
    setCollaborations([
      ...collaborations, 
      { brand_name: "", work_type: "Sponsored Post", year: new Date().getFullYear().toString(), description: "" }
    ])
  }

  const updateCollabRow = (index: number, key: keyof Collab, value: any) => {
    const next = [...collaborations]
    next[index] = { ...next[index], [key]: value }
    setCollaborations(next)
  }

  const removeCollabRow = (index: number) => {
    setCollaborations(collaborations.filter((_, i) => i !== index))
  }

  // Save handler
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError("")

    try {
      // 1. Upsert influencer profile
      const { error: profileError } = await supabase
        .from("influencer_profiles")
        .upsert({
          user_id: userId,
          bio,
          city,
          languages: selectedLanguages,
          niches: selectedNiches,
          content_types: selectedFormats,
          avg_engagement_rate: Number(engagementRate),
          is_available: isAvailable
        })
      if (profileError) throw profileError

      // 2. Refresh social accounts
      const { error: deleteSocialsError } = await supabase
        .from("influencer_socials")
        .delete()
        .eq("influencer_id", userId)
      if (deleteSocialsError) throw deleteSocialsError

      if (socials.length > 0) {
        const socialInserts = socials
          .filter(s => s.profile_url.trim() !== "")
          .map(s => ({
            influencer_id: userId,
            platform: s.platform,
            profile_url: s.profile_url,
            follower_count: Number(s.follower_count)
          }))
        if (socialInserts.length > 0) {
          const { error: insertSocialsError } = await supabase
            .from("influencer_socials")
            .insert(socialInserts)
          if (insertSocialsError) throw insertSocialsError
        }
      }

      // 3. Refresh collaborations
      const { error: deleteCollabsError } = await supabase
        .from("influencer_collaborations")
        .delete()
        .eq("influencer_id", userId)
      if (deleteCollabsError) throw deleteCollabsError

      if (collaborations.length > 0) {
        const collabInserts = collaborations
          .filter(c => c.brand_name.trim() !== "")
          .map(c => ({
            influencer_id: userId,
            brand_name: c.brand_name,
            work_type: c.work_type,
            year: Number(c.year) || new Date().getFullYear(),
            description: c.description
          }))
        if (collabInserts.length > 0) {
          const { error: insertCollabsError } = await supabase
            .from("influencer_collaborations")
            .insert(collabInserts)
          if (insertCollabsError) throw insertCollabsError
        }
      }

      // Successful redirect
      router.push("/influencer/dashboard")
      router.refresh()
    } catch (err: any) {
      console.error(err)
      setError(err.message || "Failed to save profile. Please verify your fields.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 pb-24">
      {error && (
        <div className="bg-rose-50 text-rose-700 p-4 rounded-xl text-sm border border-rose-100 font-medium">
          {error}
        </div>
      )}

      {/* CARD 1: Core Media Profile */}
      <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
        <CardHeader>
          <CardTitle style={{ fontFamily: "'Georgia', serif" }}>Media Card Identity</CardTitle>
          <CardDescription>Configure pricing, city location, and availability tags.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                Average Engagement Rate (%)
              </Label>
              <Input
                type="number"
                step="0.01"
                placeholder="4.25"
                value={engagementRate}
                onChange={e => setEngagementRate(Number(e.target.value))}
                min={0}
                max={100}
                required
                className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40 focus-visible:border-amber-400"
              />
              <p className="text-[10px] text-muted-foreground">E.g., 5.5 for a 5.5% engagement calculation.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
                Base City Location
              </Label>
              <Input
                placeholder="Mumbai, India"
                value={city}
                onChange={e => setCity(e.target.value)}
                required
                className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40 focus-visible:border-amber-400"
              />
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl border bg-slate-50/50">
              <div className="space-y-0.5">
                <Label className="text-sm font-bold text-[#0F0F0F]">Open for Bookings</Label>
                <p className="text-xs text-muted-foreground">Display as "Available" to discoverable brands.</p>
              </div>
              <Switch
                checked={isAvailable}
                onCheckedChange={setIsAvailable}
                className="data-[state=checked]:bg-amber-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
              Creator Bio
            </Label>
            <Textarea
              placeholder="Tell brands about your style, core audience, and post frequency..."
              value={bio}
              onChange={e => setBio(e.target.value)}
              required
              rows={4}
              className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/40 focus-visible:border-amber-400 resize-none"
            />
          </div>
        </CardContent>
      </Card>

      {/* CARD 2: Specializations */}
      <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
        <CardHeader>
          <CardTitle style={{ fontFamily: "'Georgia', serif" }}>Niches & Languages</CardTitle>
          <CardDescription>Select matching category tags to filter brand searches.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
              Category Niches (Select all that apply)
            </Label>
            <div className="flex flex-wrap gap-2 pt-1">
              {PREDEFINED_NICHES.map(niche => {
                const active = selectedNiches.includes(niche)
                return (
                  <button
                    key={niche}
                    type="button"
                    onClick={() => toggleNiche(niche)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                      active 
                        ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                        : "bg-white text-[#6B6B6B] border-[#E8E5DF] hover:border-[#C8C5BF]"
                    }`}
                  >
                    {niche}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
              Content Formats (Select all that apply)
            </Label>
            <div className="flex flex-wrap gap-2 pt-1">
              {PREDEFINED_FORMATS.map(format => {
                const active = selectedFormats.includes(format)
                return (
                  <button
                    key={format}
                    type="button"
                    onClick={() => toggleFormat(format)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                      active 
                        ? "bg-[#0F0F0F] text-white border-[#0F0F0F] shadow-sm"
                        : "bg-white text-[#6B6B6B] border-[#E8E5DF] hover:border-[#C8C5BF]"
                    }`}
                  >
                    {format}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-wide">
              Spoken Languages (Select all that apply)
            </Label>
            <div className="flex flex-wrap gap-2 pt-1">
              {PREDEFINED_LANGUAGES.map(lang => {
                const active = selectedLanguages.includes(lang)
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleLanguage(lang)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                      active 
                        ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                        : "bg-white text-[#6B6B6B] border-[#E8E5DF] hover:border-[#C8C5BF]"
                    }`}
                  >
                    {lang}
                  </button>
                )
              })}
            </div>
          </div>

        </CardContent>
      </Card>

      {/* CARD 3: Social Channels */}
      <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
        <CardHeader className="flex flex-row justify-between items-center">
          <div>
            <CardTitle style={{ fontFamily: "'Georgia', serif" }}>Social Media Channels</CardTitle>
            <CardDescription>Link your platform handles and follower reach.</CardDescription>
          </div>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={addSocialRow}
            className="rounded-xl border-dashed"
          >
            <Plus className="w-4 h-4 mr-1" /> Add Channel
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {socials.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-xl bg-slate-50/50">
              <Globe className="w-6 h-6 text-slate-300 mx-auto mb-2" />
              <p className="text-xs">No channels linked. Add at least one (e.g. Instagram) to get discovered.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {socials.map((s, idx) => (
                <div key={idx} className="flex flex-col sm:flex-row gap-3 p-4 border rounded-xl bg-[#F7F6F3]/30 items-end">
                  
                  <div className="w-full sm:w-1/4 space-y-1">
                    <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Platform</Label>
                    <select
                      value={s.platform}
                      onChange={e => updateSocialRow(idx, "platform", e.target.value)}
                      className="w-full rounded-xl h-11 border border-[#E8E5DF] px-3 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                    >
                      <option value="instagram">Instagram</option>
                      <option value="youtube">YouTube</option>
                      <option value="tiktok">TikTok</option>
                      <option value="twitter">Twitter / X</option>
                    </select>
                  </div>

                  <div className="w-full sm:flex-1 space-y-1">
                    <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Profile Link / Handle</Label>
                    <Input
                      placeholder="https://instagram.com/yourhandle"
                      value={s.profile_url}
                      onChange={e => updateSocialRow(idx, "profile_url", e.target.value)}
                      required
                      className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40 focus-visible:border-amber-400"
                    />
                  </div>

                  <div className="w-full sm:w-1/4 space-y-1">
                    <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Followers Count</Label>
                    <Input
                      type="number"
                      placeholder="50000"
                      value={s.follower_count}
                      onChange={e => updateSocialRow(idx, "follower_count", Number(e.target.value))}
                      min={0}
                      required
                      className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40 focus-visible:border-amber-400"
                    />
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeSocialRow(idx)}
                    className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 h-11 w-11 rounded-xl shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>

                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* CARD 4: Past Partnerships */}
      <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
        <CardHeader className="flex flex-row justify-between items-center">
          <div>
            <CardTitle style={{ fontFamily: "'Georgia', serif" }}>Brand Collaboration History</CardTitle>
            <CardDescription>Showcase top campaigns and works done previously.</CardDescription>
          </div>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={addCollabRow}
            className="rounded-xl border-dashed"
          >
            <Plus className="w-4 h-4 mr-1" /> Add Partnership
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {collaborations.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-xl bg-slate-50/50">
              <Sparkles className="w-6 h-6 text-slate-300 mx-auto mb-2" />
              <p className="text-xs">No past collaborations declared. Add one to show proof of work.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {collaborations.map((col, idx) => (
                <div key={idx} className="p-4 border rounded-xl bg-[#F7F6F3]/30 flex flex-col gap-4 relative">
                  
                  <button
                    type="button"
                    onClick={() => removeCollabRow(idx)}
                    className="absolute top-4 right-4 text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Brand Name</Label>
                      <Input
                        placeholder="E.g. Nike"
                        value={col.brand_name}
                        onChange={e => updateCollabRow(idx, "brand_name", e.target.value)}
                        required
                        className="rounded-xl h-11 border-[#E8E5DF] bg-white focus-visible:ring-amber-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Work Type</Label>
                      <Input
                        placeholder="E.g. Reels Sponsorship"
                        value={col.work_type}
                        onChange={e => updateCollabRow(idx, "work_type", e.target.value)}
                        required
                        className="rounded-xl h-11 border-[#E8E5DF] bg-white focus-visible:ring-amber-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Year Completed</Label>
                      <Input
                        type="number"
                        placeholder="2025"
                        value={col.year}
                        onChange={e => updateCollabRow(idx, "year", e.target.value)}
                        required
                        className="rounded-xl h-11 border-[#E8E5DF] bg-white focus-visible:ring-amber-400"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Description / Deliverable</Label>
                    <Textarea
                      placeholder="Specify campaign goals achieved, metrics, and deliverable content..."
                      value={col.description}
                      onChange={e => updateCollabRow(idx, "description", e.target.value)}
                      rows={2}
                      className="rounded-xl border-[#E8E5DF] bg-white focus-visible:ring-amber-400 resize-none"
                    />
                  </div>

                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* FOOTER BUTTONS */}
      <div className="flex items-center justify-between">
        <Link href="/influencer/dashboard">
          <Button type="button" variant="ghost" className="rounded-xl text-[#6B6B6B] hover:text-[#0F0F0F]">
            <ArrowLeft className="w-4 h-4 mr-2" /> Cancel
          </Button>
        </Link>
        <Button 
          type="submit" 
          disabled={saving}
          className="rounded-xl bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white px-8 h-12 font-bold transition-all flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving changes..." : "Save Creator Profile"}
        </Button>
      </div>

    </form>
  )
}

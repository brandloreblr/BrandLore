"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { 
  Plus, Trash2, ArrowLeft, Save, Sparkles, 
  Globe, Loader2
} from "lucide-react"
import Link from "next/link"
import toast, { Toaster } from "react-hot-toast"

interface Social {
  platform: string
  profile_url: string
  follower_count: number
}

interface Collab {
  brand_name: string
  work_type: string
  year: number
  description: string
}

const PREDEFINED_NICHES = [
  "Fashion", "Tech", "Food", "Travel", "Finance", "Gaming", 
  "Beauty", "Lifestyle", "Education", "Health", "Entertainment", "Sports"
]

const PREDEFINED_FORMATS = [
  "Instagram Reels", "YouTube Videos", "Blog Posts", "YouTube Shorts", 
  "Instagram Stories", "Podcasts", "Twitter/X Threads"
]

const AVAILABLE_PLATFORMS = [
  "Instagram", "YouTube", "Twitter/X", "LinkedIn", "Snapchat", "Pinterest"
]

export default function EditInfluencerProfilePage() {
  const router = useRouter()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)

  const [bio, setBio] = useState("")
  const [city, setCity] = useState("")
  const [languages, setLanguages] = useState<string[]>([])
  const [langInput, setLangInput] = useState("")
  const [engagementRate, setEngagementRate] = useState<number | undefined>(undefined)
  const [isAvailable, setIsAvailable] = useState(true)
  const [selectedNiches, setSelectedNiches] = useState<string[]>([])
  const [selectedFormats, setSelectedFormats] = useState<string[]>([])
  const [socials, setSocials] = useState<Social[]>([])
  const [collaborations, setCollaborations] = useState<Collab[]>([])

  useEffect(() => {
    async function loadData() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) { router.push("/login"); return }
        setUserId(user.id)

        const [profileResult, socialsResult, collabsResult] = await Promise.all([
          supabase
            .from("influencer_profiles")
            .select("bio, city, languages, niches, content_types, avg_engagement_rate, is_available")
            .eq("user_id", user.id)
            .maybeSingle(),
          supabase
            .from("influencer_socials")
            .select("platform, profile_url, follower_count")
            .eq("influencer_id", user.id),
          supabase
            .from("influencer_collaborations")
            .select("brand_name, work_type, year, description")
            .eq("influencer_id", user.id)
        ])

        const { data: profile } = profileResult
        const { data: initialSocials } = socialsResult
        const { data: initialCollaborations } = collabsResult

        if (profile) {
          setBio(profile.bio || "")
          setCity(profile.city || "")
          setLanguages(profile.languages || [])
          setEngagementRate(profile.avg_engagement_rate ?? undefined)
          setIsAvailable(profile.is_available ?? true)
          setSelectedNiches(profile.niches || [])
          setSelectedFormats(profile.content_types || [])
        }
        if (initialSocials) setSocials(initialSocials)
        if (initialCollaborations) setCollaborations(initialCollaborations)

      } catch (err) {
        console.error("Initial load failed:", err)
        toast.error("Failed to load profile specs.")
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const addLanguageTag = () => {
    const input = langInput.trim()
    if (!input || languages.includes(input)) { setLangInput(""); return }
    setLanguages([...languages, input])
    setLangInput("")
  }
  const removeLanguageTag = (lang: string) => setLanguages(languages.filter(l => l !== lang))
  const toggleNiche = (niche: string) => setSelectedNiches(prev => prev.includes(niche) ? prev.filter(n => n !== niche) : [...prev, niche])
  const toggleFormat = (format: string) => setSelectedFormats(prev => prev.includes(format) ? prev.filter(f => f !== format) : [...prev, format])
  const addSocialRow = () => setSocials([...socials, { platform: "Instagram", profile_url: "", follower_count: 0 }])
  const updateSocialRow = (index: number, key: keyof Social, value: any) => { const next = [...socials]; next[index] = { ...next[index], [key]: value }; setSocials(next) }
  const removeSocialRow = (index: number) => setSocials(socials.filter((_, i) => i !== index))
  const addCollabRow = () => setCollaborations([...collaborations, { brand_name: "", work_type: "Sponsored Video", year: new Date().getFullYear(), description: "" }])
  const updateCollabRow = (index: number, key: keyof Collab, value: any) => { const next = [...collaborations]; next[index] = { ...next[index], [key]: value }; setCollaborations(next) }
  const removeCollabRow = (index: number) => setCollaborations(collaborations.filter((_, i) => i !== index))

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setSaving(true)

    const savePromise = async () => {
      const upsertProfile = async () => {
        const { error } = await supabase
          .from("influencer_profiles")
          .upsert({
            user_id: userId, bio, city, languages,
            niches: selectedNiches,
            content_types: selectedFormats,
            avg_engagement_rate: engagementRate !== undefined ? Number(engagementRate) : null,
            is_available: isAvailable
          }, { onConflict: "user_id" })
        if (error) throw error
      }

      const updateSocials = async () => {
        const { error: deleteError } = await supabase.from("influencer_socials").delete().eq("influencer_id", userId)
        if (deleteError) throw deleteError

        const socialRows = socials.filter(s => s.profile_url.trim() !== "").map(s => ({ influencer_id: userId, platform: s.platform, profile_url: s.profile_url, follower_count: Number(s.follower_count) }))
        if (socialRows.length > 0) {
          const { error: insertError } = await supabase.from("influencer_socials").insert(socialRows)
          if (insertError) throw insertError
        }
      }

      const updateCollabs = async () => {
        const { error: deleteError } = await supabase.from("influencer_collaborations").delete().eq("influencer_id", userId)
        if (deleteError) throw deleteError

        const collabRows = collaborations.filter(c => c.brand_name.trim() !== "").map(c => ({ influencer_id: userId, brand_name: c.brand_name, work_type: c.work_type, year: Number(c.year) || new Date().getFullYear(), description: c.description }))
        if (collabRows.length > 0) {
          const { error: insertError } = await supabase.from("influencer_collaborations").insert(collabRows)
          if (insertError) throw insertError
        }
      }

      await Promise.all([
        upsertProfile(),
        updateSocials(),
        updateCollabs(),
      ])
    }

    toast.promise(savePromise(), {
      loading: "Saving creator parameters...",
      success: () => { setSaving(false); router.push("/influencer/profile"); router.refresh(); return "Profile saved!" },
      error: (err: any) => { setSaving(false); return err.message || "Failed to save." }
    })
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#F7F6F3] gap-3">
        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
        <span className="text-xs text-[#6B6B6B] font-semibold">Loading your profile...</span>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      <Toaster position="top-center" />

      {/* ── Edit Page Header Banner ── */}
      <div className="w-full bg-white border-b border-[#E8E5DF] px-4 sm:px-6 lg:px-8 py-5">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#0F0F0F] tracking-tight" style={{ fontFamily: "'Georgia', serif" }}>
              Edit Creator Profile
            </h1>
            <p className="text-sm text-[#6B6B6B] mt-0.5">
              Update your media kit, pricing, and social reach.
            </p>
          </div>
          <Link href="/influencer/profile">
            <Button variant="ghost" className="rounded-xl text-[#6B6B6B] hover:text-[#0F0F0F] gap-2">
              <ArrowLeft className="w-4 h-4" />
              Back to Profile
            </Button>
          </Link>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form onSubmit={handleSaveProfile} className="space-y-8 pb-24">

          {/* SECTION 1: Basic Credentials */}
          <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg" style={{ fontFamily: "'Georgia', serif" }}>Section 1 — Basic Credentials</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-[#6B6B6B] uppercase tracking-wide">Engagement Rate (%, Optional)</Label>
                  <Input type="number" step="0.01" placeholder="E.g. 4.5" value={engagementRate !== undefined ? engagementRate : ""} onChange={e => setEngagementRate(e.target.value ? Number(e.target.value) : undefined)} min={0} max={100} className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40" />
                  <p className="text-[10px] text-muted-foreground">Optional parameter showing average post engagement.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-[#6B6B6B] uppercase tracking-wide">Base City</Label>
                  <Input placeholder="E.g. Mumbai, India" value={city} onChange={e => setCity(e.target.value)} required className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-[#6B6B6B] uppercase tracking-wide">Languages (Tag Inputs)</Label>
                  <div className="flex gap-2">
                    <Input placeholder="E.g. English" value={langInput} onChange={e => setLangInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addLanguageTag() } }} className="rounded-xl h-11 border-[#E8E5DF] focus-visible:ring-amber-400/40" />
                    <Button type="button" onClick={addLanguageTag} className="rounded-xl px-4 h-11 font-bold">Add</Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {languages.map(lang => (
                      <Badge key={lang} variant="secondary" className="rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-semibold px-2 py-0.5 flex items-center gap-1">
                        <span>{lang}</span>
                        <button type="button" onClick={() => removeLanguageTag(lang)} className="text-rose-500 font-black hover:text-rose-700 ml-0.5 text-[10px]">×</button>
                      </Badge>
                    ))}
                    {languages.length === 0 && <span className="text-[10px] text-muted-foreground italic">Add languages to media specs</span>}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#6B6B6B] uppercase tracking-wide">Bio / Profile Description</Label>
                <Textarea placeholder="Tell brands about your voice, average post frequencies, and who your core audience is..." value={bio} onChange={e => setBio(e.target.value)} required rows={4} className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400 resize-none" />
              </div>
            </CardContent>
          </Card>

          {/* SECTION 2: Niches & Formats */}
          <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg" style={{ fontFamily: "'Georgia', serif" }}>Section 2 — Niches & Content Formats</CardTitle>
              <CardDescription>Pill tag filters. Click to toggle selection.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2.5">
                <Label className="text-xs font-bold text-[#6B6B6B] uppercase tracking-wide">Category Niches</Label>
                <div className="flex flex-wrap gap-2">
                  {PREDEFINED_NICHES.map(niche => {
                    const active = selectedNiches.includes(niche)
                    return (
                      <button key={niche} type="button" onClick={() => toggleNiche(niche)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${active ? "bg-amber-500 text-white border-amber-500 shadow-sm" : "bg-white text-[#6B6B6B] border-[#E8E5DF] hover:border-[#C8C5BF]"}`}>
                        {niche}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="space-y-2.5">
                <Label className="text-xs font-bold text-[#6B6B6B] uppercase tracking-wide">Content Types</Label>
                <div className="flex flex-wrap gap-2">
                  {PREDEFINED_FORMATS.map(format => {
                    const active = selectedFormats.includes(format)
                    return (
                      <button key={format} type="button" onClick={() => toggleFormat(format)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${active ? "bg-[#0F0F0F] text-white border-[#0F0F0F] shadow-sm" : "bg-white text-[#6B6B6B] border-[#E8E5DF] hover:border-[#C8C5BF]"}`}>
                        {format}
                      </button>
                    )
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* SECTION 3: Social Accounts */}
          <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
            <CardHeader className="flex flex-row justify-between items-center">
              <div>
                <CardTitle className="text-lg" style={{ fontFamily: "'Georgia', serif" }}>Section 3 — Social Media Accounts</CardTitle>
                <CardDescription>Link platform handles and direct audience size.</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addSocialRow} className="rounded-xl border-dashed h-9">
                <Plus className="w-4 h-4 mr-1" /> Add Channel
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {socials.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-xl bg-slate-50/50">
                  <Globe className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs">No social profiles attached yet. Click 'Add Channel' to link your networks.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {socials.map((s, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row gap-3 p-4 border rounded-xl bg-[#F7F6F3]/30 items-end">
                      <div className="w-full sm:w-1/4 space-y-1">
                        <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Platform</Label>
                        <select value={s.platform} onChange={e => updateSocialRow(idx, "platform", e.target.value)} className="w-full rounded-xl h-11 border border-[#E8E5DF] px-3 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-amber-400">
                          {AVAILABLE_PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                      </div>
                      <div className="w-full sm:flex-1 space-y-1">
                        <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Profile URL / Handle</Label>
                        <Input placeholder="https://instagram.com/profile" value={s.profile_url} onChange={e => updateSocialRow(idx, "profile_url", e.target.value)} required className="rounded-xl h-11 border-[#E8E5DF] bg-white focus-visible:ring-amber-400" />
                      </div>
                      <div className="w-full sm:w-1/4 space-y-1">
                        <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Followers Count</Label>
                        <Input type="number" placeholder="25000" value={s.follower_count} onChange={e => updateSocialRow(idx, "follower_count", Number(e.target.value))} min={0} required className="rounded-xl h-11 border-[#E8E5DF] bg-white focus-visible:ring-amber-400" />
                      </div>
                      <Button type="button" variant="ghost" size="icon" onClick={() => removeSocialRow(idx)} className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 h-11 w-11 rounded-xl shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* SECTION 4: Past Collaborations */}
          <Card className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm">
            <CardHeader className="flex flex-row justify-between items-center">
              <div>
                <CardTitle className="text-lg" style={{ fontFamily: "'Georgia', serif" }}>Section 4 — Past Brand Partnerships</CardTitle>
                <CardDescription>Show proof of campaign works previously compiled.</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addCollabRow} className="rounded-xl border-dashed h-9">
                <Plus className="w-4 h-4 mr-1" /> Add Partnership
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {collaborations.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-xl bg-slate-50/50">
                  <Sparkles className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs">No brand history logged. Add history card to show proof of work.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {collaborations.map((col, idx) => (
                    <div key={idx} className="p-4 border rounded-xl bg-[#F7F6F3]/30 flex flex-col gap-4 relative">
                      <button type="button" onClick={() => removeCollabRow(idx)} className="absolute top-4 right-4 text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Brand Name</Label>
                          <Input placeholder="E.g. Nike" value={col.brand_name} onChange={e => updateCollabRow(idx, "brand_name", e.target.value)} required className="rounded-xl h-11 border-[#E8E5DF] bg-white focus-visible:ring-amber-400" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Campaign / Work Type</Label>
                          <Input placeholder="E.g. Video Sponsorship" value={col.work_type} onChange={e => updateCollabRow(idx, "work_type", e.target.value)} required className="rounded-xl h-11 border-[#E8E5DF] bg-white focus-visible:ring-amber-400" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Year</Label>
                          <Input type="number" placeholder="2025" value={col.year} onChange={e => updateCollabRow(idx, "year", Number(e.target.value))} required className="rounded-xl h-11 border-[#E8E5DF] bg-white focus-visible:ring-amber-400" />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase">Campaign Deliverable (Optional)</Label>
                        <Textarea placeholder="Briefly describe deliverables and campaign reach achieved..." value={col.description} onChange={e => updateCollabRow(idx, "description", e.target.value)} rows={2} className="rounded-xl border-[#E8E5DF] bg-white focus-visible:ring-amber-400 resize-none" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* SECTION 5: Availability */}
          <Card className="border border-amber-200 rounded-2xl bg-amber-50/20 shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Section 5 — Collaboration Status</h4>
                <p className="text-xs text-muted-foreground">Open your media card profile to campaign offers from brands.</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-[#6B6B6B] uppercase">
                  {isAvailable ? "Available" : "Unavailable"}
                </span>
                <Switch checked={isAvailable} onCheckedChange={setIsAvailable} className="data-[state=checked]:bg-amber-500" />
              </div>
            </div>
          </Card>

          {/* Submit row */}
          <div className="flex items-center justify-between pt-2">
            <Link href="/influencer/profile">
              <Button type="button" variant="ghost" className="rounded-xl text-[#6B6B6B]">
                <ArrowLeft className="w-4 h-4 mr-2" /> Cancel
              </Button>
            </Link>
            <Button type="submit" disabled={saving} className="rounded-xl bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white px-8 h-12 font-bold gap-2">
              {saving ? <><Loader2 className="w-4 h-4 animate-spin" /><span>Saving...</span></> : <><Save className="w-4 h-4" /><span>Save Profile</span></>}
            </Button>
          </div>

        </form>
      </div>
    </div>
  )
}
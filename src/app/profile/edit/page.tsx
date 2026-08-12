"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Loader2, Camera } from "lucide-react"
import Link from "next/link"

export default function EditProfilePage() {
  const router = useRouter()
  const params = useParams()
  const profileId = params?.id as string
  const supabase = createClient()

  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [formKey, setFormKey] = useState(Date.now())

  // Avatar
  const [avatarUrl, setAvatarUrl] = useState("")
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState("")

  // Basic Info
  const [fullName, setFullName] = useState("")
  const [title, setTitle] = useState("")
  const [bio, setBio] = useState("")
  const [location, setLocation] = useState("")

  // Skills & Languages
  const [skills, setSkills] = useState<string[]>([])
  const [newSkill, setNewSkill] = useState("")
  const [languages, setLanguages] = useState<string[]>([])
  const [newLanguage, setNewLanguage] = useState("")

  // Work Details
  const [availability, setAvailability] = useState("available")
  const [portfolioUrl, setPortfolioUrl] = useState("")
  const [linkedinUrl, setLinkedinUrl] = useState("")
  const [githubUrl, setGithubUrl] = useState("")

  // Sections
  const [experiences, setExperiences] = useState<any[]>([])
  const [education, setEducation] = useState<any[]>([])
  const [internships, setInternships] = useState<any[]>([])

  useEffect(() => {
    async function loadData() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push("/login"); return }

      // Only owner can edit
      if (profileId && user.id !== profileId) {
        router.push(`/profile/${profileId}`)
        return
      }

      setUserId(user.id)

      const { data: userData } = await supabase
        .from('users').select('full_name, avatar_url').eq('id', user.id).single()
      if (userData) {
        setFullName(userData.full_name || "")
        setAvatarUrl(userData.avatar_url || "")
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('title, bio, skills, availability, portfolio_url, linkedin_url, github_url, languages, location, avatar_url')
        .eq('user_id', user.id)
        .maybeSingle()
      if (profile) {
        setTitle(profile.title || "")
        setBio(profile.bio || "")
        setSkills(profile.skills || [])
        setAvailability(profile.availability || "available")
        setPortfolioUrl(profile.portfolio_url || "")
        setLinkedinUrl(profile.linkedin_url || "")
        setGithubUrl(profile.github_url || "")
        setLanguages(profile.languages || [])
        setLocation(profile.location || "")
        setAvatarUrl(profile.avatar_url || userData?.avatar_url || "")
      }

      const { data: exp } = await supabase
        .from('experiences')
        .select('id, role, company, start_date, end_date, is_current, description')
        .eq('user_id', user.id)
      if (exp) setExperiences(exp)

      const { data: edu } = await supabase
        .from('education')
        .select('id, institution, degree, field, start_year, end_year')
        .eq('user_id', user.id)
      if (edu) setEducation(edu)

      const { data: ints } = await supabase
        .from('internships')
        .select('id, company, role, start_date, end_date, description')
        .eq('user_id', user.id)
      if (ints) setInternships(ints)

      setFetching(false)
      setFormKey(Date.now())
    }
    loadData()
  }, [])

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0]
      setAvatarFile(file)
      setAvatarPreview(URL.createObjectURL(file))
    }
  }

  const addSkill = () => {
    const t = newSkill.trim()
    if (t && !skills.includes(t)) { setSkills([...skills, t]); setNewSkill("") }
  }

  const addLanguage = () => {
    const t = newLanguage.trim()
    if (t && !languages.includes(t)) { setLanguages([...languages, t]); setNewLanguage("") }
  }

  const handleSaveAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!userId) return
    setLoading(true)

    try {
      let finalAvatarUrl = avatarUrl

      if (avatarFile) {
        const fileExt = avatarFile.name.split('.').pop()
        const filePath = `${userId}/avatar_${Date.now()}.${fileExt}`
        const { error: uploadError } = await supabase.storage
          .from('avatars').upload(filePath, avatarFile, { upsert: true })
        if (!uploadError) {
          const { data } = supabase.storage.from('avatars').getPublicUrl(filePath)
          finalAvatarUrl = data.publicUrl
        }
      }

      const { error: userError } = await supabase.from('users').update({
        full_name: fullName,
        avatar_url: finalAvatarUrl
      }).eq('id', userId)
      if (userError) throw userError

      const { error: profileError } = await supabase.from('profiles').upsert({
        user_id: userId,
        title, bio, skills, location,
        availability,
        portfolio_url: portfolioUrl,
        linkedin_url: linkedinUrl,
        github_url: githubUrl,
        languages,
        avatar_url: finalAvatarUrl,
      }, { onConflict: 'user_id' })
      if (profileError) throw profileError

      const { error: expDelErr } = await supabase.from('experiences').delete().eq('user_id', userId)
      if (expDelErr) throw expDelErr
      
      if (experiences.length > 0) {
        const { error: expInsErr } = await supabase.from('experiences').insert(
          experiences.map(e => ({
            user_id: userId,
            role: e.role, company: e.company,
            start_date: e.start_date, end_date: e.end_date,
            is_current: e.is_current || false,
            description: e.description
          }))
        )
        if (expInsErr) throw expInsErr
      }

      const { error: eduDelErr } = await supabase.from('education').delete().eq('user_id', userId)
      if (eduDelErr) throw eduDelErr
      
      if (education.length > 0) {
        const { error: eduInsErr } = await supabase.from('education').insert(
          education.map(e => ({
            user_id: userId,
            institution: e.institution, degree: e.degree,
            field: e.field, start_year: e.start_year, end_year: e.end_year
          }))
        )
        if (eduInsErr) throw eduInsErr
      }

      const { error: intDelErr } = await supabase.from('internships').delete().eq('user_id', userId)
      if (intDelErr) throw intDelErr

      if (internships.length > 0) {
        const { error: intInsErr } = await supabase.from('internships').insert(
          internships.map(e => ({
            user_id: userId,
            company: e.company, role: e.role,
            start_date: e.start_date, end_date: e.end_date,
            description: e.description
          }))
        )
        if (intInsErr) throw intInsErr
      }

      router.push(`/profile/${userId}`)
    } catch (error: any) {
      alert("Error saving: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  if (fetching) return (
    <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center">
      <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      {/* Sticky header */}
      <div className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-[#E8E5DF] px-4 sm:px-8 h-14 flex items-center justify-between shadow-sm">
        <Link href={`/profile/${userId}`}
          className="flex items-center gap-1.5 text-sm text-[#6B6B6B] hover:text-[#0F0F0F] transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to profile
        </Link>
        <Button onClick={() => handleSaveAll()} disabled={loading}
          className="bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white rounded-xl px-5 h-9 text-sm">
          {loading ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Saving…</> : "Save Changes"}
        </Button>
      </div>

      <form key={formKey} autoComplete="off" onSubmit={handleSaveAll}
        className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-8">

        {/* Basic Info */}
        <Card className="rounded-2xl border-[#E8E5DF] shadow-sm">
          <CardHeader className="border-b border-[#F0EDE8]">
            <CardTitle className="text-base font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            {/* Avatar upload */}
            <div className="flex items-center gap-5">
              <div className="relative shrink-0">
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-amber-100 border-2 border-[#E8E5DF]">
                  {(avatarPreview || avatarUrl) ? (
                    <img src={avatarPreview || avatarUrl} alt="avatar" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-amber-300 to-orange-400 text-white text-2xl font-bold">
                      {fullName?.[0]?.toUpperCase() ?? "?"}
                    </div>
                  )}
                </div>
                <label
                  htmlFor="avatar-upload"
                  className="absolute -bottom-2 -right-2 w-7 h-7 bg-[#0F0F0F] rounded-full flex items-center justify-center cursor-pointer hover:bg-amber-500 transition-colors"
                >
                  <Camera className="w-3.5 h-3.5 text-white" />
                </label>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#0F0F0F]">Profile Photo</p>
                <p className="text-xs text-[#9B9B9B] mt-0.5">Click the camera icon to upload</p>
                {avatarPreview && (
                  <p className="text-xs text-amber-600 mt-1 font-medium">New photo selected ✓</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">Full Name</Label>
                <Input autoComplete="off" value={fullName}
                  onChange={e => setFullName(e.target.value)} placeholder="John Doe"
                  className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">Location</Label>
                <Input autoComplete="off" value={location}
                  onChange={e => setLocation(e.target.value)} placeholder="Mumbai, India"
                  className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">Professional Title</Label>
              <Input autoComplete="off" value={title}
                onChange={e => setTitle(e.target.value)} placeholder="e.g. Senior UI/UX Designer"
                className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl" />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">Bio</Label>
              <Textarea autoComplete="off" value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="Tell brands about yourself…" rows={4}
                className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl resize-none" />
            </div>

            {/* <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">Hourly Rate (USD)</Label>
                <Input autoComplete="off" type="number" min="0" value={hourlyRate}
                  onChange={e => setHourlyRate(e.target.value)} placeholder="e.g. 50"
                  className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">Availability</Label>
                <select value={availability} onChange={e => setAvailability(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-[#E0DDD7] rounded-xl bg-[#F7F6F3] focus:outline-none focus:ring-2 focus:ring-amber-400/40">
                  <option value="available">Available now</option>
                  <option value="part_time">Available part-time</option>
                  <option value="busy">Busy — not taking work</option>
                </select>
              </div>
            </div> */}
          </CardContent>
        </Card>

        {/* Links */}
        <Card className="rounded-2xl border-[#E8E5DF] shadow-sm">
          <CardHeader className="border-b border-[#F0EDE8]">
            <CardTitle className="text-base font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Links</CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">Portfolio / Website</Label>
              <Input autoComplete="off" value={portfolioUrl}
                onChange={e => setPortfolioUrl(e.target.value)} placeholder="https://yourportfolio.com"
                className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">LinkedIn</Label>
                <Input autoComplete="off" value={linkedinUrl}
                  onChange={e => setLinkedinUrl(e.target.value)} placeholder="https://linkedin.com/in/you"
                  className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">GitHub</Label>
                <Input autoComplete="off" value={githubUrl}
                  onChange={e => setGithubUrl(e.target.value)} placeholder="https://github.com/you"
                  className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Skills & Languages */}
        <Card className="rounded-2xl border-[#E8E5DF] shadow-sm">
          <CardHeader className="border-b border-[#F0EDE8]">
            <CardTitle className="text-base font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Skills & Languages</CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">Skills</Label>
              <div className="flex gap-2">
                <Input autoComplete="off" value={newSkill}
                  onChange={e => setNewSkill(e.target.value)} placeholder="e.g. Figma, React"
                  className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addSkill() } }} />
                <Button type="button" variant="outline" onClick={addSkill} className="rounded-xl border-[#E0DDD7]">Add</Button>
              </div>
              <div className="flex flex-wrap gap-2 min-h-[2rem]">
                {skills.map(skill => (
                  <span key={skill}
                    className="text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-full cursor-pointer hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                    onClick={() => setSkills(skills.filter(s => s !== skill))}>
                    {skill} ×
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-semibold text-[#6B6B6B] uppercase tracking-widest">Languages</Label>
              <div className="flex gap-2">
                <Input autoComplete="off" value={newLanguage}
                  onChange={e => setNewLanguage(e.target.value)} placeholder="e.g. English, Hindi"
                  className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addLanguage() } }} />
                <Button type="button" variant="outline" onClick={addLanguage} className="rounded-xl border-[#E0DDD7]">Add</Button>
              </div>
              <div className="flex flex-wrap gap-2 min-h-[2rem]">
                {languages.map(lang => (
                  <span key={lang}
                    className="text-xs font-semibold bg-[#F7F6F3] text-[#6B6B6B] border border-[#E0DDD7] px-3 py-1.5 rounded-full cursor-pointer hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                    onClick={() => setLanguages(languages.filter(l => l !== lang))}>
                    {lang} ×
                  </span>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Experience */}
        <Card className="rounded-2xl border-[#E8E5DF] shadow-sm">
          <CardHeader className="border-b border-[#F0EDE8] flex flex-row items-center justify-between">
            <CardTitle className="text-base font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Work Experience</CardTitle>
            <Button type="button" variant="outline" size="sm" className="rounded-xl border-[#E0DDD7]"
              onClick={() => setExperiences([...experiences,
                { role: "", company: "", start_date: "", end_date: "", is_current: false, description: "" }])}>
              + Add
            </Button>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            {experiences.length === 0 && (
              <p className="text-sm text-[#9B9B9B] text-center py-4 italic">No experience added yet.</p>
            )}
            {experiences.map((exp, idx) => (
              <div key={idx} className="border border-[#E8E5DF] rounded-2xl p-5 space-y-3 relative bg-[#FAFAF8]">
                <button type="button"
                  className="absolute top-3 right-3 text-[#9B9B9B] hover:text-red-500 transition-colors text-lg leading-none"
                  onClick={() => setExperiences(experiences.filter((_, i) => i !== idx))}>×</button>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Role</Label>
                    <Input autoComplete="off" placeholder="e.g. Product Designer" value={exp.role}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...experiences]; n[idx].role = e.target.value; setExperiences(n) }} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Company</Label>
                    <Input autoComplete="off" placeholder="e.g. Google" value={exp.company}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...experiences]; n[idx].company = e.target.value; setExperiences(n) }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Start Date</Label>
                    <Input type="date" value={exp.start_date}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...experiences]; n[idx].start_date = e.target.value; setExperiences(n) }} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">End Date</Label>
                    <Input type="date" value={exp.end_date} disabled={exp.is_current}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...experiences]; n[idx].end_date = e.target.value; setExperiences(n) }} />
                    <label className="flex items-center gap-1.5 text-xs text-[#9B9B9B] mt-1 cursor-pointer">
                      <input type="checkbox" checked={exp.is_current}
                        onChange={e => {
                          const n = [...experiences]; n[idx].is_current = e.target.checked
                          if (e.target.checked) n[idx].end_date = ""; setExperiences(n)
                        }} />
                      Currently working here
                    </label>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-[#6B6B6B]">Description</Label>
                  <Textarea autoComplete="off" placeholder="What did you do here?" value={exp.description} rows={2}
                    className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl resize-none"
                    onChange={e => { const n = [...experiences]; n[idx].description = e.target.value; setExperiences(n) }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Education */}
        <Card className="rounded-2xl border-[#E8E5DF] shadow-sm">
          <CardHeader className="border-b border-[#F0EDE8] flex flex-row items-center justify-between">
            <CardTitle className="text-base font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Education</CardTitle>
            <Button type="button" variant="outline" size="sm" className="rounded-xl border-[#E0DDD7]"
              onClick={() => setEducation([...education, { institution: "", degree: "", field: "", start_year: "", end_year: "" }])}>
              + Add
            </Button>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            {education.length === 0 && <p className="text-sm text-[#9B9B9B] text-center py-4 italic">No education added yet.</p>}
            {education.map((edu, idx) => (
              <div key={idx} className="border border-[#E8E5DF] rounded-2xl p-5 space-y-3 relative bg-[#FAFAF8]">
                <button type="button"
                  className="absolute top-3 right-3 text-[#9B9B9B] hover:text-red-500 transition-colors text-lg leading-none"
                  onClick={() => setEducation(education.filter((_, i) => i !== idx))}>×</button>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Institution</Label>
                    <Input autoComplete="off" placeholder="e.g. IIT Bombay" value={edu.institution}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...education]; n[idx].institution = e.target.value; setEducation(n) }} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Degree</Label>
                    <Input autoComplete="off" placeholder="e.g. B.Tech" value={edu.degree}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...education]; n[idx].degree = e.target.value; setEducation(n) }} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-1 space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Field</Label>
                    <Input autoComplete="off" placeholder="e.g. CS" value={edu.field}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...education]; n[idx].field = e.target.value; setEducation(n) }} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Start Year</Label>
                    <Input autoComplete="off" type="number" placeholder="2020" value={edu.start_year}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...education]; n[idx].start_year = e.target.value; setEducation(n) }} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">End Year</Label>
                    <Input autoComplete="off" type="number" placeholder="2024" value={edu.end_year}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...education]; n[idx].end_year = e.target.value; setEducation(n) }} />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Internships */}
        <Card className="rounded-2xl border-[#E8E5DF] shadow-sm">
          <CardHeader className="border-b border-[#F0EDE8] flex flex-row items-center justify-between">
            <CardTitle className="text-base font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>Internships</CardTitle>
            <Button type="button" variant="outline" size="sm" className="rounded-xl border-[#E0DDD7]"
              onClick={() => setInternships([...internships, { company: "", role: "", start_date: "", end_date: "", description: "" }])}>
              + Add
            </Button>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            {internships.length === 0 && <p className="text-sm text-[#9B9B9B] text-center py-4 italic">No internships added yet.</p>}
            {internships.map((int, idx) => (
              <div key={idx} className="border border-[#E8E5DF] rounded-2xl p-5 space-y-3 relative bg-[#FAFAF8]">
                <button type="button"
                  className="absolute top-3 right-3 text-[#9B9B9B] hover:text-red-500 transition-colors text-lg leading-none"
                  onClick={() => setInternships(internships.filter((_, i) => i !== idx))}>×</button>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Company</Label>
                    <Input autoComplete="off" placeholder="e.g. Microsoft" value={int.company}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...internships]; n[idx].company = e.target.value; setInternships(n) }} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Role</Label>
                    <Input autoComplete="off" placeholder="e.g. Design Intern" value={int.role}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...internships]; n[idx].role = e.target.value; setInternships(n) }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">Start Date</Label>
                    <Input type="date" value={int.start_date}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...internships]; n[idx].start_date = e.target.value; setInternships(n) }} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-[#6B6B6B]">End Date</Label>
                    <Input type="date" value={int.end_date}
                      className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl"
                      onChange={e => { const n = [...internships]; n[idx].end_date = e.target.value; setInternships(n) }} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-[#6B6B6B]">Description</Label>
                  <Textarea autoComplete="off" placeholder="What did you learn?" value={int.description || ""} rows={2}
                    className="bg-[#F7F6F3] border-[#E0DDD7] rounded-xl resize-none"
                    onChange={e => { const n = [...internships]; n[idx].description = e.target.value; setInternships(n) }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end pb-10">
          <Button type="submit" disabled={loading}
            className="bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white rounded-xl px-8 h-11 text-sm shadow-md">
            {loading ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Saving…</> : "Save All Changes"}
          </Button>
        </div>
      </form>
    </div>
  )
}
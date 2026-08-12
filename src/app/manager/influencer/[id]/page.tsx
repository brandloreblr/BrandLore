import { redirect, notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import { ArrowLeft, ShieldCheck, MessageSquare, AlertCircle, Clock } from "lucide-react"

export default async function InfluencerSupervisionPage({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id: influencerId } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  // Check if visitor is a manager
  const { data: me } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle()
  if (me?.role !== "manager") redirect("/")

  // Fetch supervised influencer
  const { data: influencer } = await supabase
    .from("users")
    .select("id, full_name, avatar_url, role")
    .eq("id", influencerId)
    .eq("role", "influencer")
    .maybeSingle()

  if (!influencer) return notFound()

  // Fetch influencer profile metadata
  const { data: infProfile } = await supabase
    .from("influencer_profiles")
    .select("bio, city")
    .eq("user_id", influencerId)
    .maybeSingle()

  // Query conversation logs
  const { data: messages } = await supabase
    .from("messages")
    .select("id, sender_id, receiver_id, content, created_at, sender_role")
    .or(`sender_id.eq.${influencerId},receiver_id.eq.${influencerId}`)
    .order("created_at", { ascending: false })

  const seen = new Set<string>()
  const countByPartner = new Map<string, number>()

  for (const m of messages ?? []) {
    const pid = m.sender_id === influencerId ? m.receiver_id : m.sender_id
    countByPartner.set(pid, (countByPartner.get(pid) ?? 0) + 1)
  }

  const convos: {
    partnerId: string;
    partnerName: string;
    partnerAvatar: string | null;
    lastMessage: string;
    lastAt: Date;
    lastSenderId: string;
    unread: boolean;
    attentionRequired: boolean;
    count: number;
  }[] = []

  for (const m of messages ?? []) {
    const pid = m.sender_id === influencerId ? m.receiver_id : m.sender_id
    if (seen.has(pid)) continue
    seen.add(pid)

    const lastAt = new Date(m.created_at)
    const hoursAgo = (Date.now() - lastAt.getTime()) / (1000 * 60 * 60)
    const unread = m.receiver_id === influencerId

    convos.push({
      partnerId: pid,
      partnerName: "Brand",
      partnerAvatar: null,
      lastMessage: m.content,
      lastAt,
      lastSenderId: m.sender_id,
      unread,
      attentionRequired: unread && hoursAgo > 24,
      count: countByPartner.get(pid) ?? 1,
    })
  }

  const partnerIds = convos.map((c) => c.partnerId)
  if (partnerIds.length > 0) {
    const { data: brands } = await supabase
      .from("users")
      .select("id, full_name, avatar_url")
      .in("id", partnerIds)

    const brandMap = new Map(brands?.map((b) => [b.id, b]) ?? [])
    for (const c of convos) {
      const b = brandMap.get(c.partnerId)
      if (b) {
        c.partnerName = b.full_name ?? "Brand"
        c.partnerAvatar = b.avatar_url ?? null
      }
    }
  }

  // Sorting priorities: urgent replies first, then newer messages
  convos.sort((a, b) => {
    if (a.attentionRequired !== b.attentionRequired) return a.attentionRequired ? -1 : 1
    if (a.unread !== b.unread) return a.unread ? -1 : 1
    return b.lastAt.getTime() - a.lastAt.getTime()
  })

  const needsAction = convos.filter((c) => c.attentionRequired).length
  const unreadCount = convos.filter((c) => c.unread).length

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      {/* Header Sticky */}
      <div className="border-b bg-white sticky top-0 z-10 shadow-sm">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center gap-3 mb-2">
            <Link href="/discover" className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center font-bold text-amber-700 overflow-hidden shrink-0 border">
              {influencer.avatar_url ? (
                <img src={influencer.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                influencer.full_name?.[0]?.toUpperCase() ?? "I"
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-bold text-sm leading-none truncate">{influencer.full_name}</h1>
              {infProfile?.city && (
                <p className="text-[10px] text-muted-foreground mt-0.5">{infProfile.city}</p>
              )}
            </div>
            <Link
              href={`/influencer/${influencerId}`}
              className="text-xs text-[#0F0F0F] hover:bg-slate-50 border rounded-lg px-2.5 py-1.5 transition-colors shrink-0 font-bold"
            >
              Media Kit
            </Link>
            <span className="flex items-center gap-1 text-xs bg-purple-50 text-purple-600 px-2.5 py-1 rounded-full shrink-0 font-bold border border-purple-100">
              <ShieldCheck className="w-3 h-3" />
              Influencer Supervision
            </span>
          </div>
          <div className="flex gap-4 text-xs text-muted-foreground pl-12 font-medium">
            <span>{convos.length} conversation{convos.length !== 1 ? "s" : ""}</span>
            {unreadCount > 0 && <span className="text-purple-600 font-bold">{unreadCount} unread</span>}
            {needsAction > 0 && (
              <span className="text-rose-600 font-bold flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {needsAction} need attention
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main List */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {convos.length === 0 ? (
          <div className="text-center py-20 border-2 border-dashed rounded-xl bg-white shadow-sm p-8">
            <MessageSquare className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground italic">No active conversations found for this creator.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {convos.map((c) => {
              const hoursAgo = Math.floor((Date.now() - c.lastAt.getTime()) / (1000 * 60 * 60))
              const timeLabel =
                hoursAgo < 1 ? "Just now"
                : hoursAgo < 24 ? `${hoursAgo}h ago`
                : `${Math.floor(hoursAgo / 24)}d ago`

              return (
                <Link
                  key={c.partnerId}
                  href={`/manager/influencer/${influencerId}/chat/${c.partnerId}`}
                  className="block group"
                >
                  <div className={`rounded-xl border p-4 flex items-center gap-4 transition-all bg-white hover:shadow-md ${
                    c.attentionRequired
                      ? "border-red-200 bg-red-50/20"
                      : c.unread
                      ? "border-purple-200 bg-purple-50/10"
                      : "border-[#E8E5DF]"
                  }`}>
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary shrink-0 overflow-hidden border">
                      {c.partnerAvatar ? (
                        <img src={c.partnerAvatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        c.partnerName[0]?.toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="font-semibold text-sm truncate text-[#0F0F0F]">{c.partnerName}</h3>
                        <div className="flex items-center gap-2 shrink-0 ml-2 font-medium">
                          {c.attentionRequired && (
                            <span className="text-[9px] font-bold text-rose-500 uppercase flex items-center gap-0.5 bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded">
                              <AlertCircle className="w-3 h-3" />
                              Reply Urgent
                            </span>
                          )}
                          {c.unread && !c.attentionRequired && (
                            <span className="w-2 h-2 rounded-full bg-purple-500" />
                          )}
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {timeLabel}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground truncate italic">
                        {c.lastSenderId === influencerId ? "Influencer: " : "Brand: "}
                        {c.lastMessage}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {c.count} message{c.count !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <span className="text-muted-foreground group-hover:text-foreground text-sm transition-colors">→</span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

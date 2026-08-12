import { redirect, notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getConversationId } from "@/lib/conversation"
import AblyChatClient from "@/app/messages/[id]/chat-client"

export default async function ManagerInfluencerChatPage({
  params
}: {
  params: Promise<{ id: string; brandId: string }>
}) {
  const { id: influencerId, brandId } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  // Check role validity
  const { data: me } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle()
  if (me?.role !== "manager") redirect("/")

  // Fetch target influencer and brand
  const [{ data: influencer }, { data: brand }] = await Promise.all([
    supabase.from("users").select("id, full_name, avatar_url").eq("id", influencerId).maybeSingle(),
    supabase.from("users").select("id, full_name, avatar_url").eq("id", brandId).maybeSingle()
  ])

  if (!influencer || !brand) return notFound()

  // Fetch influencer profile title
  const { data: infProfile } = await supabase
    .from("influencer_profiles")
    .select("bio, city")
    .eq("user_id", influencerId)
    .maybeSingle()

  const room = getConversationId(influencerId, brandId)
  
  // Call chat authorization endpoint
  await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/chat-auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ roomName: room })
  }).catch(() => {}) // non-blocking check

  return (
    <div className="h-[calc(100vh-4rem)] overflow-hidden bg-background">
      <AblyChatClient
        currentUser={{
          id: user.id,
          full_name: "Manager",
          avatar_url: null
        }}
        partner={{
          id: brand.id,
          full_name: brand.full_name ?? "Brand",
          avatar_url: brand.avatar_url
        }}
        senderRole="manager"
        managedFreelancerId={influencerId}
        managedFreelancerData={{
          id: influencer.id,
          full_name: influencer.full_name ?? "Influencer",
          avatar_url: influencer.avatar_url,
          title: infProfile?.city ? `Niche Creator in ${infProfile.city}` : "Niche Creator"
        }}
        roomName={room}
        canSend={true}
      />
    </div>
  )
}

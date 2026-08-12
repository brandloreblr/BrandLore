import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, MessageSquare, AlertCircle, Clock } from "lucide-react";

export default async function FreelancerConversations({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: freelancerId } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (me?.role !== "manager") redirect("/");

  // Allow both freelancer and influencer roles
  const { data: freelancer } = await supabase
    .from("users")
    .select("id, full_name, avatar_url, role")
    .eq("id", freelancerId)
    .in("role", ["freelancer", "influencer"])
    .maybeSingle();

  if (!freelancer) return notFound();

  const isInfluencer = freelancer.role === "influencer";

  // Fetch profile — influencers have influencer_profiles, freelancers have profiles
  let profileTitle: string | null = null;
  if (isInfluencer) {
    const { data: flProfile } = await supabase
      .from("influencer_profiles")
      .select("niches")
      .eq("user_id", freelancerId)
      .maybeSingle();
    profileTitle = flProfile?.niches?.[0] ?? "Influencer";
  } else {
    const { data: flProfile } = await supabase
      .from("profiles")
      .select("title")
      .eq("user_id", freelancerId)
      .maybeSingle();
    profileTitle = flProfile?.title ?? null;
  }

  const { data: messages } = await supabase
    .from("messages")
    .select("id, sender_id, receiver_id, content, created_at, sender_role")
    .or(`sender_id.eq.${freelancerId},receiver_id.eq.${freelancerId}`)
    .order("created_at", { ascending: false });

  const seen = new Set<string>();
  const countByPartner = new Map<string, number>();

  for (const m of messages ?? []) {
    const pid = m.sender_id === freelancerId ? m.receiver_id : m.sender_id;
    countByPartner.set(pid, (countByPartner.get(pid) ?? 0) + 1);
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
  }[] = [];

  for (const m of messages ?? []) {
    const pid = m.sender_id === freelancerId ? m.receiver_id : m.sender_id;
    if (seen.has(pid)) continue;
    seen.add(pid);

    const lastAt = new Date(m.created_at);
    const hoursAgo = (Date.now() - lastAt.getTime()) / (1000 * 60 * 60);
    const unread = m.receiver_id === freelancerId;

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
    });
  }

  const partnerIds = convos.map((c) => c.partnerId);
  if (partnerIds.length > 0) {
    const { data: brands } = await supabase
      .from("users")
      .select("id, full_name, avatar_url")
      .in("id", partnerIds);

    const brandMap = new Map(brands?.map((b) => [b.id, b]) ?? []);
    for (const c of convos) {
      const b = brandMap.get(c.partnerId);
      if (b) {
        c.partnerName = b.full_name ?? "Brand";
        c.partnerAvatar = b.avatar_url ?? null;
      }
    }
  }

  convos.sort((a, b) => {
    if (a.attentionRequired !== b.attentionRequired) return a.attentionRequired ? -1 : 1;
    if (a.unread !== b.unread) return a.unread ? -1 : 1;
    return b.lastAt.getTime() - a.lastAt.getTime();
  });

  const needsAction = convos.filter((c) => c.attentionRequired).length;
  const unreadCount = convos.filter((c) => c.unread).length;

  const roleLabel = isInfluencer ? "Influencer" : "Freelancer";

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center gap-3 mb-2">
            <Link href="/manager/dashboard" className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary overflow-hidden shrink-0">
              {freelancer.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={freelancer.avatar_url} alt={freelancer.full_name ?? ""} className="w-full h-full object-cover" />
              ) : (
                freelancer.full_name?.[0]?.toUpperCase() ?? "F"
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-bold text-sm leading-none truncate">{freelancer.full_name}</h1>
              {profileTitle && (
                <p className="text-xs text-muted-foreground mt-0.5">{profileTitle}</p>
              )}
            </div>
            <Link
              href={isInfluencer ? `/influencer/${freelancerId}` : `/profile/${freelancerId}`}
              className="text-xs text-muted-foreground hover:text-foreground border rounded-lg px-2.5 py-1 transition-colors shrink-0"
            >
              View Profile
            </Link>
            <span className="flex items-center gap-1 text-xs bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 px-2.5 py-1 rounded-full shrink-0">
              <ShieldCheck className="w-3 h-3" />
              Supervising
            </span>
          </div>
          <div className="flex gap-4 text-xs text-muted-foreground pl-12">
            <span>{convos.length} conversation{convos.length !== 1 ? "s" : ""}</span>
            {unreadCount > 0 && <span className="text-purple-500">{unreadCount} unread</span>}
            {needsAction > 0 && (
              <span className="text-red-500 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {needsAction} need action
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-6">
        {convos.length === 0 ? (
          <div className="text-center py-20 border-2 border-dashed rounded-xl">
            <MessageSquare className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No conversations yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {convos.map((c) => {
              const hoursAgo = Math.floor((Date.now() - c.lastAt.getTime()) / (1000 * 60 * 60));
              const timeLabel =
                hoursAgo < 1 ? "Just now"
                : hoursAgo < 24 ? `${hoursAgo}h ago`
                : `${Math.floor(hoursAgo / 24)}d ago`;

              return (
                <Link
                  key={c.partnerId}
                  href={`/manager/freelancer/${freelancerId}/chat/${c.partnerId}`}
                  className="block group"
                >
                  <div className={`rounded-xl border p-4 flex items-center gap-4 transition-all hover:shadow-sm ${
                    c.attentionRequired
                      ? "bg-red-50/50 dark:bg-red-950/10 border-red-200 dark:border-red-900/40"
                      : c.unread
                      ? "bg-purple-50/30 dark:bg-purple-950/10 border-purple-200/50"
                      : "bg-card"
                  }`}>
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary shrink-0 overflow-hidden">
                      {c.partnerAvatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.partnerAvatar} alt={c.partnerName} className="w-full h-full object-cover" />
                      ) : (
                        c.partnerName[0]?.toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="font-semibold text-sm truncate">{c.partnerName}</h3>
                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          {c.attentionRequired && (
                            <span className="text-[10px] font-bold text-red-500 uppercase flex items-center gap-0.5">
                              <AlertCircle className="w-3 h-3" />
                              Needs reply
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
                        {c.lastSenderId === freelancerId ? `${roleLabel}: ` : "Brand: "}
                        {c.lastMessage}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {c.count} message{c.count !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <span className="text-muted-foreground group-hover:text-foreground text-sm transition-colors">→</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { X, User, Send, Loader2, CheckCircle, Search } from "lucide-react";
import Image from "next/image";

interface Talent {
  id: string;
  full_name: string;
  avatar_url: string | null;
  role: string;
  title?: string | null; // freelancer title from profiles
  niches?: string[] | null; // influencer niches
}

interface Props {
  campaignId: string;
  campaignTitle: string;
  open: boolean;
  onClose: () => void;
}

// Max rows fetched per role, per query. Keeps the modal fast regardless of
// how many talents a manager supervises. (Previously: no limit at all.)
const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export default function InviteModal({ campaignId, campaignTitle, open, onClose }: Props) {
  const supabase = createClient();

  const [talents, setTalents] = useState<Talent[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "freelancer" | "influencer">("all");
  const [invited, setInvited] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState<string | null>(null); // talent id currently being invited

  // Debounce the raw search input so we don't fire a query on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // Load talents supervised under the brand's manager whenever modal opens,
  // the (debounced) search term changes, or the role filter changes.
  // Previously this downloaded the ENTIRE freelancer_managers and
  // influencer_managers tables on every open, with no limit and no search
  // scoping. Now: capped at PAGE_SIZE per role, and name-matched server-side.
  useEffect(() => {
    if (!open) return;

    (async () => {
      setLoading(true);

      // 1. Get current user (brand)
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      const wantFreelancers = roleFilter === "all" || roleFilter === "freelancer";
      const wantInfluencers = roleFilter === "all" || roleFilter === "influencer";

      // !inner on the embedded users relation is required so that the
      // .ilike() filter below (which targets the joined table) actually
      // restricts the parent rows via PostgREST, instead of being ignored.
      let freelancerQuery = supabase
        .from("freelancer_managers")
        .select("freelancer_id, users!freelancer_id!inner( id, full_name, avatar_url, role )")
        .limit(PAGE_SIZE);

      let influencerQuery = supabase
        .from("influencer_managers")
        .select("influencer_id, users!influencer_id!inner( id, full_name, avatar_url, role )")
        .limit(PAGE_SIZE);

      if (debouncedSearch) {
        freelancerQuery = freelancerQuery.ilike("users.full_name", `%${debouncedSearch}%`);
        influencerQuery = influencerQuery.ilike("users.full_name", `%${debouncedSearch}%`);
      }

      const [
        { data: freelancerRows, error: freelancerErr },
        { data: influencerRows, error: influencerErr },
      ] = await Promise.all([
        wantFreelancers ? freelancerQuery : Promise.resolve({ data: [], error: null }),
        wantInfluencers ? influencerQuery : Promise.resolve({ data: [], error: null }),
      ]);

      if (freelancerErr) console.error("[InviteModal] freelancer fetch error:", freelancerErr);
      if (influencerErr) console.error("[InviteModal] influencer fetch error:", influencerErr);

      // Collect freelancer ids to fetch profiles (title) — same as before,
      // just now bounded by PAGE_SIZE instead of the full table.
      const freelancerIds = (freelancerRows ?? []).map((r: any) => r.freelancer_id);
      const influencerIds = (influencerRows ?? []).map((r: any) => r.influencer_id);

      const [{ data: profiles }, { data: infProfiles }] = await Promise.all([
        freelancerIds.length > 0
          ? supabase.from("profiles").select("user_id, title").in("user_id", freelancerIds)
          : Promise.resolve({ data: [] }),
        influencerIds.length > 0
          ? supabase.from("influencer_profiles").select("user_id, niches").in("user_id", influencerIds)
          : Promise.resolve({ data: [] }),
      ]);

      const profileMap = new Map((profiles ?? []).map((p: any) => [p.user_id, p]));
      const infProfileMap = new Map((infProfiles ?? []).map((p: any) => [p.user_id, p]));

      // NOTE: explicit `: Talent | null` return annotation on each map callback.
      // Without it, TS infers the returned object's shape loosely (e.g. widens
      // `role: "freelancer"` differently and doesn't check against `Talent` at
      // all), so the later `.filter((t): t is Talent => ...)` type predicate
      // doesn't fully narrow the array — causing the `Talent[]` assignment
      // below to fail at build time. Annotating here forces TS to check the
      // returned object against `Talent` right where it's constructed.
      const freelancers: Talent[] = (freelancerRows ?? [])
        .map((r: any): Talent | null => {
          const u = Array.isArray(r.users) ? r.users[0] : r.users;
          if (!u) return null;
          return {
            id: u.id,
            full_name: u.full_name ?? "Freelancer",
            avatar_url: u.avatar_url ?? null,
            role: "freelancer",
            title: profileMap.get(u.id)?.title ?? null,
          };
        })
        .filter((t): t is Talent => t !== null);

      const influencers: Talent[] = (influencerRows ?? [])
        .map((r: any): Talent | null => {
          const u = Array.isArray(r.users) ? r.users[0] : r.users;
          if (!u) return null;
          return {
            id: u.id,
            full_name: u.full_name ?? "Influencer",
            avatar_url: u.avatar_url ?? null,
            role: "influencer",
            niches: infProfileMap.get(u.id)?.niches ?? null,
          };
        })
        .filter((t): t is Talent => t !== null);

      // Deduplicate by id (a user could appear in both tables theoretically)
      const seen = new Set<string>();
      const merged: Talent[] = [];
      for (const t of [...freelancers, ...influencers]) {
        if (!seen.has(t.id)) { seen.add(t.id); merged.push(t); }
      }

      setTalents(merged);
      setLoading(false);
    })();
  }, [open, debouncedSearch, roleFilter]);

  const sendInvite = async (talent: Talent) => {
    setSending(talent.id);

    const { error } = await supabase.from("notifications").insert({
      user_id: talent.id,
      type: "campaign_invite",
      message: `You've been personally invited to apply for the campaign: "${campaignTitle}". Check it out and submit your application!`,
      read: false,
      metadata: { campaign_id: campaignId }, // optional extra context
    });

    if (!error) {
      setInvited((prev) => new Set(prev).add(talent.id));
    } else {
      console.error("Invite failed:", error.message);
    }

    setSending(null);
  };

  // The role filter is now applied server-side (see fetch above), so this
  // only needs to re-check role as a safety net. Title/niches matching is
  // still client-side, but now only ever runs over the current PAGE_SIZE-
  // bounded batch instead of the full supervised-talent list. Name matching
  // is already applied server-side via debouncedSearch; this client filter
  // uses the live (non-debounced) `search` value so the UI still feels
  // instant while typing, ahead of the debounced server refetch landing.
  const filtered = talents.filter((t) => {
    const matchesRole = roleFilter === "all" || t.role === roleFilter;
    const matchesSearch =
      t.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (t.title ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (t.niches ?? []).some((n) => n.toLowerCase().includes(search.toLowerCase()));
    return matchesRole && matchesSearch;
  });

  if (!open) return null;

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15,15,15,0.45)", backdropFilter: "blur(2px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Modal panel */}
      <div className="bg-white rounded-2xl border border-[#E8E5DF] shadow-xl w-full max-w-md flex flex-col max-h-[80vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-[#F0EDE7] shrink-0">
          <div>
            <h2
              className="text-base font-bold text-[#0F0F0F]"
              style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
            >
              Invite Talent
            </h2>
            <p className="text-xs text-[#9B9B9B] mt-0.5 truncate max-w-[280px]">
              {campaignTitle}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl text-[#9B9B9B] hover:text-[#0F0F0F] hover:bg-[#F7F6F3] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Role filter tabs */}
        <div className="flex items-center gap-1.5 px-5 pt-3 shrink-0">
          {(["all", "freelancer", "influencer"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-colors capitalize
                ${roleFilter === r
                  ? "bg-[#0F0F0F] border-[#0F0F0F] text-white"
                  : "bg-white border-[#E8E5DF] text-[#6B6B6B] hover:bg-[#F7F6F3]"
                }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-[#F0EDE7] shrink-0">
          <div className="flex items-center gap-2 bg-[#F7F6F3] border border-[#E8E5DF] rounded-xl px-3 py-2">
            <Search className="w-3.5 h-3.5 text-[#9B9B9B] shrink-0" />
            <input
              type="text"
              placeholder="Search by name, title, or niche…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 text-xs bg-transparent outline-none text-[#0F0F0F] placeholder:text-[#9B9B9B]"
            />
          </div>
        </div>

        {/* Talent list */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
              <p className="text-xs text-[#9B9B9B]">Loading talents…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2">
              <User className="w-6 h-6 text-[#E8E5DF]" />
              <p className="text-xs text-[#9B9B9B]">
                {search ? "No talent matches your search." : "No supervised talent found."}
              </p>
            </div>
          ) : (
            filtered.map((talent) => {
              const isInvited = invited.has(talent.id);
              const isSending = sending === talent.id;
              const subtitle = talent.role === "freelancer"
                ? talent.title
                : (talent.niches ?? []).slice(0, 2).join(", ") || null;

              return (
                <div
                  key={talent.id}
                  className="flex items-center gap-3 p-3 rounded-xl border border-[#E8E5DF] bg-white hover:bg-[#FAFAF9] transition-colors"
                >
                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 font-bold text-sm flex items-center justify-center overflow-hidden shrink-0 relative">
                    {talent.avatar_url ? (
                      <Image src={talent.avatar_url} alt={talent.full_name} width={36} height={36} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#0F0F0F] truncate">{talent.full_name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full">
                        {talent.role}
                      </span>
                      {subtitle && (
                        <span className="text-[10px] text-[#9B9B9B] truncate">{subtitle}</span>
                      )}
                    </div>
                  </div>

                  {/* Action */}
                  <button
                    onClick={() => !isInvited && sendInvite(talent)}
                    disabled={isInvited || isSending}
                    className={`shrink-0 flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-xl border transition-colors
                      ${isInvited
                        ? "bg-green-50 border-green-200 text-green-700 cursor-default"
                        : "bg-[#0F0F0F] border-[#0F0F0F] text-white hover:bg-[#1a1a1a] disabled:opacity-50"
                      }`}
                  >
                    {isSending ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : isInvited ? (
                      <><CheckCircle className="w-3 h-3" /> Invited</>
                    ) : (
                      <><Send className="w-3 h-3" /> Invite</>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {invited.size > 0 && (
          <div className="px-5 py-3 border-t border-[#F0EDE7] shrink-0">
            <p className="text-xs text-[#9B9B9B] text-center">
              {invited.size} invitation{invited.size !== 1 ? "s" : ""} sent
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
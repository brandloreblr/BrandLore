"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Bell, Loader2, CheckCheck, Megaphone } from "lucide-react";

interface NotificationRow {
  id: string;
  type: string;
  message: string;
  read: boolean;
  metadata: Record<string, any> | null;
  created_at: string;
}

interface Props {
  userId: string;
}

export default function NotificationBell({ userId }: Props) {
  const supabase = createClient();
  const router = useRouter();

  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [justArrived, setJustArrived] = useState<Set<string>>(new Set());
  const panelRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Initial fetch — last 30 notifications for this user
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("notifications")
        .select("id, type, message, read, metadata, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(30);

      if (!error && active) setNotifications(data ?? []);
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [userId, supabase]);

  // Realtime: brand invite lands here the instant it's inserted
  useEffect(() => {
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as NotificationRow;
          setNotifications((prev) => [row, ...prev]);
          setJustArrived((prev) => new Set(prev).add(row.id));
          setTimeout(() => {
            setJustArrived((prev) => {
              const next = new Set(prev);
              next.delete(row.id);
              return next;
            });
          }, 4000);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, supabase]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const markAsRead = useCallback(
    async (id: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      await supabase.from("notifications").update({ read: true }).eq("id", id);
    },
    [supabase]
  );

  const markAllRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await supabase.from("notifications").update({ read: true }).in("id", unreadIds);
  }, [notifications, supabase]);

  const handleNotificationClick = async (n: NotificationRow) => {
    if (!n.read) await markAsRead(n.id);
    setOpen(false);

    if (n.type === "campaign_invite" && n.metadata?.campaign_id) {
      router.push(`/brand/campaigns/${n.metadata.campaign_id}`);
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative w-9 h-9 flex items-center justify-center rounded-xl text-[#6B6B6B] hover:text-[#0F0F0F] hover:bg-[#F7F6F3] transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-[70vh] bg-white rounded-2xl border border-[#E8E5DF] shadow-xl flex flex-col z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#F0EDE7] shrink-0">
            <h3
              className="text-sm font-bold text-[#0F0F0F]"
              style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
            >
              Notifications
            </h3>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="flex items-center gap-1 text-[11px] font-semibold text-amber-600 hover:text-amber-700"
              >
                <CheckCheck className="w-3 h-3" /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                <p className="text-xs text-[#9B9B9B]">Loading…</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <Bell className="w-5 h-5 text-[#E8E5DF]" />
                <p className="text-xs text-[#9B9B9B]">No notifications yet.</p>
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  className={`w-full text-left px-4 py-3 border-b border-[#F7F6F3] last:border-b-0 transition-colors flex gap-2.5 hover:bg-[#FAFAF9]
                    ${!n.read ? "bg-amber-50/60" : "bg-white"}
                    ${justArrived.has(n.id) ? "animate-pulse" : ""}`}
                >
                  <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Megaphone className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-xs leading-snug ${
                        !n.read ? "text-[#0F0F0F] font-medium" : "text-[#6B6B6B]"
                      }`}
                    >
                      {n.message}
                    </p>
                    <p className="text-[10px] text-[#B0B0B0] mt-1">{timeAgo(n.created_at)}</p>
                  </div>
                  {!n.read && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
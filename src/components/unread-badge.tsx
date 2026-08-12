"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function UnreadDot({ userId }: { userId: string }) {
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    if (!userId) return;

    // Check for existing unread messages on mount
    async function checkUnread() {
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("receiver_id", userId)
        .eq("status", "forwarded")
        .eq("is_read", false);
      setHasUnread((count ?? 0) > 0);
    }

    checkUnread();

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    function debouncedCheckUnread() {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        checkUnread();
      }, 400);
    }

    // Real-time: fires on new messages AND when messages are marked read
    const channel = supabase
      .channel(`unread-dot-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*", // INSERT (new msg) + UPDATE (read status changes)
          schema: "public",
          table: "messages",
          filter: `receiver_id=eq.${userId}`,
        },
        () => debouncedCheckUnread()
      )
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [userId]);

  if (!hasUnread) return null;

  return (
    <span className="ml-auto w-2 h-2 rounded-full bg-black dark:bg-white animate-pulse shrink-0" />
  );
}
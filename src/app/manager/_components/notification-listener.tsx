"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import toast from "react-hot-toast";
import { ShieldCheck } from "lucide-react";

export default function ManagerNotificationListener({
  managerId,
  freelancerUserIds,
}: {
  managerId: string;
  freelancerUserIds: string[];
}) {
  const supabase = createClient();
  // Guards against showing the same toast twice, which can happen if a
  // single INSERT matches both the sender-scoped and receiver-scoped
  // subscriptions below (e.g. a self-directed edge case).
  const shownIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!freelancerUserIds.length) return;

    const showToast = (content: string) => {
      toast.custom(
        (t) => (
          <div
            className={`flex items-center gap-3 bg-white border shadow-lg rounded-xl p-4 max-w-sm transition-all ${
              t.visible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2"
            }`}
          >
            <ShieldCheck className="w-5 h-5 text-purple-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900">
                New message for freelancer
              </p>
              <p className="text-xs text-gray-500 truncate mt-0.5">
                {content}
              </p>
            </div>
            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
          </div>
        ),
        { duration: 5000 }
      );
    };

    const handleInsert = (payload: any) => {
      const msg = payload.new as {
        id: string;
        receiver_id: string;
        sender_id: string;
        content: string;
      };

      if (msg.sender_id === managerId) return;
      if (shownIds.current.has(msg.id)) return;
      shownIds.current.add(msg.id);

      showToast(msg.content);
    };

    // Previously this subscribed to EVERY insert on the messages table,
    // platform-wide, and filtered client-side by checking whether the
    // sender/receiver was in freelancerUserIds — meaning every manager's
    // browser received every message sent by every user on the platform.
    //
    // Postgres/Supabase Realtime filters only support a single column
    // condition per subscription, so "sender_id IN (...) OR receiver_id IN
    // (...)" becomes two separate filtered subscriptions instead of one
    // unfiltered one. The database now does the filtering — this manager's
    // browser only ever receives rows that actually involve their own
    // supervised freelancers/influencers.
    const idList = freelancerUserIds.join(",");

    const receiverChannel = supabase
      .channel(`manager-notifications-receiver-${managerId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `receiver_id=in.(${idList})`,
        },
        handleInsert
      )
      .subscribe();

    const senderChannel = supabase
      .channel(`manager-notifications-sender-${managerId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `sender_id=in.(${idList})`,
        },
        handleInsert
      )
      .subscribe();

    return () => {
      supabase.removeChannel(receiverChannel);
      supabase.removeChannel(senderChannel);
    };
  }, [freelancerUserIds, managerId]);

  return null;
}
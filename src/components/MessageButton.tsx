"use client";

import { useRouter } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function MessageButton({ id }: { id: string }) {
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      const { data } = await supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      setRole(data?.role ?? null);
      setLoading(false);
    };
    load();
  }, []);

  // Freelancers cannot initiate chats — manager handles all replies
  if (loading || role === "freelancer") return null;

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        router.push(`/messages/${id}`);
      }}
      className="flex items-center gap-1.5 text-xs font-medium text-primary bg-primary/10 hover:bg-primary/20 px-3 py-1.5 rounded-full transition-colors"
    >
      <MessageSquare className="w-3.5 h-3.5" />
      Message
    </button>
  );
}
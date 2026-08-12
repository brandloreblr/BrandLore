import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ManagerChatClient from "./_components/manager-chat-client";

export default async function ManagerChatPage({
  params,
}: {
  params: Promise<{ id: string; brandId: string }>;
}) {
  const { id: freelancerId, brandId } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (me?.role !== "manager") redirect("/");

  const [{ data: freelancer }, { data: brand }] = await Promise.all([
    supabase.from("users").select("id, full_name, avatar_url").eq("id", freelancerId).maybeSingle(),
    supabase.from("users").select("id, full_name, avatar_url").eq("id", brandId).maybeSingle(),
  ]);

  if (!freelancer || !brand) return notFound();

  const { data: flProfile } = await supabase
    .from("profiles")
    .select("title, skills")
    .eq("user_id", freelancerId)
    .maybeSingle();

  return (
    <ManagerChatClient
      managerId={user.id}
      freelancer={{
        id: freelancer.id,
        full_name: freelancer.full_name ?? "Freelancer",
        avatar_url: freelancer.avatar_url ?? null,
        title: flProfile?.title ?? undefined,
        skills: flProfile?.skills ?? [],
      }}
      brand={{
        id: brand.id,
        full_name: brand.full_name ?? "Brand",
        avatar_url: brand.avatar_url ?? null,
      }}
    />
  );
}
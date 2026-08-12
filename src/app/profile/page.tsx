import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function ProfileRouter() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: userData } = await supabase
    .from("users")
    .select("role, id")
    .eq("id", user!.id)
    .single();

  if (!userData) redirect(`/profile/${user!.id}`);

  if (userData.role === "manager") redirect("/manager/dashboard");
  else if (userData.role === "brand" || userData.role === "business") redirect("/brand/profile");
  else if (userData.role === "influencer") redirect("/influencer/profile");
  else redirect(`/profile/${user!.id}`);
}
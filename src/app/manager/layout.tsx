import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Toaster } from "react-hot-toast";
import ManagerNotificationListener from "./_components/notification-listener";
import { AblyChatProvider } from "@/components/ably-chat-provider";

export default async function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Get manager record
  const { data: managerRecord } = await supabase
    .from("managers")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  // Get managed freelancer user_ids via profiles join
  // freelancer_managers.freelancer_id → profiles.id → profiles.user_id
  let supervisedUserIds: string[] = [];

  if (managerRecord) {
    const [{ data: assignments }, { data: infAssignments }] = await Promise.all([
      supabase
        .from("freelancer_managers")
        .select("freelancer_id")
        .eq("manager_id", managerRecord.id),
      supabase
        .from("influencer_managers")
        .select("influencer_id")
        .eq("manager_id", managerRecord.id)
    ]);

    const freelancerUserIds = (assignments ?? [])
      .map((a: any) => a.freelancer_id)
      .filter(Boolean) as string[];

    const influencerUserIds = (infAssignments ?? [])
      .map((a: any) => a.influencer_id)
      .filter(Boolean) as string[];

    supervisedUserIds = [...freelancerUserIds, ...influencerUserIds];
  }

  return (
    <AblyChatProvider>
      <Toaster position="top-right" />
      {managerRecord && supervisedUserIds.length > 0 && (
        <ManagerNotificationListener
          managerId={user.id}
          freelancerUserIds={supervisedUserIds}
        />
      )}
      {children}
    </AblyChatProvider>
  );
}






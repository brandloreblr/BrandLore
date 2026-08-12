import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/navbar";
import Sidebar from "@/components/sidebar";
import { SidebarProvider } from "@/components/sidebar-provider";
import { Toaster } from "react-hot-toast";
import { createClient } from "@/lib/supabase/server";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BrandLore",
  description: "Connect with freelance designers and businesses",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();

  let initialProfile = null;
  let user = null;

  if (authUser) {
    const { data: userRow } = await supabase
      .from("users")
      .select("role, full_name, avatar_url")
      .eq("id", authUser.id)
      .maybeSingle();

    if (userRow) {
      let role = userRow.role ?? null;
      let displayName = userRow.full_name ?? null;
      let avatarUrl = userRow.avatar_url ?? null;

      if (role === "brand" || role === "business") {
        const { data: bp } = await supabase
          .from("brand_profiles")
          .select("profile_image, business_name")
          .eq("user_id", authUser.id)
          .maybeSingle();
        if (bp?.profile_image) avatarUrl = bp.profile_image;
        if (bp?.business_name) displayName = bp.business_name;
      }

      initialProfile = { role, displayName, avatarUrl };
      user = authUser;
    }
  }

  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen bg-[#F7F6F3] antialiased`} suppressHydrationWarning={true}> 
        <Toaster position="top-right" />
        <SidebarProvider>
          {user && <Sidebar />}
          <div className="flex flex-col min-h-screen">
            <Navbar initialUser={user} initialProfile={initialProfile} />
            <main className="flex-1">
              {children}
            </main>
          </div>
        </SidebarProvider>
      </body>
    </html>
  );
}
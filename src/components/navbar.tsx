"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { UserCircle2 } from "lucide-react";
import { User } from "@supabase/supabase-js";
import NavbarToggle from "@/components/navbar-toggle";
import NotificationBell from "@/components/notification-bell";

interface NavbarProps {
  initialUser?: User | null;
  initialProfile?: {
    role: string | null;
    displayName: string | null;
    avatarUrl: string | null;
  } | null;
}

export default function Navbar({ initialUser, initialProfile }: NavbarProps) {
  const [user, setUser] = useState<User | null>(initialUser ?? null);
  const [profileData, setProfileData] = useState<{
    role: string | null;
    displayName: string | null;
    avatarUrl: string | null;
  }>(initialProfile ?? { role: null, displayName: null, avatarUrl: null });
  const [loading, setLoading] = useState(false);

  // useMemo to prevent re-creating the client on every render
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    let isMounted = true;

    async function getUserData(sessionUser: User | null) {
      if (!sessionUser) {
        if (isMounted) {
          setUser(null);
          setProfileData({ role: null, displayName: null, avatarUrl: null });
          setLoading(false);
        }
        return;
      }

      // Check if user exists in the public.users database
      const { data: userRow, error } = await supabase
        .from("users")
        .select("role, full_name, avatar_url")
        .eq("id", sessionUser.id)
        .maybeSingle();

      if (error || !userRow) {
        // User row deleted or doesn't exist in DB -> treat as logged out
        if (isMounted) {
          setUser(null);
          setProfileData({ role: null, displayName: null, avatarUrl: null });
          setLoading(false);
        }
        return;
      }

      const role = userRow?.role ?? null;
      let displayName = userRow?.full_name ?? null;
      let avatarUrl = userRow?.avatar_url ?? null;

      // Brands: prefer profile_image and business_name from brand_profiles
      if (role === "brand" || role === "business") {
        const { data: bp } = await supabase
          .from("brand_profiles")
          .select("profile_image, business_name")
          .eq("user_id", sessionUser.id)
          .maybeSingle();
        if (bp?.profile_image) avatarUrl = bp.profile_image;
        if (bp?.business_name) displayName = bp.business_name;
      }

      if (isMounted) {
        setUser(sessionUser);
        setProfileData({ role, displayName, avatarUrl });
        setLoading(false);
      }
    }

    // Always check getUser() on client mount to verify session with Supabase server
    supabase.auth.getUser().then(({ data: { user: verifiedUser }, error }) => {
      if (error || !verifiedUser) {
        getUserData(null);
      } else {
        getUserData(verifiedUser);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        getUserData(null);
      } else {
        getUserData(session.user);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const profileHref =
    profileData.role === "manager"
      ? "/manager/dashboard"
      : profileData.role === "brand" || profileData.role === "business"
        ? "/brand/profile"
        : profileData.role === "influencer"
          ? "/influencer/profile"
          : profileData.role === "freelancer"
            ? `/profile/${user?.id}`
            : "/dashboard";     

  return (
    <nav className="border-b border-[#E8E5DF] bg-white/95 backdrop-blur sticky top-0 z-20 w-full">
      <div className="flex h-16 items-center px-4 gap-3">

        {user && <NavbarToggle />}

        <Link href="/" className="flex items-center">
          <span className="text-lg font-bold text-[#0F0F0F]">BrandLore</span>
        </Link>

        <div className="flex-1" />

        <div className="flex items-center gap-3">
          {!loading && !user && (
            <>
              <Link href="/login">
                <Button variant="ghost" className="rounded-xl">Login</Button>
              </Link>
              <Link href="/login?tab=signup">
                <Button className="rounded-xl bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white">
                  Sign Up
                </Button>
              </Link>
            </>
          )}
          {!loading && user && (
            <>
              <NotificationBell userId={user.id} />
              <Link href={profileHref}>
                <div className="flex items-center gap-2.5 rounded-xl px-3 py-1.5 hover:bg-[#F7F6F3] transition-colors cursor-pointer">
                  {profileData.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profileData.avatarUrl}
                      alt={profileData.displayName ?? ""}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  ) : (
                    <UserCircle2 className="w-8 h-8 text-[#6B6B6B]" />
                  )}
                  <span className="text-sm font-medium text-[#0F0F0F] hidden sm:block">
                    {profileData.displayName || user.email}
                  </span>
                </div>
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
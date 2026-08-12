"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Home, MessageCircle, ArrowLeft,
  Megaphone, Pencil, LayoutDashboard
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSidebar } from "./sidebar-provider"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import UnreadDot from "../components/unread-badge"

export default function Sidebar() {
  const { open, toggle } = useSidebar()
  const pathname = usePathname()
  const [role, setRole] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      setUserId(user.id)
      supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .maybeSingle()
        .then(({ data }) => setRole(data?.role ?? null))
    })
  }, [])

  const isManager = role === "manager"
  const isBrand = role === "brand" || role === "business"
  const isInfluencer = role === "influencer"
  const isFreelancer = role === "freelancer"

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 transition-opacity duration-300"
          onClick={toggle}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 z-50 flex flex-col
          h-screen w-64 bg-white border-r border-[#E8E5DF]
          transition-transform duration-300 ease-in-out
          ${open ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E8E5DF] px-5 shrink-0">
          <button
            onClick={toggle}
            className="rounded-lg p-1.5 text-[#6B6B6B] hover:bg-[#F7F6F3] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          {role && (
            <span className="flex items-center gap-1.5 text-xs text-purple-600 font-extrabold uppercase tracking-wide bg-purple-50 px-2 py-0.5 rounded border border-purple-100">
              {role}
            </span>
          )}
        </div>

        <nav className="flex-1 py-4 px-3 overflow-y-auto">

          {/* 1. BRAND NAVIGATION */}
          {isBrand && (
            <>
              <NavItem href="/" label="Home" icon={Home} pathname={pathname} onClick={toggle} />
              <NavItem href="/brand/campaigns" label="Campaigns" icon={Megaphone} pathname={pathname} onClick={toggle} />
              <MessagesNavItem pathname={pathname} userId={userId} toggle={toggle} label="Messages" />
            </>
          )}

          {/* 2. MANAGER NAVIGATION */}
          {isManager && (
            <>
              <NavItem href="/manager/dashboard" label="Dashboard" icon={LayoutDashboard} pathname={pathname} onClick={toggle} />
            </>
          )}

          {/* 3. INFLUENCER NAVIGATION */}
          {isInfluencer && (
            <>
              <NavItem href="/" label="Dashboard" icon={Home} pathname={pathname} onClick={toggle} exactMatch />
              <NavItem href="/influencer/profile" label="Edit Profile" icon={Pencil} pathname={pathname} onClick={toggle} exactMatch />
              <NavItem href="/brand/campaigns" label="Campaigns" icon={Megaphone} pathname={pathname} onClick={toggle} />
              <MessagesNavItem pathname={pathname} userId={userId} toggle={toggle} label="Messages" />
            </>
          )}

          {/* 4. FREELANCER NAVIGATION */}
          {isFreelancer && (
            <>
              <NavItem href="/" label="Home" icon={Home} pathname={pathname} onClick={toggle} exactMatch />
              <NavItem href="/brand/campaigns" label="Campaigns" icon={Megaphone} pathname={pathname} onClick={toggle} />
              <MessagesNavItem pathname={pathname} userId={userId} toggle={toggle} label="Messages" />
            </>
          )}

          {/* 5. GUEST / UNLOGGED VISITOR NAVIGATION */}
          {!userId && (
            <>
              <NavItem href="/" label="Home" icon={Home} pathname={pathname} onClick={toggle} exactMatch />
            </>
          )}

        </nav>

        <div className="p-3 border-t border-[#E8E5DF] shrink-0">
          <form
            action="/auth/signout"
            method="post"
            onSubmit={async (e) => {
              e.preventDefault();
              const supabase = createClient();
              await supabase.auth.signOut();
              e.currentTarget.submit();
            }}
          >
            <Button
              variant="ghost"
              type="submit"
              className="w-full justify-start gap-3 px-3 text-[#6B6B6B] hover:text-red-600 hover:bg-red-50 rounded-xl"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Sign Out</span>
            </Button>
          </form>
        </div>
      </aside>
    </>
  )
}

function MessagesNavItem({
  pathname,
  userId,
  toggle,
  label,
}: {
  pathname: string
  userId: string | null
  toggle: () => void
  label: string
}) {
  const isActive = pathname.startsWith("/messages")

  return (
    <Link href="/messages" onClick={toggle} className="block mb-1">
      <div className={`
        flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium
        transition-colors cursor-pointer
        ${isActive
          ? "bg-[#0F0F0F] text-white"
          : "text-[#6B6B6B] hover:bg-[#F7F6F3] hover:text-[#0F0F0F]"
        }
      `}>
        <MessageCircle className="w-4 h-4 shrink-0" />
        <span>{label}</span>
        {/* Show dot when not already on messages page and user is loaded */}
        {userId && !isActive && (
          <UnreadDot userId={userId} />
        )}
      </div>
    </Link>
  )
}

function NavItem({
  href, label, icon: Icon, pathname, onClick, exactMatch = false
}: {
  href: string
  label: string
  icon: React.ElementType
  pathname: string
  onClick: () => void
  exactMatch?: boolean
}) {
  const active = exactMatch
    ? pathname === href
    : pathname === href || (href !== "/" && pathname.startsWith(href))

  return (
    <Link href={href} onClick={onClick} className="block mb-1">
      <div className={`
        flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium
        transition-colors cursor-pointer
        ${active
          ? "bg-[#0F0F0F] text-white"
          : "text-[#6B6B6B] hover:bg-[#F7F6F3] hover:text-[#0F0F0F]"
        }
      `}>
        <Icon className="w-4 h-4 shrink-0" />
        <span>{label}</span>
      </div>
    </Link>
  )
}
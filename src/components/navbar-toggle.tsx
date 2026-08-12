"use client"

import { Menu } from "lucide-react"
import { useSidebar } from "./sidebar-provider"
import { Button } from "@/components/ui/button"

export default function NavbarToggle() {
  const { toggle } = useSidebar()
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      className="rounded-xl text-[#6B6B6B] hover:bg-[#F7F6F3]"
    >
      <Menu className="w-5 h-5" />
    </Button>
  )
}
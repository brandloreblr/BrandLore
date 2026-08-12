"use client"

import { createContext, useContext, useState } from "react"

const SidebarContext = createContext<{
  open: boolean
  toggle: () => void
}>({ open: false, toggle: () => {} })  // ← false

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)  // ← false
  return (
    <SidebarContext.Provider value={{ open, toggle: () => setOpen(o => !o) }}>
      {children}
    </SidebarContext.Provider>
  )
}

export function useSidebar() {
  return useContext(SidebarContext)
}
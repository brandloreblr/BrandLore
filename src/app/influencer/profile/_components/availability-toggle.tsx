"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import toast from "react-hot-toast"
import { Loader2 } from "lucide-react"

interface Props {
  userId: string
  initialValue: boolean
}

export default function AvailabilityToggle({ userId, initialValue }: Props) {
  const supabase = createClient()
  const [checked, setChecked] = useState(initialValue)
  const [loading, setLoading] = useState(false)

  const handleToggle = async (nextVal: boolean) => {
    setLoading(true)
    setChecked(nextVal)

    try {
      const { error } = await supabase
        .from("influencer_profiles")
        .update({ is_available: nextVal })
        .eq("user_id", userId)

      if (error) throw error

      toast.success(nextVal ? "You are now open for collaborations!" : "Availability paused.")
    } catch (err: any) {
      console.error(err)
      setChecked(!nextVal) // Revert state
      toast.error("Failed to update availability status.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center gap-2.5 bg-slate-50 border rounded-xl px-3.5 py-2.5">
      <div className="flex-1 min-w-0">
        <Label className="text-xs font-bold text-[#0F0F0F] block">Collaboration Status</Label>
        <span className="text-[10px] text-[#6B6B6B] block mt-0.5">
          {checked ? "Open for brand campaign bookings" : "Busy / Closed to brand bookings"}
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {loading && <Loader2 className="w-3.5 h-3.5 text-amber-500 animate-spin" />}
        <Switch
          checked={checked}
          onCheckedChange={handleToggle}
          disabled={loading}
          className="data-[state=checked]:bg-amber-500"
        />
      </div>
    </div>
  )
}

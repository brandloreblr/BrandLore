"use client"

import { useState, useEffect } from "react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { 
  ShieldAlert, CheckCircle2, XCircle, Loader2, AlertCircle, RefreshCw 
} from "lucide-react"
import toast from "react-hot-toast"
import { createClient } from "@/lib/supabase/client"

interface ModerationFlag {
  id: string
  deliverable_id?: string | null
  message_id?: string | null
  flagged_text: string
  reason: "phone_number" | "email" | "external_contact_keyword" | "social_handle"
  status: "pending_review" | "cleared" | "confirmed_violation"
  created_at: string
}

export default function ModerationQueue() {
  const supabase = createClient()

  const [flags, setFlags] = useState<ModerationFlag[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)

  const fetchFlags = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from("moderation_flags")
        .select("*")
        .eq("status", "pending_review")
        .order("created_at", { ascending: false })

      if (!error && data) {
        setFlags(data)
      }
    } catch (err) {
      console.error("Failed to fetch moderation flags:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFlags()
  }, [])

  const handleAction = async (flagId: string, action: "cleared" | "confirmed_violation") => {
    setProcessingId(flagId)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error("Unauthorized")

      const { error } = await supabase
        .from("moderation_flags")
        .update({
          status: action,
          reviewed_by: user.id
        })
        .eq("id", flagId)

      if (error) throw error

      toast.success(
        action === "cleared"
          ? "Flag cleared. Content approved for delivery."
          : "Violation confirmed. Flag recorded."
      )

      setFlags((prev) => prev.filter((f) => f.id !== flagId))
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to update moderation flag.")
    } finally {
      setProcessingId(null)
    }
  }

  const getReasonLabel = (reason: ModerationFlag["reason"]) => {
    switch (reason) {
      case "phone_number": return "Phone Number Detected"
      case "email": return "Email Address Detected"
      case "external_contact_keyword": return "External Keyword (WhatsApp/Telegram)"
      case "social_handle": return "Social Handle Detected"
      default: return reason
    }
  }

  if (loading) {
    return (
      <div className="border border-[#E8E5DF] rounded-2xl bg-white p-5 shadow-sm animate-pulse space-y-3">
        <div className="h-4 bg-slate-200 rounded w-1/4" />
        <div className="h-12 bg-slate-100 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="border border-[#E8E5DF] rounded-2xl bg-white shadow-sm overflow-hidden">
      <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between bg-[#F7F6F3]/50">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-amber-600" />
          <div>
            <h3 className="text-base font-bold text-black" style={{ fontFamily: "'Georgia', serif" }}>
              Content Moderation Queue
            </h3>
            <p className="text-xs text-[#6B6B6B]">
              Review flagged contact info in messages and deliverables ({flags.length} pending)
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchFlags}
          className="h-8 border-[#E8E5DF] text-xs font-semibold rounded-xl"
        >
          <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
        </Button>
      </div>

      <div className="p-5">
        {flags.length === 0 ? (
          <div className="text-center py-8 bg-[#F7F6F3]/30 rounded-xl border border-dashed border-[#E8E5DF]">
            <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
            <p className="text-xs font-bold text-[#0F0F0F]">Queue Clear</p>
            <p className="text-[10px] text-[#6B6B6B] mt-0.5">No pending moderation flags requiring review.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {flags.map((flag) => {
              const isProcessing = processingId === flag.id

              return (
                <div
                  key={flag.id}
                  className="border border-[#E8E5DF] rounded-xl p-4 bg-white shadow-2xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-100/60 border border-amber-200 text-amber-800">
                      {getReasonLabel(flag.reason)}
                    </span>
                    <span className="text-[10px] text-[#9B9B9B]">
                      {new Date(flag.created_at).toLocaleString()}
                    </span>
                  </div>

                  <div className="bg-amber-50/50 border border-amber-100 p-3 rounded-lg text-xs font-mono text-amber-900 break-all">
                    "{flag.flagged_text}"
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      size="sm"
                      onClick={() => handleAction(flag.id, "cleared")}
                      disabled={isProcessing}
                      className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg px-3 flex items-center gap-1"
                    >
                      {isProcessing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Clear Flag
                        </>
                      )}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleAction(flag.id, "confirmed_violation")}
                      disabled={isProcessing}
                      className="h-8 border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-xs rounded-lg px-3 flex items-center gap-1"
                    >
                      {isProcessing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-rose-500" /> Confirm Violation
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

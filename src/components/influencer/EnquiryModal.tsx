"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription 
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { 
  Send, Loader2, CheckCircle2, AlertCircle 
} from "lucide-react"
import toast from "react-hot-toast"
import { createClient } from "@/lib/supabase/client"

interface EnquiryModalProps {
  influencer: {
    id: string           // influencer_profiles.id
    userId: string       // users.id of influencer
    name: string
    avatarUrl?: string | null
  }
  open: boolean
  onClose: () => void
}

export default function EnquiryModal({
  influencer,
  open,
  onClose
}: EnquiryModalProps) {
  const router = useRouter()
  const supabase = createClient()

  const [initialMessage, setInitialMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (open) {
      setInitialMessage("")
      setSuccess(false)
      setError("")
      setLoading(false)
    }
  }, [open])

  const handleSendEnquiry = async () => {
    setLoading(true)
    setError("")

    try {
      const { data: { user }, error: authErr } = await supabase.auth.getUser()
      if (authErr || !user) {
        throw new Error("You must be signed in as a brand to send an enquiry.")
      }

      // 1. Insert into influencer_enquiries
      const { data: enquiry, error: insertErr } = await supabase
        .from("influencer_enquiries")
        .insert({
          brand_id: user.id,
          influencer_id: influencer.id,
          initial_message: initialMessage.trim() || null,
          status: "pending"
        })
        .select()
        .single()

      if (insertErr) {
        if (insertErr.code === "23505") {
          throw new Error("You already have an active or pending enquiry with this influencer.")
        }
        throw new Error(insertErr.message || "Failed to send enquiry.")
      }

      // 2. Insert initial pending message into messages queue if initial message provided
      if (initialMessage.trim() && enquiry) {
        await supabase
          .from("messages")
          .insert({
            sender_id: user.id,
            receiver_id: influencer.userId,
            content: initialMessage.trim(),
            sender_role: "business",
            enquiry_id: enquiry.id,
            message_type: "influencer_enquiry",
            status: "pending"
          })
      }

      setSuccess(true)
      setLoading(false)
    } catch (err: any) {
      console.error(err)
      setError(err.message || "Failed to send enquiry.")
      toast.error(err.message || "Failed to send enquiry.")
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md border border-[#E8E5DF] rounded-2xl bg-white shadow-2xl p-6">
        
        {/* Step 1: Send Enquiry */}
        {!success && (
          <div className="space-y-6">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 border overflow-hidden shrink-0 flex items-center justify-center font-bold text-amber-700">
                  {influencer.avatarUrl ? (
                    <img src={influencer.avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    influencer.name?.charAt(0) ?? "I"
                  )}
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-black" style={{ fontFamily: "'Georgia', serif" }}>
                    Send Enquiry to {influencer.name}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-[#6B6B6B]">
                    Connect directly to discuss collaboration details.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {error && (
              <div className="bg-rose-50 text-rose-700 p-3.5 rounded-xl text-xs border border-rose-100 font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Message Area */}
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold text-[#6B6B6B] uppercase tracking-wide">
                Message to influencer (optional)
              </Label>
              <Textarea
                placeholder="Hi! We'd like to collaborate on an Instagram Reel sponsorship for our brand launch..."
                value={initialMessage}
                onChange={e => setInitialMessage(e.target.value)}
                rows={4}
                className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/40 resize-none text-xs"
              />
            </div>

            <div className="pt-2 flex flex-col gap-3">
              <Button
                onClick={handleSendEnquiry}
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Enquiry...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Enquiry</span>
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                onClick={onClose}
                disabled={loading}
                className="w-full h-11 rounded-xl text-[#6B6B6B] text-xs font-bold"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Enquiry Sent Success screen */}
        {success && (
          <div className="space-y-6 text-center py-2 animate-fade-in">
            <div className="mx-auto w-14 h-14 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <DialogTitle className="text-xl font-bold text-black" style={{ fontFamily: "'Georgia', serif" }}>
                Enquiry Sent!
              </DialogTitle>
              <p className="text-xs text-[#6B6B6B] leading-relaxed px-2">
                Your collaboration enquiry has been sent to {influencer.name}.
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <Link href="/messages" onClick={onClose} className="w-full">
                <Button
                  className="w-full h-11 rounded-xl bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white font-bold text-xs flex items-center justify-center"
                >
                  View Messages
                </Button>
              </Link>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

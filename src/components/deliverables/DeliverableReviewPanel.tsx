"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { 
  CheckCircle2, AlertTriangle, MessageSquare, Loader2, ShieldAlert, 
  Send, FileCheck, ExternalLink, User 
} from "lucide-react"
import toast from "react-hot-toast"
import { getSharedAblyRealtime, ensureRoomAuthorization } from "@/components/ably-chat-provider"

interface Comment {
  id: string
  deliverable_id: string
  author_id: string
  body: string
  created_at: string
  users?: {
    full_name: string
    avatar_url: string | null
    role: string
  }
}

interface DeliverableFile {
  id: string
  file_type: "video" | "image" | "pdf" | "link" | "other"
  file_url: string
  file_name?: string | null
}

interface DeliverableReviewPanelProps {
  deliverableId: string
  currentStatus: string
  files?: DeliverableFile[]
  userRole: "brand" | "business" | "freelancer" | "influencer" | "manager"
  currentUserId: string
  dealType?: "campaign_application" | "influencer_enquiry"
  dealId?: string
  onReviewed?: () => void
}

export default function DeliverableReviewPanel({
  deliverableId,
  currentStatus,
  files = [],
  userRole,
  currentUserId,
  dealType,
  dealId,
  onReviewed
}: DeliverableReviewPanelProps) {
  const [comments, setComments] = useState<Comment[]>([])
  const [loadingComments, setLoadingComments] = useState(true)
  const [newCommentBody, setNewCommentBody] = useState("")
  const [submittingComment, setSubmittingComment] = useState(false)

  // Review action state
  const [reviewing, setReviewing] = useState(false)
  const [flaggedNotice, setFlaggedNotice] = useState(false)
  const [moderationReason, setModerationReason] = useState<string | null>(null)

  const fetchComments = async () => {
    try {
      const res = await fetch(`/api/deliverables/${deliverableId}/comments`)
      const data = await res.json()
      if (res.ok && data.comments) {
        setComments(data.comments)
      }
    } catch (err) {
      console.error("Failed to load deliverable comments:", err)
    } finally {
      setLoadingComments(false)
    }
  }

  useEffect(() => {
    fetchComments()
  }, [deliverableId])

  // Real-time Ably channel subscription for instant comment sync
  useEffect(() => {
    if (!dealType || !dealId) return

    let isClosed = false
    const channelName = `deal:${dealType}:${dealId}:updates`
    let ablyChannel: any = null

    const handleRealtimeMessage = (msg: any) => {
      if (isClosed) return
      const eventData = msg.data || {}
      if (!eventData.deliverableId || eventData.deliverableId === deliverableId) {
        fetchComments()
      }
    }

    const setupRealtime = async () => {
      await ensureRoomAuthorization(`deal:${dealType}:${dealId}`)
      if (isClosed) return

      const realtime = getSharedAblyRealtime()
      if (realtime) {
        ablyChannel = realtime.channels.get(channelName)
        ablyChannel.subscribe(handleRealtimeMessage)
      }
    }

    setupRealtime()

    return () => {
      isClosed = true
      if (ablyChannel) {
        ablyChannel.unsubscribe(handleRealtimeMessage)
      }
    }
  }, [dealType, dealId, deliverableId])

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCommentBody.trim()) return

    setSubmittingComment(true)
    setFlaggedNotice(false)

    try {
      const res = await fetch(`/api/deliverables/${deliverableId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: newCommentBody.trim() })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || "Failed to post comment.")
      }

      if (data.flagged) {
        setFlaggedNotice(true)
        setModerationReason(data.moderationReason)
        toast.error("Comment held for manager review.", { icon: "⚠️" })
      } else {
        toast.success("Comment posted!")
      }

      setNewCommentBody("")
      fetchComments()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to post comment.")
    } finally {
      setSubmittingComment(false)
    }
  }

  const handleReviewAction = async (action: "approve" | "request_changes") => {
    setReviewing(true)
    setFlaggedNotice(false)

    try {
      const res = await fetch(`/api/deliverables/${deliverableId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          feedback_text: newCommentBody.trim() || undefined
        })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || "Review action failed.")
      }

      if (data.flagged) {
        setFlaggedNotice(true)
        setModerationReason(data.moderationReason)
        toast.error("Feedback comment held for manager review.", { icon: "⚠️" })
      } else {
        toast.success(
          action === "approve"
            ? "Deliverable approved!"
            : "Revisions requested and comment added to thread."
        )
      }

      setNewCommentBody("")
      fetchComments()
      if (onReviewed) onReviewed()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Action failed.")
    } finally {
      setReviewing(false)
    }
  }

  return (
    <div className="border border-[#E8E5DF] bg-white rounded-2xl p-5 shadow-sm space-y-5">
      {/* Header & Status Badge */}
      <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
        <div className="flex items-center gap-2">
          <FileCheck className="w-4 h-4 text-amber-600" />
          <h4 className="text-sm font-bold text-black" style={{ fontFamily: "'Georgia', serif" }}>
            Deliverable Review & Discussion Thread
          </h4>
        </div>
        <span className={`text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full border ${
          currentStatus === "approved" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
          currentStatus === "changes_requested" ? "bg-rose-50 text-rose-700 border-rose-200" :
          "bg-amber-50 text-amber-700 border-amber-200"
        }`}>
          Status: {currentStatus}
        </span>
      </div>

      {/* Submitted Files & Media Links at Top */}
      {files.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B6B6B]">
            Submitted Artifacts ({files.length})
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {files.map((file) => (
              <a
                key={file.id}
                href={file.file_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between p-3 bg-[#F7F6F3] hover:bg-amber-50/50 rounded-xl border border-[#E8E5DF] transition-colors text-xs font-semibold text-[#0F0F0F] group"
              >
                <div className="flex items-center gap-2 truncate">
                  <FileCheck className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="truncate">{file.file_name || file.file_url}</span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 shrink-0 ml-2" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Moderation Alert Banner */}
      {flaggedNotice && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-xl flex items-start gap-2 text-xs">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Content Held for Review</p>
            <p className="text-[11px] text-amber-700 mt-0.5">
              Your comment contains potential contact information ({moderationReason || "external contact"}) and has been queued for manager review before being delivered to the other party.
            </p>
          </div>
        </div>
      )}

      {/* Threaded Comments Section (Jira-style) */}
      <div className="space-y-3 pt-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B6B6B]">
          Discussion Thread ({comments.length})
        </p>

        {loadingComments ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-12 bg-slate-100 rounded-xl" />
            <div className="h-12 bg-slate-100 rounded-xl" />
          </div>
        ) : comments.length === 0 ? (
          <div className="p-4 text-center bg-[#F7F6F3]/40 border border-dashed border-[#E8E5DF] rounded-xl text-xs text-[#6B6B6B]">
            No comments in this thread yet. Post feedback or ask a question below.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {comments.map((c) => {
              const isMe = c.author_id === currentUserId
              const authorName = c.users?.full_name || (isMe ? "You" : "User")
              const roleTag = c.users?.role ? `(${c.users.role})` : ""

              return (
                <div
                  key={c.id}
                  className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                    isMe
                      ? "bg-slate-50 border-slate-200 ml-4"
                      : "bg-[#F7F6F3] border-[#E8E5DF] mr-4"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-[#6B6B6B]">
                    <span className="font-bold text-[#0F0F0F] flex items-center gap-1.5">
                      <User className="w-3 h-3 text-slate-400" />
                      {authorName} <span className="text-[10px] text-amber-700 font-semibold">{roleTag}</span>
                    </span>
                    <span>{new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="text-[#3D3D3D] leading-relaxed break-words whitespace-pre-wrap">{c.body}</p>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Reply Input & Brand Review Controls */}
      <form onSubmit={handlePostComment} className="space-y-3 pt-2 border-t border-[#E8E5DF]">
        <Textarea
          placeholder="Add a comment to this deliverable thread..."
          value={newCommentBody}
          onChange={(e) => setNewCommentBody(e.target.value)}
          rows={2}
          className="rounded-xl border-[#E8E5DF] bg-white text-xs resize-none focus-visible:ring-amber-400/40"
        />

        <div className="flex items-center justify-between gap-2">
          {/* Post Comment Button */}
          <Button
            type="submit"
            disabled={submittingComment || !newCommentBody.trim()}
            size="sm"
            className="h-8 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white font-bold text-xs rounded-xl flex items-center gap-1.5"
          >
            {submittingComment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Post Comment</span>
          </Button>

          {/* Brand Action Buttons */}
          {(userRole === "brand" || userRole === "business") && currentStatus !== "approved" && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={() => handleReviewAction("request_changes")}
                disabled={reviewing}
                size="sm"
                variant="outline"
                className="h-8 border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-xs rounded-xl flex items-center gap-1"
              >
                {reviewing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />}
                <span>Request Changes</span>
              </Button>

              <Button
                type="button"
                onClick={() => handleReviewAction("approve")}
                disabled={reviewing}
                size="sm"
                className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1"
              >
                {reviewing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Approve Deliverable</span>
              </Button>
            </div>
          )}
        </div>
      </form>
    </div>
  )
}

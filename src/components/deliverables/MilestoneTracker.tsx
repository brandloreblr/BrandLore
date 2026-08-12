"use client"

import { useState, useEffect } from "react"
import { getSharedAblyRealtime, ensureRoomAuthorization } from "@/components/ably-chat-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { 
  CheckCircle2, Clock, Plus, ChevronDown, ChevronUp, FileCheck, 
  Calendar, Loader2, Sparkle, AlertCircle, UploadCloud, Paperclip, 
  Trash2, FileText, Download, ExternalLink, Film, Image as ImageIcon
} from "lucide-react"
import toast from "react-hot-toast"
import DeliverableSubmitForm from "./DeliverableSubmitForm"
import DeliverableReviewPanel from "./DeliverableReviewPanel"
import { createClient } from "@/lib/supabase/client"

interface MilestoneAttachment {
  id: string
  milestone_id: string
  deal_type: string
  deal_id: string
  file_url: string
  file_name?: string | null
  file_size?: number | null
  uploaded_by: string
  created_at: string
}

interface Milestone {
  id: string
  deal_type: string
  deal_id: string
  title: string
  description?: string | null
  order_index: number
  status: "pending" | "submitted" | "approved"
  due_date?: string | null
  deliverables?: any[]
  attachments?: MilestoneAttachment[]
}

interface MilestoneTrackerProps {
  dealType: "campaign_application" | "influencer_enquiry"
  dealId: string
  userRole: "brand" | "business" | "freelancer" | "influencer" | "manager"
  currentUserId: string
}

export default function MilestoneTracker({
  dealType,
  dealId,
  userRole,
  currentUserId
}: MilestoneTrackerProps) {
  const supabase = createClient()

  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [showSubmitModal, setShowSubmitModal] = useState<string | null>(null)

  // New milestone form state
  const [newTitle, setNewTitle] = useState("")
  const [newDesc, setNewDesc] = useState("")
  const [newDueDate, setNewDueDate] = useState("")
  const [adding, setAdding] = useState(false)

  // Reference attachments state (only for campaign_application)
  const [refFiles, setRefFiles] = useState<File[]>([])
  const [uploadStatusMsg, setUploadStatusMsg] = useState("")

  // 1. Ably channel subscription for real-time deal updates using shared Ably client
  useEffect(() => {
    let isChannelClosed = false
    const channelName = `deal:${dealType}:${dealId}:updates`
    let ablyChannel: any = null

    const handleUpdate = () => {
      if (!isChannelClosed) {
        fetchMilestones()
      }
    }

    const setupRealtime = async () => {
      await ensureRoomAuthorization(`deal:${dealType}:${dealId}`)
      if (isChannelClosed) return

      const realtime = getSharedAblyRealtime()
      if (realtime) {
        ablyChannel = realtime.channels.get(channelName)
        ablyChannel.subscribe(handleUpdate)
      }
    }

    setupRealtime()

    return () => {
      isChannelClosed = true
      if (ablyChannel) {
        ablyChannel.unsubscribe(handleUpdate)
      }
    }
  }, [dealType, dealId])

  const fetchMilestones = async () => {
    try {
      const res = await fetch(`/api/deals/${dealType}/${dealId}/milestones`)
      const data = await res.json()
      if (res.ok && data.milestones) {
        setMilestones(data.milestones)
      }
    } catch (err) {
      console.error("Failed to fetch milestones:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMilestones()
  }, [dealType, dealId])

  const handleRefFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selected = Array.from(e.target.files)
      setRefFiles(prev => [...prev, ...selected])
    }
    e.target.value = ""
  }

  const handleRemoveRefFile = (index: number) => {
    setRefFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleCreateMilestone = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return

    setAdding(true)
    setUploadStatusMsg("")

    let uploadedAttachments: { file_url: string; file_name: string; file_size: number }[] = []
    let milestoneCreated = false
    let createdMilestoneId: string | null = null

    try {
      // Step A: Upload reference files if campaign_application and files selected
      if (dealType === "campaign_application" && refFiles.length > 0) {
        setUploadStatusMsg(`Uploading ${refFiles.length} reference file(s)...`)

        for (let i = 0; i < refFiles.length; i++) {
          const file = refFiles[i]
          const ext = file.name.split(".").pop() || "bin"
          const storagePath = `${dealId}/milestone_refs/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`

          const { data: uploadData, error: uploadErr } = await supabase.storage
            .from("deliverables")
            .upload(storagePath, file, { cacheControl: "3600", upsert: true })

          if (uploadErr) {
            throw new Error(`Failed to upload reference file "${file.name}": ${uploadErr.message}`)
          }

          uploadedAttachments.push({
            file_url: uploadData.path,
            file_name: file.name,
            file_size: file.size
          })
        }
      }

      // Step B: Create Milestone
      setUploadStatusMsg("Saving milestone details...")
      const res = await fetch(`/api/deals/${dealType}/${dealId}/milestones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim() || null,
          order_index: milestones.length + 1,
          due_date: newDueDate || null
        })
      })

      const data = await res.json()

      if (!res.ok || !data.milestone) {
        throw new Error(data.error || "Failed to create milestone.")
      }

      milestoneCreated = true
      createdMilestoneId = data.milestone.id

      // Step C: Insert milestone_attachments rows
      if (uploadedAttachments.length > 0 && createdMilestoneId) {
        setUploadStatusMsg("Linking reference attachments...")
        const attachmentRows = uploadedAttachments.map(att => ({
          milestone_id: createdMilestoneId,
          deal_type: dealType,
          deal_id: dealId,
          file_url: att.file_url,
          file_name: att.file_name,
          file_size: att.file_size,
          uploaded_by: currentUserId
        }))

        const { error: attInsertErr } = await supabase
          .from("milestone_attachments")
          .insert(attachmentRows)

        if (attInsertErr) {
          console.error("Attachment insert failed:", attInsertErr)
          toast.error(`Milestone created, but failed to link reference attachments: ${attInsertErr.message}`)
        }
      }

      toast.success("Milestone created successfully!")
      setNewTitle("")
      setNewDesc("")
      setNewDueDate("")
      setRefFiles([])
      setShowAddForm(false)
      fetchMilestones()
    } catch (err: any) {
      console.error("Milestone creation error:", err)
      if (milestoneCreated) {
        toast.error(`Milestone created, but attachment processing failed: ${err.message}`)
      } else {
        toast.error(err.message || "Failed to create milestone.")
      }
    } finally {
      setAdding(false)
      setUploadStatusMsg("")
    }
  }

  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})

  useEffect(() => {
    const resolveSignedUrls = async () => {
      const pathsToResolve: string[] = []
      milestones.forEach(m => {
        m.attachments?.forEach(att => {
          if (att.file_url && !att.file_url.startsWith("http")) {
            pathsToResolve.push(att.file_url)
          }
        })
        m.deliverables?.forEach(d => {
          d.deliverable_files?.forEach((df: any) => {
            if (df.file_url && !df.file_url.startsWith("http")) {
              pathsToResolve.push(df.file_url)
            }
          })
        })
      })

      if (pathsToResolve.length === 0) return

      const uniquePaths = Array.from(new Set(pathsToResolve))
      const newUrls: Record<string, string> = {}

      await Promise.all(
        uniquePaths.map(async (path) => {
          try {
            const { data, error } = await supabase.storage
              .from("deliverables")
              .createSignedUrl(path, 3600)
            if (!error && data?.signedUrl) {
              newUrls[path] = data.signedUrl
            }
          } catch (err) {
            console.error("Failed to create signed URL for path:", path, err)
          }
        })
      )

      setSignedUrls(prev => ({ ...prev, ...newUrls }))
    }

    if (milestones.length > 0) {
      resolveSignedUrls()
    }
  }, [milestones])

  const getAttachmentUrl = (fileUrl: string) => {
    if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) {
      return fileUrl
    }
    return signedUrls[fileUrl] || ""
  }

  const formatFileSize = (bytes?: number | null) => {
    if (!bytes) return ""
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const isImageFile = (fileName?: string | null) => {
    if (!fileName) return false
    return /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(fileName)
  }

  const isVideoFile = (fileName?: string | null) => {
    if (!fileName) return false
    return /\.(mp4|webm|mov|m4v)$/i.test(fileName)
  }

  if (loading) {
    return (
      <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5 shadow-sm animate-pulse space-y-3">
        <div className="h-4 bg-slate-200 rounded w-1/3" />
        <div className="h-10 bg-slate-100 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="bg-white border border-[#E8E5DF] rounded-2xl p-5 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
        <div className="flex items-center gap-2">
          <Sparkle className="w-4 h-4 text-amber-500 fill-amber-400" />
          <h3 className="text-sm font-bold text-black" style={{ fontFamily: "'Georgia', serif" }}>
            Project Milestones & Deliverables
          </h3>
        </div>

        {(userRole === "brand" || userRole === "business" || userRole === "freelancer") && (
          <Button
            size="sm"
            onClick={() => setShowAddForm(!showAddForm)}
            className="h-8 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white text-xs font-bold rounded-xl flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Milestone</span>
          </Button>
        )}
      </div>

      {/* Add Milestone Form */}
      {showAddForm && (
        <form onSubmit={handleCreateMilestone} className="bg-[#F7F6F3] p-4 rounded-xl border border-[#E8E5DF] space-y-3 animate-fade-in">
          <h4 className="text-xs font-bold text-black">Create New Milestone</h4>
          <Input
            placeholder="Milestone title (e.g. Initial Reel Draft, Final Video Edit)..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="h-9 text-xs bg-white border-[#E8E5DF] rounded-lg"
            required
          />
          <Textarea
            placeholder="Description of deliverables expected..."
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            rows={2}
            className="text-xs bg-white border-[#E8E5DF] rounded-lg resize-none"
          />

          {/* Reference Media File Input - ONLY for campaign_application deals */}
          {dealType === "campaign_application" && (
            <div className="space-y-2 border-t border-[#E8E5DF] pt-3">
              <label className="text-[11px] font-bold uppercase tracking-wide text-[#6B6B6B] flex items-center justify-between">
                <span>Reference Media / Brief Attachments (Optional)</span>
                <span className="text-[10px] text-amber-700 font-normal lowercase">Video, Image, PDF or Docs</span>
              </label>

              <label className="border-2 border-dashed border-[#E8E5DF] hover:border-amber-400 rounded-xl p-3 flex items-center justify-center gap-2 cursor-pointer transition-colors text-center bg-white">
                <UploadCloud className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-semibold text-[#0F0F0F]">Attach Reference Media (Video / Image / Doc)</span>
                <input
                  type="file"
                  multiple
                  onChange={handleRefFileChange}
                  className="hidden"
                  accept="video/*,image/*,application/pdf,.doc,.docx,.txt"
                />
              </label>

              {refFiles.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {refFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-white p-2 rounded-lg border border-[#E8E5DF] text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <Paperclip className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="font-semibold text-black truncate">{file.name}</span>
                        <span className="text-[10px] text-muted-foreground">({formatFileSize(file.size)})</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRefFile(idx)}
                        className="text-rose-500 hover:text-rose-700 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {uploadStatusMsg && (
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-amber-600" />
              <span>{uploadStatusMsg}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <div className="flex items-center gap-1.5 text-xs text-[#6B6B6B]">
              <Calendar className="w-3.5 h-3.5" />
              <span>Due Date:</span>
            </div>
            <Input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="h-8 text-xs bg-white border-[#E8E5DF] rounded-lg w-auto"
            />
            <Button
              type="submit"
              disabled={adding || !newTitle.trim()}
              className="h-8 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-lg ml-auto"
            >
              {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save Milestone"}
            </Button>
          </div>
        </form>
      )}

      {/* Milestones List */}
      {milestones.length === 0 ? (
        <div className="text-center py-6 bg-[#F7F6F3]/50 rounded-xl border border-dashed border-[#E8E5DF] space-y-3">
          <FileCheck className="w-8 h-8 mx-auto text-slate-400 mb-1.5" />
          <div>
            <p className="text-xs font-semibold text-[#0F0F0F]">No Milestones Created Yet</p>
            <p className="text-[10px] text-[#6B6B6B] mt-0.5">
              Add project milestones to structure campaign deliverables and media files.
            </p>
          </div>
          {(userRole === "brand" || userRole === "business" || userRole === "freelancer") && !showAddForm && (
            <Button
              size="sm"
              onClick={() => setShowAddForm(true)}
              className="h-8 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white text-xs font-bold rounded-xl inline-flex items-center gap-1 px-4"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Milestone</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {milestones.map((m) => {
            const isExpanded = expandedId === m.id
            const isSubmitting = showSubmitModal === m.id
            const hasDeliverables = m.deliverables && m.deliverables.length > 0
            const hasAttachments = m.attachments && m.attachments.length > 0

            return (
              <div key={m.id} className="border border-[#E8E5DF] rounded-xl overflow-hidden bg-white shadow-2xs">
                {/* Milestone Row Header */}
                <div 
                  onClick={() => setExpandedId(isExpanded ? null : m.id)}
                  className="p-3 bg-[#F7F6F3]/60 hover:bg-[#F7F6F3] cursor-pointer flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {m.status === "approved" ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : m.status === "submitted" ? (
                      <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-slate-300 shrink-0" />
                    )}

                    <div>
                      <h4 className="text-xs font-bold text-black flex items-center gap-2">
                        <span>Milestone {m.order_index}: {m.title}</span>
                        {hasAttachments && (
                          <span className="text-[10px] bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.2 rounded font-semibold inline-flex items-center gap-1">
                            <Paperclip className="w-2.5 h-2.5" /> {m.attachments?.length} ref
                          </span>
                        )}
                      </h4>
                      {m.due_date && (
                        <p className="text-[10px] text-[#6B6B6B] flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          Due: {new Date(m.due_date).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
                      m.status === "approved" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                      m.status === "submitted" ? "bg-amber-50 text-amber-700 border-amber-200" :
                      "bg-slate-100 text-slate-600 border-slate-200"
                    }`}>
                      {m.status}
                    </span>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="p-4 border-t border-[#E8E5DF] space-y-4 bg-white animate-fade-in">
                    {m.description && (
                      <p className="text-xs text-[#3D3D3D] leading-relaxed">{m.description}</p>
                    )}

                    {/* Step 4 Display: Reference Attachments for Milestone */}
                    {hasAttachments && (
                      <div className="bg-amber-50/50 p-3 rounded-xl border border-amber-200/80 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h5 className="text-[11px] font-bold text-amber-900 uppercase tracking-wide flex items-center gap-1.5">
                            <Paperclip className="w-3.5 h-3.5 text-amber-600" />
                            <span>Reference Media & Brief Attachments ({m.attachments?.length})</span>
                          </h5>
                          <span className="text-[10px] text-amber-700 font-medium">Provided by Brand</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {m.attachments?.map((att) => {
                            const url = getAttachmentUrl(att.file_url)
                            const isImg = isImageFile(att.file_name)
                            const isVid = isVideoFile(att.file_name)

                            return (
                              <div key={att.id} className="border border-amber-200 bg-white rounded-lg p-2.5 flex flex-col justify-between space-y-2 shadow-2xs">
                                {isImg ? (
                                  <div className="relative group rounded-md overflow-hidden bg-slate-100 border border-slate-200 aspect-video flex items-center justify-center">
                                    <img src={url} alt={att.file_name || "Reference Image"} className="object-cover w-full h-full" />
                                    <a
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity gap-1"
                                    >
                                      <ExternalLink className="w-4 h-4" /> Preview
                                    </a>
                                  </div>
                                ) : isVid ? (
                                  <div className="rounded-md overflow-hidden bg-black aspect-video flex items-center justify-center">
                                    <video controls className="w-full h-full max-h-44 object-contain" src={url} />
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 py-1">
                                    <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
                                      <FileText className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-bold text-black truncate">{att.file_name || "Reference Document"}</p>
                                      {att.file_size && (
                                        <p className="text-[10px] text-slate-500">{formatFileSize(att.file_size)}</p>
                                      )}
                                    </div>
                                  </div>
                                )}

                                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                                  <span className="text-[10px] text-slate-500 truncate max-w-[120px]">
                                    {att.file_name}
                                  </span>
                                  <a
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download={att.file_name || true}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-900 hover:underline"
                                  >
                                    <Download className="w-3 h-3" /> Download
                                  </a>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Deliverables under this milestone */}
                    <div className="space-y-3">
                      <h5 className="text-[11px] font-bold text-[#6B6B6B] uppercase tracking-wide">
                        Deliverable Submissions ({m.deliverables?.length || 0})
                      </h5>

                      {hasDeliverables ? (
                        m.deliverables?.map((d) => (
                          <div key={d.id} className="border border-[#E8E5DF] rounded-xl p-3 bg-[#F7F6F3]/30 space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span>Version {d.version}</span>
                              <span className={`text-[10px] uppercase px-2 py-0.5 rounded border ${
                                d.status === "approved" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                d.status === "changes_requested" ? "bg-rose-50 text-rose-700 border-rose-200" :
                                "bg-amber-50 text-amber-700 border-amber-200"
                              }`}>
                                {d.status}
                              </span>
                            </div>

                            {/* Files */}
                            {d.deliverable_files && d.deliverable_files.length > 0 && (
                              <div className="space-y-1 pt-1">
                                {d.deliverable_files.map((file: any) => (
                                  <a
                                    key={file.id}
                                    href={file.file_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-2 text-xs text-amber-700 hover:underline font-semibold bg-white p-2 rounded-lg border border-[#E8E5DF]"
                                  >
                                    <FileCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    <span className="truncate">{file.file_name || file.file_url}</span>
                                  </a>
                                ))}
                              </div>
                            )}

                            {/* Brand feedback if present */}
                            {d.brand_feedback && (
                              <div className="bg-amber-50/60 border border-amber-100 p-2.5 rounded-lg text-xs text-amber-900 mt-2">
                                <p className="font-bold text-[10px] uppercase text-amber-700">Brand Feedback:</p>
                                <p className="mt-0.5 italic">"{d.brand_feedback}"</p>
                              </div>
                            )}

                            {/* Threaded Discussion Card & Review Panel */}
                            <DeliverableReviewPanel
                              deliverableId={d.id}
                              currentStatus={d.status}
                              files={d.deliverable_files}
                              userRole={userRole}
                              currentUserId={currentUserId}
                              dealType={dealType}
                              dealId={dealId}
                              onReviewed={fetchMilestones}
                            />
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground italic">No deliverables submitted for this milestone yet.</p>
                      )}
                    </div>

                    {/* Talent submission trigger */}
                    {userRole === "freelancer" && m.status !== "approved" && (
                      <div className="pt-2">
                        {isSubmitting ? (
                          <DeliverableSubmitForm
                            dealType={dealType}
                            dealId={dealId}
                            milestoneId={m.id}
                            milestoneTitle={m.title}
                            onSuccess={() => {
                              setShowSubmitModal(null)
                              fetchMilestones()
                            }}
                          />
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => setShowSubmitModal(m.id)}
                            className="h-8 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white text-xs font-bold rounded-lg w-full"
                          >
                            Submit Deliverable for Milestone {m.order_index}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

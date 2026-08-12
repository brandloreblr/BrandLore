"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { 
  UploadCloud, Link as LinkIcon, FileText, Loader2, Plus, Trash2, CheckCircle2 
} from "lucide-react"
import toast from "react-hot-toast"
import { createClient } from "@/lib/supabase/client"

interface FileItem {
  file_type: "video" | "image" | "pdf" | "link" | "other"
  file_url: string
  file_name: string
}

interface DeliverableSubmitFormProps {
  dealType: "campaign_application" | "influencer_enquiry"
  dealId: string
  milestoneId?: string
  milestoneTitle?: string
  onSuccess?: () => void
}

export default function DeliverableSubmitForm({
  dealType,
  dealId,
  milestoneId,
  milestoneTitle,
  onSuccess
}: DeliverableSubmitFormProps) {
  const supabase = createClient()

  const [files, setFiles] = useState<FileItem[]>([])
  const [fileUrlInput, setFileUrlInput] = useState("")
  const [fileNameInput, setFileNameInput] = useState("")
  const [fileTypeInput, setFileTypeInput] = useState<FileItem["file_type"]>("video")
  const [notes, setNotes] = useState("")
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Direct storage upload to 'deliverables' bucket
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return

    const file = fileList[0]
    setUploading(true)

    try {
      const ext = file.name.split(".").pop()
      const path = `${dealId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`

      const { data, error } = await supabase.storage
        .from("deliverables")
        .upload(path, file, { cacheControl: "3600", upsert: true })

      if (error) throw error

      // Get path reference
      const fileType: FileItem["file_type"] = 
        file.type.startsWith("video/") ? "video" :
        file.type.startsWith("image/") ? "image" :
        file.type.includes("pdf") ? "pdf" : "other"

      setFiles((prev) => [
        ...prev,
        {
          file_type: fileType,
          file_url: data.path,
          file_name: file.name
        }
      ])

      toast.success(`Uploaded ${file.name}`)
    } catch (err: any) {
      console.error("Storage upload failed:", err)
      toast.error(err.message || "Failed to upload file to storage bucket.")
    } finally {
      setUploading(false)
      e.target.value = ""
    }
  }

  const handleAddLinkItem = () => {
    if (!fileUrlInput.trim()) return
    setFiles((prev) => [
      ...prev,
      {
        file_type: fileTypeInput,
        file_url: fileUrlInput.trim(),
        file_name: fileNameInput.trim() || fileUrlInput.trim()
      }
    ])
    setFileUrlInput("")
    setFileNameInput("")
  }

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmitDeliverable = async (e: React.FormEvent) => {
    e.preventDefault()
    if (files.length === 0) {
      toast.error("Please upload at least one file or add a file link.")
      return
    }

    setSubmitting(true)

    try {
      const res = await fetch("/api/deliverables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deal_type: dealType,
          deal_id: dealId,
          milestone_id: milestoneId || null,
          files,
          notes
        })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || "Failed to submit deliverable.")
      }

      toast.success("Deliverable submitted for review!")
      setFiles([])
      setNotes("")
      if (onSuccess) onSuccess()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Submission failed.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmitDeliverable} className="border border-[#E8E5DF] bg-white rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
        <div>
          <h4 className="text-sm font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>
            Submit Deliverable
          </h4>
          {milestoneTitle && (
            <p className="text-xs text-amber-700 font-semibold mt-0.5">
              Linked to Milestone: {milestoneTitle}
            </p>
          )}
        </div>
        <span className="text-[10px] bg-amber-100/60 border border-amber-200 text-amber-800 px-2 py-0.5 rounded-full font-bold">
          Storage Encrypted
        </span>
      </div>

      {/* Upload button & file link addition */}
      <div className="space-y-3">
        <Label className="text-[11px] font-bold uppercase tracking-wide text-[#6B6B6B]">
          Deliverable Files & Media Links
        </Label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* File Upload Box */}
          <label className="border-2 border-dashed border-[#E8E5DF] hover:border-amber-400 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer transition-colors text-center bg-[#F7F6F3]/30">
            {uploading ? (
              <Loader2 className="w-5 h-5 text-amber-500 animate-spin mb-1" />
            ) : (
              <UploadCloud className="w-5 h-5 text-amber-500 mb-1" />
            )}
            <span className="text-xs font-bold text-[#0F0F0F]">Upload File</span>
            <span className="text-[10px] text-[#9B9B9B] mt-0.5">Video, Image, or PDF</span>
            <input
              type="file"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
              accept="video/*,image/*,application/pdf"
            />
          </label>

          {/* Add Link Input */}
          <div className="space-y-2 border border-[#E8E5DF] rounded-xl p-3 bg-white">
            <div className="flex gap-2">
              <select
                value={fileTypeInput}
                onChange={(e) => setFileTypeInput(e.target.value as FileItem["file_type"])}
                className="text-xs border rounded-lg px-2 h-8 bg-[#F7F6F3]"
              >
                <option value="video">Video</option>
                <option value="image">Image</option>
                <option value="pdf">PDF</option>
                <option value="link">Link</option>
                <option value="other">Other</option>
              </select>
              <Input
                placeholder="Name/Label..."
                value={fileNameInput}
                onChange={(e) => setFileNameInput(e.target.value)}
                className="h-8 text-xs rounded-lg border-[#E8E5DF]"
              />
            </div>
            <div className="flex gap-1.5">
              <Input
                placeholder="https://drive.google.com/..."
                value={fileUrlInput}
                onChange={(e) => setFileUrlInput(e.target.value)}
                className="h-8 text-xs rounded-lg border-[#E8E5DF] flex-1"
              />
              <Button
                type="button"
                onClick={handleAddLinkItem}
                size="sm"
                className="h-8 bg-[#0F0F0F] text-white text-xs px-2.5 rounded-lg shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Selected files list */}
        {files.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {files.map((f, idx) => (
              <div key={idx} className="flex items-center justify-between bg-[#F7F6F3] p-2.5 rounded-lg border border-[#E8E5DF] text-xs">
                <div className="flex items-center gap-2 truncate">
                  <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="font-semibold text-black truncate">{f.file_name}</span>
                  <span className="text-[10px] text-muted-foreground uppercase">({f.file_type})</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveFile(idx)}
                  className="text-rose-500 hover:text-rose-700 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Notes / Submission message */}
      <div className="space-y-1.5">
        <Label className="text-[11px] font-bold uppercase tracking-wide text-[#6B6B6B]">
          Submission Notes (Optional)
        </Label>
        <Textarea
          placeholder="Hi! Here is version 1 of the reel. Please review lighting and voiceover at 0:15..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="rounded-xl border-[#E8E5DF] focus-visible:ring-amber-400/40 text-xs resize-none"
        />
      </div>

      <Button
        type="submit"
        disabled={submitting || files.length === 0}
        className="w-full h-10 bg-[#0F0F0F] hover:bg-[#1a1a1a] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5"
      >
        {submitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Upload & Add Assets to Workspace</span>
          </>
        )}
      </Button>
    </form>
  )
}

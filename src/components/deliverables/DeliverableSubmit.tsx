"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  UploadCloud,
  Play,
  Image as ImageIcon,
  FileText,
  ExternalLink,
  File as FileIcon,
  X,
  Link as LinkIcon,
  AlertTriangle,
  CheckCircle,
  Clock,
  Plus,
  Loader2,
} from "lucide-react";

export interface DeliverableFile {
  id?: string;
  file_type: "video" | "image" | "pdf" | "link" | "other";
  file_url: string;
  file_name?: string | null;
}

export interface DeliverableVersion {
  id: string;
  deal_type: "campaign_application" | "influencer_enquiry";
  deal_id: string;
  version: number;
  status: "submitted" | "changes_requested" | "approved";
  brand_feedback?: string | null;
  created_at: string;
  files?: DeliverableFile[];
}

interface Props {
  dealType: "campaign_application" | "influencer_enquiry";
  dealId: string;
  onSubmitted?: () => void;
}

function detectFileType(fileNameOrUrl: string): "video" | "image" | "pdf" | "link" | "other" {
  if (fileNameOrUrl.startsWith("http://") || fileNameOrUrl.startsWith("https://")) {
    return "link";
  }

  const cleanName = fileNameOrUrl.split("?")[0].split("#")[0];
  const ext = cleanName.split(".").pop()?.toLowerCase() || "";

  if (["mp4", "mov", "webm", "avi", "mkv"].includes(ext)) return "video";
  if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) return "image";
  if (ext === "pdf") return "pdf";
  return "other";
}

function getFileIcon(type: string) {
  switch (type) {
    case "video":
      return <Play className="size-4 text-purple-400" />;
    case "image":
      return <ImageIcon className="size-4 text-blue-400" />;
    case "pdf":
      return <FileText className="size-4 text-red-400" />;
    case "link":
      return <ExternalLink className="size-4 text-emerald-400" />;
    default:
      return <FileIcon className="size-4 text-gray-400" />;
  }
}

function getStatusBadge(status: string) {
  switch (status) {
    case "approved":
      return (
        <Badge variant="default" className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 gap-1">
          <CheckCircle className="size-3" /> Approved
        </Badge>
      );
    case "changes_requested":
      return (
        <Badge variant="destructive" className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20 gap-1">
          <AlertTriangle className="size-3" /> Changes Requested
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary" className="bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20 gap-1">
          <Clock className="size-3" /> Pending Review
        </Badge>
      );
  }
}

export default function DeliverableSubmit({ dealType, dealId, onSubmitted }: Props) {
  const [deliverables, setDeliverables] = useState<DeliverableVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Upload state
  const [filesToUpload, setFilesToUpload] = useState<File[]>([]);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkName, setLinkName] = useState("");
  const [addedLinks, setAddedLinks] = useState<{ name: string; url: string }[]>([]);
  const [activeTab, setActiveTab] = useState<"file" | "link">("file");
  const [isDragging, setIsDragging] = useState(false);

  const fetchDeliverables = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/deliverables/deal/${dealType}/${dealId}`);
      if (!res.ok) throw new Error("Failed to load deliverables");
      const data = await res.json();
      setDeliverables(data.deliverables || []);
    } catch (err: any) {
      console.error("Error fetching deliverables:", err);
    } finally {
      setLoading(false);
    }
  }, [dealType, dealId]);

  useEffect(() => {
    fetchDeliverables();
  }, [fetchDeliverables]);

  const latestDeliverable = deliverables[0];
  const isChangesRequested = latestDeliverable?.status === "changes_requested";

  // Drag & drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(e.dataTransfer.files);
      setFilesToUpload((prev) => [...prev, ...droppedFiles]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFiles = Array.from(e.target.files);
      setFilesToUpload((prev) => [...prev, ...selectedFiles]);
    }
  };

  const handleAddLink = () => {
    if (!linkUrl.trim()) return;
    setAddedLinks((prev) => [
      ...prev,
      {
        name: linkName.trim() || linkUrl.trim(),
        url: linkUrl.trim(),
      },
    ]);
    setLinkUrl("");
    setLinkName("");
  };

  const removeFile = (index: number) => {
    setFilesToUpload((prev) => prev.filter((_, i) => i !== index));
  };

  const removeLink = (index: number) => {
    setAddedLinks((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (filesToUpload.length === 0 && addedLinks.length === 0) {
      setErrorMessage("Please select at least one file or add a link before submitting.");
      return;
    }

    setUploading(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const uploadedFiles: { file_type: string; file_url: string; file_name: string }[] = [];

      // 1. Upload files to Supabase Storage
      for (const file of filesToUpload) {
        const fileExt = file.name.split(".").pop();
        const safeName = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
        const storagePath = `${dealId}/${safeName}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("deliverables")
          .upload(storagePath, file, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) {
          console.warn("Direct storage upload error:", uploadError.message);
          // Fallback to storing path identifier if bucket permits or mock upload
          uploadedFiles.push({
            file_type: detectFileType(file.name),
            file_url: storagePath,
            file_name: file.name,
          });
        } else {
          uploadedFiles.push({
            file_type: detectFileType(file.name),
            file_url: uploadData.path,
            file_name: file.name,
          });
        }
      }

      // 2. Add pasted links
      for (const link of addedLinks) {
        uploadedFiles.push({
          file_type: "link",
          file_url: link.url,
          file_name: link.name,
        });
      }

      // 3. Post payload to API
      const res = await fetch("/api/deliverables/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deal_type: dealType,
          deal_id: dealId,
          files: uploadedFiles,
        }),
      });

      const responseData = await res.json();

      if (!res.ok) {
        throw new Error(responseData.error || "Failed to submit deliverable");
      }

      // Clear form & refresh
      setFilesToUpload([]);
      setAddedLinks([]);
      await fetchDeliverables();
      if (onSubmitted) onSubmitted();
    } catch (err: any) {
      console.error("Submission error:", err);
      setErrorMessage(err.message || "An error occurred while submitting work.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Prominent Feedback Banner if changes requested */}
      {isChangesRequested && latestDeliverable?.brand_feedback && (
        <Card className="border-amber-500/30 bg-amber-500/10 dark:bg-amber-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-amber-600 dark:text-amber-400 flex items-center gap-2 text-sm font-semibold">
              <AlertTriangle className="size-4" />
              Changes Requested by Brand (Version {latestDeliverable.version})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground/90 leading-relaxed font-medium">
              "{latestDeliverable.brand_feedback}"
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Please review the feedback above and submit a new revision below.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Main Upload Card */}
      <Card className="border border-border/50 bg-card/80 backdrop-blur-sm shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Submit Deliverable Work</CardTitle>
              <CardDescription>
                Upload your video, image, or document deliverables for review.
              </CardDescription>
            </div>
            {latestDeliverable && (
              <Badge variant="outline" className="text-xs font-medium">
                Next Revision: v{(latestDeliverable.version || 0) + 1}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Mode Switcher */}
          <div className="flex items-center gap-2 border-b border-border/40 pb-3">
            <Button
              type="button"
              variant={activeTab === "file" ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("file")}
              className="gap-1.5 text-xs"
            >
              <UploadCloud className="size-3.5" /> File Upload
            </Button>
            <Button
              type="button"
              variant={activeTab === "link" ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("link")}
              className="gap-1.5 text-xs"
            >
              <LinkIcon className="size-3.5" /> External Link
            </Button>
          </div>

          {/* File Upload Zone */}
          {activeTab === "file" && (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
                isDragging
                  ? "border-primary bg-primary/5"
                  : "border-border/60 hover:border-border bg-muted/20"
              }`}
            >
              <input
                type="file"
                multiple
                accept="video/*,image/*,application/pdf"
                onChange={handleFileInputChange}
                className="absolute inset-0 size-full opacity-0 cursor-pointer"
              />
              <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                <UploadCloud className="size-5 text-primary" />
              </div>
              <p className="text-sm font-medium text-foreground">
                Drag and drop files here, or <span className="text-primary underline">browse</span>
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Supports Videos (MP4, MOV, WebM), Images (PNG, JPG), & PDFs
              </p>
            </div>
          )}

          {/* Link Paste Zone */}
          {activeTab === "link" && (
            <div className="space-y-3 p-4 border border-border/40 rounded-xl bg-muted/20">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Link Name or Title (optional)"
                  value={linkName}
                  onChange={(e) => setLinkName(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
                <input
                  type="url"
                  placeholder="https://drive.google.com/file/... or Figma link"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAddLink}
                disabled={!linkUrl.trim()}
                className="gap-1 text-xs"
              >
                <Plus className="size-3.5" /> Add Link
              </Button>
            </div>
          )}

          {/* Queue List */}
          {(filesToUpload.length > 0 || addedLinks.length > 0) && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-muted-foreground">Files & Links to Submit:</p>
              <div className="flex flex-wrap gap-2">
                {filesToUpload.map((file, idx) => (
                  <div
                    key={`file-${idx}`}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-border bg-background text-xs shadow-xs"
                  >
                    {getFileIcon(detectFileType(file.name))}
                    <span className="max-w-[140px] truncate font-medium">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
                {addedLinks.map((link, idx) => (
                  <div
                    key={`link-${idx}`}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5 text-xs shadow-xs"
                  >
                    <ExternalLink className="size-3.5 text-emerald-400" />
                    <span className="max-w-[140px] truncate font-medium">{link.name}</span>
                    <button
                      type="button"
                      onClick={() => removeLink(idx)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="text-xs text-destructive bg-destructive/10 p-2.5 rounded-lg border border-destructive/20">
              {errorMessage}
            </div>
          )}
        </CardContent>

        <CardFooter className="flex justify-end gap-2 border-t border-border/40 pt-3">
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={uploading || (filesToUpload.length === 0 && addedLinks.length === 0)}
            className="gap-2 text-xs font-semibold"
          >
            {uploading ? (
              <>
                <Loader2 className="size-3.5 animate-spin" /> Uploading Work...
              </>
            ) : (
              <>
                <UploadCloud className="size-3.5" /> Submit Deliverable
              </>
            )}
          </Button>
        </CardFooter>
      </Card>

      {/* Version History & Previous Submissions */}
      {deliverables.length > 0 && (
        <Card className="border border-border/40 bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Deliverable Version History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {deliverables.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-border/40 bg-background/50 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-foreground">Version {item.version}</span>
                    {getStatusBadge(item.status)}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(item.created_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                {item.brand_feedback && (
                  <div className="text-xs bg-muted/40 p-2 rounded-md italic text-muted-foreground">
                    Feedback: "{item.brand_feedback}"
                  </div>
                )}

                {/* File Thumbnails */}
                {item.files && item.files.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.files.map((file, fIdx) => (
                      <a
                        key={file.id || fIdx}
                        href={file.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-border/60 bg-muted/30 hover:bg-muted/60 transition-colors text-xs text-foreground group"
                      >
                        {getFileIcon(file.file_type)}
                        <span className="max-w-[150px] truncate font-medium group-hover:underline">
                          {file.file_name || file.file_url.split("/").pop()}
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

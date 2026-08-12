"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { X, Plus, Loader2, Calendar, DollarSign, Tag, FileText, AlignLeft, IndianRupee } from "lucide-react";

interface Campaign {
  id: string;
  title: string;
  description: string | null;
  requirements: string | null;
  budget_min: number | null;
  budget_max: number | null;
  deadline: string | null;
  category: string | null;
  status: "active" | "paused" | "closed";
}

interface Props {
  brandId: string;
  onCreated?: (campaign: Campaign) => void;
}

const CATEGORIES = [
  "Design", "Development", "Writing", "Marketing", "Video", "Photography",
  "Animation", "Social Media", "SEO", "Branding", "UI/UX", "Other"
];

export default function CampaignForm({ brandId, onCreated }: Props) {
  const supabase = createClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    requirements: "",
    budget_min: "",
    budget_max: "",
    deadline: "",
    category: "",
  });

  const set = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async () => {
    if (!form.title.trim()) { setError("Title is required."); return; }
    setError(null);
    setLoading(true);

    const payload = {
      brand_id: brandId,
      title: form.title.trim(),
      description: form.description.trim() || null,
      requirements: form.requirements.trim() || null,
      budget_min: form.budget_min ? parseFloat(form.budget_min) : null,
      budget_max: form.budget_max ? parseFloat(form.budget_max) : null,
      deadline: form.deadline || null,
      category: form.category || null,
      status: "active" as const,
    };

    const { data, error: insertError } = await supabase
      .from("campaigns")
      .insert(payload)
      .select()
      .single();

    if (insertError) {
      setError(insertError.message);
      setLoading(false);
      return;
    }

    if (onCreated) {
      onCreated(data as Campaign);
    }
    
    setOpen(false);
    setForm({ title: "", description: "", requirements: "", budget_min: "", budget_max: "", deadline: "", category: "" });
    setLoading(false);
    router.refresh();
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-5 py-2.5 bg-[#0F0F0F] text-white text-sm font-semibold rounded-xl hover:bg-[#1a1a1a] transition-colors"
      >
        <Plus className="w-4 h-4" />
        New Campaign
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6 overflow-y-auto"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#E8E5DF]">
              <div>
                <h2 className="text-lg font-bold text-[#0F0F0F]" style={{ fontFamily: "'Georgia', serif" }}>
                  Create Campaign
                </h2>
                <p className="text-xs text-[#9B9B9B] mt-0.5">Post work for freelancers to apply to</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#F7F6F3] transition-colors"
              >
                <X className="w-4 h-4 text-[#6B6B6B]" />
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-4 max-h-[65vh] overflow-y-auto">

              {/* Title */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#3D3D3D] uppercase tracking-wide mb-1.5">
                  <FileText className="w-3.5 h-3.5 text-amber-500" />
                  Campaign Title <span className="text-red-400">*</span>
                </label>
                <input
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder="e.g. Design a poster for our product launch"
                  className="w-full border border-[#E8E5DF] rounded-xl px-4 py-2.5 text-sm text-[#0F0F0F] placeholder:text-[#C0BDB7] focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 transition-colors bg-[#FAFAF9]"
                />
              </div>

              {/* Category */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#3D3D3D] uppercase tracking-wide mb-1.5">
                  <Tag className="w-3.5 h-3.5 text-amber-500" />
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) => set("category", e.target.value)}
                  className="w-full border border-[#E8E5DF] rounded-xl px-4 py-2.5 text-sm text-[#0F0F0F] focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 transition-colors bg-[#FAFAF9]"
                >
                  <option value="">Select a category…</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#3D3D3D] uppercase tracking-wide mb-1.5">
                  <AlignLeft className="w-3.5 h-3.5 text-amber-500" />
                  Description
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="Describe the campaign, goals, and what you're looking for…"
                  rows={3}
                  className="w-full resize-none border border-[#E8E5DF] rounded-xl px-4 py-2.5 text-sm text-[#0F0F0F] placeholder:text-[#C0BDB7] focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 transition-colors bg-[#FAFAF9]"
                />
              </div>

              {/* Requirements */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#3D3D3D] uppercase tracking-wide mb-1.5">
                  <FileText className="w-3.5 h-3.5 text-amber-500" />
                  Requirements
                </label>
                <textarea
                  value={form.requirements}
                  onChange={(e) => set("requirements", e.target.value)}
                  placeholder="List specific skills, deliverables, or requirements…"
                  rows={3}
                  className="w-full resize-none border border-[#E8E5DF] rounded-xl px-4 py-2.5 text-sm text-[#0F0F0F] placeholder:text-[#C0BDB7] focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 transition-colors bg-[#FAFAF9]"
                />
              </div>

              {/* Budget */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#3D3D3D] uppercase tracking-wide mb-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-amber-500" />
                  Budget Range
                </label>
                <div className="flex gap-3">
                  <div className="flex-1 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#9B9B9B]">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={form.budget_min}
                      onChange={(e) => set("budget_min", e.target.value)}
                      placeholder="Min"
                      className="w-full border border-[#E8E5DF] rounded-xl pl-7 pr-4 py-2.5 text-sm text-[#0F0F0F] placeholder:text-[#C0BDB7] focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 transition-colors bg-[#FAFAF9]"
                    />
                  </div>
                  <span className="self-center text-[#9B9B9B] text-sm">—</span>
                  <div className="flex-1 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#9B9B9B]">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={form.budget_max}
                      onChange={(e) => set("budget_max", e.target.value)}
                      placeholder="Max"
                      className="w-full border border-[#E8E5DF] rounded-xl pl-7 pr-4 py-2.5 text-sm text-[#0F0F0F] placeholder:text-[#C0BDB7] focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 transition-colors bg-[#FAFAF9]"
                    />
                  </div>
                </div>
              </div>

              {/* Deadline */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#3D3D3D] uppercase tracking-wide mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-500" />
                  Deadline
                </label>
                <input
                  type="date"
                  value={form.deadline}
                  onChange={(e) => set("deadline", e.target.value)}
                  className="w-full border border-[#E8E5DF] rounded-xl px-4 py-2.5 text-sm text-[#0F0F0F] focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 transition-colors bg-[#FAFAF9]"
                />
              </div>

              {error && (
                <p className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#E8E5DF]">
              <button
                onClick={() => setOpen(false)}
                className="px-4 py-2 text-sm text-[#6B6B6B] border border-[#E8E5DF] rounded-xl hover:bg-[#F7F6F3] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-[#0F0F0F] text-white rounded-xl hover:bg-[#1a1a1a] transition-colors disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {loading ? "Creating…" : "Create Campaign"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
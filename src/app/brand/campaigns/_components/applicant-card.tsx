"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { MessageSquare, CheckCircle, XCircle, Clock, User, ExternalLink } from "lucide-react";

import Image from "next/image";

interface Applicant {
  id: string; // application id
  freelancer_id: string;
  full_name: string;
  avatar_url: string | null;
  title: string | null;
  skills: string[];
  cover_letter: string | null;
  status: "pending" | "reviewing" | "accepted" | "rejected";
  created_at: string;
}

interface Props {
  applicant: Applicant;
  campaignId: string;
}

const STATUS_CONFIG = {
  pending:   { label: "Pending",   color: "bg-amber-50 text-amber-700 border-amber-200" },
  reviewing: { label: "Reviewing", color: "bg-blue-50 text-blue-700 border-blue-200" },
  accepted:  { label: "Accepted",  color: "bg-green-50 text-green-700 border-green-200" },
  rejected:  { label: "Rejected",  color: "bg-red-50 text-red-700 border-red-200" },
};

export default function ApplicantCard({ applicant, campaignId }: Props) {
  const supabase = createClient();
  const router = useRouter();
  const [status, setStatus] = useState(applicant.status);
  const [updating, setUpdating] = useState(false);
  const [hidden, setHidden] = useState(false); // hides card after rejection

  const updateStatus = async (newStatus: "reviewing" | "accepted" | "rejected") => {
    setUpdating(true);

    const { error } = await supabase
      .from("campaign_applications")
      .update({ status: newStatus })
      .eq("id", applicant.id);

    if (!error) {
      setStatus(newStatus);

      // If rejected: insert a notification for the freelancer, then hide the card
      if (newStatus === "rejected") {
        await supabase.from("notifications").insert({
          user_id: applicant.freelancer_id,
          type: "application_rejected",
          message: `Unfortunately, your application was not selected for this campaign. Keep applying — the right opportunity is out there!`,
          read: false,
        });

        // Hide card after a short delay so user sees the status flip
        setTimeout(() => setHidden(true), 800);
      }
    } else {
      console.error("Status update failed:", error.message);
    }

    setUpdating(false);
  };

  // Card disappears after rejection
  if (hidden) return null;

  const cfg = STATUS_CONFIG[status];

  return (
    <div className="bg-white rounded-2xl border border-[#E8E5DF] p-5 shadow-sm hover:shadow-md transition-shadow">
      {/* Top row */}
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-xl bg-amber-100 flex items-center justify-center font-bold text-amber-700 overflow-hidden shrink-0 relative">
          {applicant.avatar_url ? (
            <Image src={applicant.avatar_url} alt={applicant.full_name} width={44} height={44} className="w-full h-full object-cover" />
          ) : (
            <User className="w-5 h-5" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="font-semibold text-sm text-[#0F0F0F]">{applicant.full_name}</p>
            <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${cfg.color}`}>
              {cfg.label}
            </span>
          </div>
          {applicant.title && (
            <p className="text-xs text-[#6B6B6B] mt-0.5">{applicant.title}</p>
          )}
          {applicant.skills.length > 0 && (
            <div className="flex gap-1.5 flex-wrap mt-2">
              {applicant.skills.slice(0, 4).map((s) => (
                <span key={s} className="text-[10px] bg-[#F7F6F3] border border-[#E8E5DF] text-[#3D3D3D] px-2 py-0.5 rounded-full">
                  {s}
                </span>
              ))}
              {applicant.skills.length > 4 && (
                <span className="text-[10px] text-[#9B9B9B]">+{applicant.skills.length - 4} more</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Cover letter */}
      {applicant.cover_letter && (
        <div className="mt-4 bg-[#FAFAF9] border border-[#E8E5DF] rounded-xl px-4 py-3">
          <p className="text-[10px] font-semibold text-[#9B9B9B] uppercase tracking-wide mb-1">Message</p>
          <p className="text-xs text-[#3D3D3D] leading-relaxed line-clamp-4">{applicant.cover_letter}</p>
        </div>
      )}

      {/* Applied date */}
      <p className="text-[10px] text-[#9B9B9B] mt-3">
        Applied {new Date(applicant.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
      </p>

      {/* Actions */}
      <div className="mt-4 flex items-center gap-2 flex-wrap">

        {/* View Profile */}
        <button
          onClick={() => router.push(`/profile/${applicant.freelancer_id}`)}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl border border-amber-300 text-amber-700 bg-amber-50 hover:bg-amber-100 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          View Profile
        </button>

        {/* Message */}
        <button
          onClick={() => router.push(`/messages/${applicant.freelancer_id}`)}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl border border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#0F0F0F] hover:text-white transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Message
        </button>

        {status !== "accepted" && (
          <button
            onClick={() => updateStatus("accepted")}
            disabled={updating}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl bg-green-50 border border-green-200 text-green-700 hover:bg-green-100 transition-colors disabled:opacity-50"
          >
            <CheckCircle className="w-3.5 h-3.5" />
            Accept
          </button>
        )}

        {status !== "reviewing" && status !== "accepted" && (
          <button
            onClick={() => updateStatus("reviewing")}
            disabled={updating}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 transition-colors disabled:opacity-50"
          >
            <Clock className="w-3.5 h-3.5" />
            Review
          </button>
        )}

        {status !== "rejected" && status !== "accepted" && (
          <button
            onClick={() => updateStatus("rejected")}
            disabled={updating}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 transition-colors disabled:opacity-50"
          >
            <XCircle className="w-3.5 h-3.5" />
            Reject
          </button>
        )}
      </div>
    </div>
  );
}
"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import InviteModal from "./invite-modal";

interface Props {
  campaignId: string;
  campaignTitle: string;
}

export default function InviteButton({ campaignId, campaignTitle }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border bg-[#0F0F0F] border-[#0F0F0F] text-white hover:bg-[#1a1a1a] transition-colors"
      >
        <UserPlus className="w-3.5 h-3.5" />
        Invite
      </button>

      <InviteModal
        campaignId={campaignId}
        campaignTitle={campaignTitle}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
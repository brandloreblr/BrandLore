"use client";

import { useState } from "react";
import { Link2, Check } from "lucide-react";

interface Props {
  publicUrl: string; // e.g. /campaigns/[id]
}

export default function ShareButton({ publicUrl }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const full = `${window.location.origin}${publicUrl}`;
    await navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition-colors
        ${copied
          ? "bg-green-50 border-green-200 text-green-700"
          : "bg-[#F7F6F3] border-[#E8E5DF] text-[#3D3D3D] hover:bg-[#EEEAE3] hover:border-[#D5D0C8]"
        }`}
    >
      {copied ? (
        <><Check className="w-3.5 h-3.5" /> Copied</>
      ) : (
        <><Link2 className="w-3.5 h-3.5" /> Share</>
      )}
    </button>
  );
}
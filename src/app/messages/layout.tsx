"use client";

import { AblyChatProvider } from "@/components/ably-chat-provider";

interface Props {
  children: React.ReactNode;
  roomName?: string;
  isManager?: boolean;
}

export default function ChatLayout({ children }: Props) {
  return (
    <AblyChatProvider>
      <div className="h-[calc(100vh-4rem)] bg-background overflow-y-auto">
        {children}
      </div>
    </AblyChatProvider>
  );
}
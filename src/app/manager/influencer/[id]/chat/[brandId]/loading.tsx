export default function SupervisedChatLoading() {
  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col bg-background animate-pulse">
      {/* Header Skeleton */}
      <div className="h-16 border-b bg-card flex items-center px-6 justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-neutral-300 rounded-full" />
          <div className="h-4 w-32 bg-neutral-300 rounded-md" />
        </div>
        <div className="w-3 h-3 bg-neutral-300 rounded-full" />
      </div>

      {/* Subheader Skeleton */}
      <div className="h-12 bg-neutral-100 border-b shrink-0" />

      {/* Chat Messages Area */}
      <div className="flex-1 bg-slate-50/50 p-6 space-y-4 overflow-y-auto">
        <div className="h-10 w-2/3 bg-neutral-200 rounded-2xl" />
        <div className="h-10 w-1/3 bg-neutral-200 rounded-2xl ml-auto" />
        <div className="h-10 w-1/2 bg-neutral-200 rounded-2xl" />
      </div>
    </div>
  )
}

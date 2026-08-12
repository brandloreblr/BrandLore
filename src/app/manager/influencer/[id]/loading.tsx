export default function ManagerInfluencerSupervisionLoading() {
  return (
    <div className="min-h-screen bg-[#F7F6F3] animate-pulse">
      {/* Header Skeleton */}
      <div className="border-b bg-white py-6">
        <div className="max-w-4xl mx-auto px-6 space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-neutral-300 rounded-full" />
            <div className="h-6 w-32 bg-neutral-300 rounded-md" />
          </div>
          <div className="h-4 w-40 bg-neutral-200 rounded-md" />
        </div>
      </div>

      {/* List items skeleton */}
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 bg-neutral-200 border rounded-xl" />
        ))}
      </div>
    </div>
  )
}

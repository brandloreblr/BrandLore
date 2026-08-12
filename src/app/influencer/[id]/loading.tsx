export default function PublicInfluencerProfileLoading() {
  return (
    <div className="min-h-screen bg-[#F7F6F3] animate-pulse">
      {/* Banner */}
      <div className="h-48 md:h-64 w-full bg-neutral-200" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Profile Info */}
        <div className="relative -mt-14 md:-mt-16 mb-8 flex flex-col sm:flex-row sm:items-end gap-5">
          <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-neutral-300 border-4 border-[#F7F6F3]" />
          <div className="space-y-2 pb-1 flex-1">
            <div className="h-8 w-40 bg-neutral-300 rounded-lg" />
            <div className="h-4 w-24 bg-neutral-200 rounded-md" />
          </div>
        </div>

        {/* Content segments */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8 pb-24">
          <div className="space-y-8">
            <div className="grid grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 bg-neutral-200 rounded-2xl border" />
              ))}
            </div>
            <div className="h-32 bg-neutral-200 rounded-2xl border" />
            <div className="h-48 bg-neutral-200 rounded-2xl border" />
          </div>
          <div className="h-64 bg-neutral-200 rounded-2xl border" />
        </div>
      </div>
    </div>
  )
}

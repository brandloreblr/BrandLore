export default function InfluencerProfileLoading() {
  return (
    <div className="min-h-screen bg-[#F7F6F3] animate-pulse">
      {/* Banner */}
      <div className="relative h-48 md:h-60 w-full bg-neutral-300" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Avatar + General Meta */}
        <div className="relative -mt-14 md:-mt-16 mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="flex items-end gap-5">
            <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-neutral-200 border-4 border-[#F7F6F3] shrink-0" />
            <div className="space-y-2 pb-1">
              <div className="h-8 w-48 bg-neutral-300 rounded-lg" />
              <div className="h-4 w-32 bg-neutral-200 rounded-md" />
            </div>
          </div>
          <div className="h-10 w-28 bg-neutral-300 rounded-xl" />
        </div>

        {/* Dashboard split content */}
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8 pb-24">
          {/* Left panel skeleton */}
          <div className="space-y-6">
            <div className="h-64 rounded-2xl bg-neutral-200 border" />
            <div className="h-80 rounded-2xl bg-neutral-200 border" />
          </div>

          {/* Right panel skeleton */}
          <div className="space-y-6">
            <div className="h-40 rounded-2xl bg-neutral-200 border" />
            <div className="h-96 rounded-2xl bg-neutral-200 border" />
          </div>
        </div>
      </div>
    </div>
  )
}

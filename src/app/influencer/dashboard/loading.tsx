export default function InfluencerDashboardLoading() {
  return (
    <div className="min-h-screen bg-[#F7F6F3] animate-pulse">
      {/* Banner Skeleton */}
      <div className="h-48 md:h-64 w-full bg-neutral-200" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Profile Meta Skeleton */}
        <div className="relative -mt-14 md:-mt-16 mb-8 flex flex-col sm:flex-row sm:items-end gap-5">
          <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-neutral-300 border-4 border-[#F7F6F3]" />
          <div className="pb-1 space-y-2 flex-1 hidden sm:block">
            <div className="h-8 w-48 bg-neutral-300 rounded-lg" />
            <div className="h-4 w-32 bg-neutral-200 rounded-md" />
          </div>
        </div>

        {/* Dashboard Panels Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 pb-24">
          <div className="space-y-8">
            {/* Overview Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-neutral-200 border" />
              ))}
            </div>
            {/* Bio Card */}
            <div className="h-32 rounded-2xl bg-neutral-200 border" />
            {/* Socials Card */}
            <div className="h-48 rounded-2xl bg-neutral-200 border" />
          </div>

          <div className="space-y-6">
            {/* Niches */}
            <div className="h-56 rounded-2xl bg-neutral-200 border" />
            {/* Enquiries */}
            <div className="h-80 rounded-2xl bg-neutral-200 border" />
          </div>
        </div>
      </div>
    </div>
  )
}

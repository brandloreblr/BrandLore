export default function InfluencerProfileEditLoading() {
  return (
    <div className="min-h-screen bg-[#F7F6F3] py-12 px-4 sm:px-6 lg:px-8 animate-pulse">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8 space-y-2">
          <div className="h-8 w-60 bg-neutral-300 rounded-lg" />
          <div className="h-4 w-40 bg-neutral-200 rounded-md" />
        </div>

        <div className="space-y-8">
          {/* Card 1 */}
          <div className="h-96 rounded-2xl bg-neutral-200 border" />
          {/* Card 2 */}
          <div className="h-72 rounded-2xl bg-neutral-200 border" />
        </div>
      </div>
    </div>
  )
}

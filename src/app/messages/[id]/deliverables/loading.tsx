export default function DeliverablesLoading() {
  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      {/* Header Skeleton */}
      <header className="sticky top-0 z-10 bg-white border-b border-[#E8E5DF] px-6 py-4 shadow-xs">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-slate-200 animate-pulse" />
            <div className="space-y-1.5">
              <div className="w-48 h-4 bg-slate-200 rounded animate-pulse" />
              <div className="w-64 h-3 bg-slate-100 rounded animate-pulse" />
            </div>
          </div>
          <div className="w-32 h-8 bg-slate-200 rounded-xl animate-pulse" />
        </div>
      </header>

      {/* Main Skeleton */}
      <main className="max-w-5xl mx-auto py-8 px-4 sm:px-6 space-y-4">
        <div className="bg-white border border-[#E8E5DF] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <div className="w-40 h-5 bg-slate-200 rounded animate-pulse" />
            <div className="w-24 h-8 bg-slate-200 rounded-xl animate-pulse" />
          </div>
          <div className="space-y-3">
            <div className="h-14 bg-[#F7F6F3] rounded-xl border border-[#E8E5DF] animate-pulse" />
            <div className="h-14 bg-[#F7F6F3] rounded-xl border border-[#E8E5DF] animate-pulse" />
          </div>
        </div>
      </main>
    </div>
  );
}

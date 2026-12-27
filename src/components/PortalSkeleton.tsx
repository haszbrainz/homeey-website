'use client';

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat data">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="surface-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="skeleton h-4 w-24" />
              <div className="skeleton h-10 w-10 rounded-full" />
            </div>
            <div className="skeleton h-8 w-20" />
            <div className="skeleton h-3.5 w-32" />
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.45fr_0.9fr]">
        <div className="surface-card p-6 space-y-4">
          <div className="skeleton h-5 w-48" />
          <div className="skeleton h-[220px] w-full" />
        </div>
        <div className="surface-card p-6 space-y-4">
          <div className="skeleton h-5 w-36" />
          <div className="mx-auto skeleton h-36 w-36 rounded-full" />
          <div className="grid grid-cols-2 gap-3">
            <div className="skeleton h-14 w-full" />
            <div className="skeleton h-14 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

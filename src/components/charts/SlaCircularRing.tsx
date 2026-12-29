'use client';

interface SlaCircularRingProps {
  slaPct: number | null;
  withinCount: number;
  overdueCount: number;
  totalCount: number;
}

export function SlaCircularRing({
  slaPct,
  withinCount,
  overdueCount,
  totalCount,
}: SlaCircularRingProps) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const pct = slaPct === null ? 0 : Math.min(100, Math.max(0, slaPct));
  const offset = circumference - (pct / 100) * circumference;

  const ringColor =
    slaPct === null
      ? 'var(--muted)'
      : pct >= 85
      ? 'var(--primary)'
      : pct >= 70
      ? 'var(--warn-fg)'
      : 'var(--danger-fg)';

  return (
    <div className="flex flex-col items-center justify-center gap-5">
      <div className="relative h-[148px] w-[148px]">
        <svg viewBox="0 0 136 136" className="h-full w-full -rotate-90">
          <circle
            cx="68"
            cy="68"
            r={radius}
            fill="none"
            stroke="var(--surface-high)"
            strokeWidth="10"
          />
          <circle
            cx="68"
            cy="68"
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{
              transition: 'stroke-dashoffset 420ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[28px] font-semibold leading-none text-ink tabular-nums">
            {slaPct === null ? '-' : `${Math.round(pct)}%`}
          </span>
          <span className="mt-1.5 text-[12px] text-muted">
            Respons ≤ 24 jam
          </span>
        </div>
      </div>

      <div className="grid w-full grid-cols-2 gap-3 text-center">
        <div className="tonal-block px-3 py-3">
          <div
            className="text-[20px] font-semibold leading-none tabular-nums"
            style={{ color: 'var(--ok-fg)' }}
          >
            {withinCount}
          </div>
          <div className="mt-1.5 text-[12px] text-muted">Tepat waktu</div>
        </div>
        <div className="tonal-block px-3 py-3">
          <div
            className="text-[20px] font-semibold leading-none tabular-nums"
            style={{ color: overdueCount > 0 ? 'var(--danger-fg)' : 'var(--ink)' }}
          >
            {overdueCount}
          </div>
          <div className="mt-1.5 text-[12px] text-muted">Melewati 24 jam</div>
        </div>
      </div>

      <div className="font-mono text-[12px] text-muted tabular-nums">
        Dari {totalCount} laporan warga
      </div>
    </div>
  );
}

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
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const pct = slaPct === null ? 0 : Math.min(100, Math.max(0, slaPct));
  const offset = circumference - (pct / 100) * circumference;

  const ringColor =
    slaPct === null
      ? 'var(--muted)'
      : pct >= 85
      ? 'var(--primary)'
      : pct >= 70
      ? '#D97706'
      : '#B91C1C';

  return (
    <div className="flex flex-col items-center justify-center gap-5">
      <div className="relative h-[152px] w-[152px]">
        <svg viewBox="0 0 136 136" className="h-full w-full -rotate-90">
          <circle
            cx="68"
            cy="68"
            r={radius}
            fill="none"
            stroke="var(--surface-high)"
            strokeWidth="13"
          />
          <circle
            cx="68"
            cy="68"
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.2, 0, 0, 1)' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[30px] font-bold leading-none text-ink tabular-nums">
            {slaPct === null ? '-' : `${Math.round(pct)}%`}
          </span>
          <span className="mt-1.5 text-[11.5px] font-medium text-muted">
            Respons ≤ 24 jam
          </span>
        </div>
      </div>

      <div className="grid w-full grid-cols-2 gap-3 text-center">
        <div
          className="rounded-xl px-3 py-3"
          style={{ backgroundColor: 'var(--ok-bg)', color: 'var(--ok-fg)' }}
        >
          <div className="text-[20px] font-bold leading-none tabular-nums">
            {withinCount}
          </div>
          <div className="mt-1 text-[12px] font-medium">Tepat waktu</div>
        </div>
        <div
          className="rounded-xl px-3 py-3"
          style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger-fg)' }}
        >
          <div className="text-[20px] font-bold leading-none tabular-nums">
            {overdueCount}
          </div>
          <div className="mt-1 text-[12px] font-medium">Melewati 24 jam</div>
        </div>
      </div>

      <div className="text-[12px] font-medium text-muted tabular-nums">
        Dihitung dari {totalCount} laporan warga
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { HEATMAP_BLOCKS, HEATMAP_NUMBERS } from '@/lib/constants';
import type { Ticket } from '@/lib/types';

interface UnitHeatmap48Props {
  tickets: Ticket[];
}

export function UnitHeatmap48({ tickets }: UnitHeatmap48Props) {
  const [hoveredUnit, setHoveredUnit] = useState<string | null>(null);

  const countByUnit = new Map<string, { total: number; open: number }>();
  for (const t of tickets) {
    const current = countByUnit.get(t.unit_code) ?? { total: 0, open: 0 };
    current.total += 1;
    if (!t.confirmed_at) current.open += 1;
    countByUnit.set(t.unit_code, current);
  }

  let maxCount = 1;
  countByUnit.forEach((entry) => {
    if (entry.total > maxCount) maxCount = entry.total;
  });

  const getLevel = (count: number): 0 | 1 | 2 | 3 | 4 => {
    if (count <= 0) return 0;
    const ratio = count / maxCount;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  };

  const hoveredInfo = hoveredUnit
    ? countByUnit.get(hoveredUnit) ?? { total: 0, open: 0 }
    : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
        <span className="tabular-nums">
          {hoveredUnit ? (
            <>
              <strong className="font-medium text-ink">Blok {hoveredUnit}</strong> ·{' '}
              {hoveredInfo?.total ?? 0} laporan ({hoveredInfo?.open ?? 0} aktif)
            </>
          ) : (
            'Blok A-01 sampai D-12'
          )}
        </span>

        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="font-mono">0</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span
              key={lvl}
              className="inline-block h-3 w-3 rounded-[4px]"
              style={{ backgroundColor: `var(--heat-${lvl})` }}
            />
          ))}
          <span>Tinggi</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[560px] space-y-2">
          {HEATMAP_BLOCKS.map((block) => (
            <div
              key={block}
              className="grid grid-cols-[52px_repeat(12,minmax(0,1fr))] gap-1.5"
            >
              <div className="flex items-center text-[12px] font-medium text-muted">
                Blok {block}
              </div>
              {HEATMAP_NUMBERS.map((num) => {
                const code = `${block}-${String(num).padStart(2, '0')}`;
                const stat = countByUnit.get(code) ?? { total: 0, open: 0 };
                const level = getLevel(stat.total);
                const isHighContrast = level >= 3;

                return (
                  <button
                    key={code}
                    type="button"
                    onMouseEnter={() => setHoveredUnit(code)}
                    onFocus={() => setHoveredUnit(code)}
                    onMouseLeave={() => setHoveredUnit(null)}
                    title={`Blok ${code}: ${stat.total} laporan (${stat.open} aktif)`}
                    className="flex h-10 flex-col items-center justify-center rounded-md text-center transition-opacity duration-150 hover:opacity-80"
                    style={{
                      backgroundColor: `var(--heat-${level})`,
                      color: isHighContrast ? 'var(--heat-fg-high)' : 'var(--heat-fg-low)',
                    }}
                  >
                    <span className="font-mono text-[10px] font-medium leading-none tabular-nums">
                      {code}
                    </span>
                    <span className="mt-1 font-mono text-[10px] font-semibold leading-none opacity-80 tabular-nums">
                      {stat.total > 0 ? stat.total : '·'}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

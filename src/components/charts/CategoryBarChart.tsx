'use client';

import { CATEGORY_LABELS, DONUT_PALETTE, TICKET_CATEGORIES } from '@/lib/constants';
import { formatIDR } from '@/lib/format';
import type { TicketCategory } from '@/lib/types';

export interface CategoryMetric {
  category: TicketCategory;
  count: number;
  cost?: number;
}

interface CategoryBarChartProps {
  items: CategoryMetric[];
  mode?: 'count' | 'cost';
}

export function CategoryBarChart({ items, mode = 'count' }: CategoryBarChartProps) {
  const byCategory = new Map<TicketCategory, CategoryMetric>(
    items.map((item) => [item.category, item])
  );

  const rows = TICKET_CATEGORIES.map((category, idx) => {
    const entry = byCategory.get(category);
    return {
      category,
      label: CATEGORY_LABELS[category],
      count: entry?.count ?? 0,
      cost: entry?.cost ?? 0,
      color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
    };
  });

  const totalValue = rows.reduce(
    (sum, r) => sum + (mode === 'cost' ? r.cost : r.count),
    0
  );
  const maxValue = Math.max(
    1,
    ...rows.map((r) => (mode === 'cost' ? r.cost : r.count))
  );

  return (
    <div className="space-y-3.5">
      {rows.map((row) => {
        const value = mode === 'cost' ? row.cost : row.count;
        const pct = totalValue > 0 ? Math.round((value / totalValue) * 100) : 0;
        const widthPct = value > 0 ? Math.max(4, Math.round((value / maxValue) * 100)) : 0;

        return (
          <div key={row.category} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
              <span className="font-medium text-ink">{row.label}</span>
              <span className="font-semibold text-muted tabular-nums">
                {mode === 'cost'
                  ? `${formatIDR(row.cost)} (${pct}%)`
                  : `${row.count} laporan (${pct}%)`}
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--canvas)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: row.color,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

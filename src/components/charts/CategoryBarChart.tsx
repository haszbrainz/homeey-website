'use client';

import { CATEGORY_LABELS, TICKET_CATEGORIES } from '@/lib/constants';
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

/**
 * Single-series ranked horizontal bar chart:
 * leading category carries the brand accent, supporting rows sit in calm neutral steps.
 */
export function CategoryBarChart({ items, mode = 'count' }: CategoryBarChartProps) {
  const byCategory = new Map<TicketCategory, CategoryMetric>(
    items.map((item) => [item.category, item])
  );

  const rows = TICKET_CATEGORIES.map((category) => {
    const entry = byCategory.get(category);
    return {
      category,
      label: CATEGORY_LABELS[category],
      count: entry?.count ?? 0,
      cost: entry?.cost ?? 0,
    };
  }).sort((a, b) => {
    const va = mode === 'cost' ? a.cost : a.count;
    const vb = mode === 'cost' ? b.cost : b.count;
    return vb - va;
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
    <div className="space-y-4">
      {rows.map((row, idx) => {
        const value = mode === 'cost' ? row.cost : row.count;
        const pct = totalValue > 0 ? Math.round((value / totalValue) * 100) : 0;
        const widthPct = value > 0 ? Math.max(4, Math.round((value / maxValue) * 100)) : 0;
        const isLeader = idx === 0 && value > 0;

        return (
          <div key={row.category} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span
                className={
                  isLeader ? 'font-medium text-ink' : 'font-normal text-ink/85'
                }
              >
                {row.label}
              </span>
              <span className="text-[12px] font-medium text-muted tabular-nums">
                {mode === 'cost'
                  ? `${formatIDR(row.cost)} (${pct}%)`
                  : `${row.count} (${pct}%)`}
              </span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--surface-high)' }}
            >
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: isLeader ? 'var(--primary)' : 'var(--muted)',
                  opacity: isLeader ? 1 : 0.42,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

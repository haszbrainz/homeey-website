'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { CATEGORY_LABELS, DONUT_PALETTE, TICKET_CATEGORIES } from '@/lib/constants';
import type { TicketCategory } from '@/lib/types';

export interface DefectSlice {
  category: TicketCategory;
  count: number;
}

interface DefectDonutChartProps {
  items: DefectSlice[];
}

export function DefectDonutChart({ items }: DefectDonutChartProps) {
  const countMap = new Map<TicketCategory, number>(items.map((i) => [i.category, i.count]));
  const rows = TICKET_CATEGORIES.map((category, idx) => ({
    category,
    label: CATEGORY_LABELS[category],
    value: countMap.get(category) ?? 0,
    color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
  }));

  const total = rows.reduce((acc, r) => acc + r.value, 0);
  const nonZero = rows.filter((r) => r.value > 0);

  return (
    <div className="grid items-center gap-6 sm:grid-cols-[196px_1fr]">
      <div className="relative mx-auto h-[196px] w-[196px]">
        {total > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nonZero}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={58}
                outerRadius={86}
                paddingAngle={2.5}
                stroke="none"
              >
                {nonZero.map((entry) => (
                  <Cell key={entry.category} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--surface)',
                  border: 'none',
                  borderRadius: '12px',
                  color: 'var(--ink)',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  boxShadow: '0 4px 16px rgba(17, 24, 39, 0.1)',
                }}
                formatter={(value: number, name: string) => [`${value} laporan`, name]}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div
            className="flex h-full w-full items-center justify-center rounded-full text-[13px] font-semibold text-muted"
            style={{ backgroundColor: 'var(--canvas)' }}
          >
            Belum ada data
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[26px] font-bold leading-none text-ink tabular-nums">
            {total}
          </span>
          <span className="mt-1 text-[11.5px] font-medium text-muted">Total laporan</span>
        </div>
      </div>

      <div className="space-y-2.5">
        {rows.map((row) => {
          const pct = total > 0 ? Math.round((row.value / total) * 100) : 0;
          return (
            <div
              key={row.category}
              className="flex items-center justify-between gap-2 text-[13.5px]"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: row.color }}
                />
                <span className="truncate font-medium text-ink">{row.label}</span>
              </span>
              <span className="shrink-0 font-semibold text-muted tabular-nums">
                {row.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

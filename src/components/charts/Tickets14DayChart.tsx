'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Ticket } from '@/lib/types';

interface Tickets14DayChartProps {
  tickets: Ticket[];
}

export function Tickets14DayChart({ tickets }: Tickets14DayChartProps) {
  const days: Array<{ key: string; label: string; count: number }> = [];
  const now = new Date();

  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
    }).format(d);
    days.push({ key, label, count: 0 });
  }

  const dayMap = new Map(days.map((item) => [item.key, item]));
  for (const ticket of tickets) {
    const d = new Date(ticket.created_at);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const bucket = dayMap.get(key);
    if (bucket) bucket.count += 1;
  }

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={days} margin={{ top: 12, right: 10, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="homeeyTealFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F766E" stopOpacity={0.16} />
              <stop offset="100%" stopColor="#0F766E" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="4 4"
            vertical={false}
            stroke="var(--surface-high)"
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11.5, fill: 'var(--muted)' }}
            tickLine={false}
            axisLine={false}
            interval={2}
            dy={6}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11.5, fill: 'var(--muted)' }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ stroke: 'var(--surface-high)', strokeWidth: 1.5 }}
            contentStyle={{
              backgroundColor: 'var(--surface)',
              border: 'none',
              borderRadius: '12px',
              color: 'var(--ink)',
              fontSize: '12.5px',
              fontWeight: 600,
              boxShadow: '0 4px 16px rgba(17, 24, 39, 0.1)',
              padding: '10px 14px',
            }}
            labelStyle={{ color: 'var(--muted)', marginBottom: '4px', fontWeight: 500 }}
            formatter={(value: number) => [`${value} laporan`, 'Laporan masuk']}
          />
          <Area
            type="monotone"
            dataKey="count"
            stroke="var(--primary)"
            strokeWidth={2.5}
            fill="url(#homeeyTealFill)"
            activeDot={{
              r: 5,
              fill: 'var(--primary)',
              stroke: 'var(--surface)',
              strokeWidth: 2.5,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

'use client';

import type { ReactNode } from 'react';

export type ChipTone = 'ok' | 'warning' | 'info' | 'danger' | 'neutral';

interface StatusChipProps {
  tone: ChipTone;
  children: ReactNode;
  className?: string;
}

const TONE_VARS: Record<ChipTone, { bg: string; fg: string }> = {
  ok: { bg: 'var(--ok-bg)', fg: 'var(--ok-fg)' },
  warning: { bg: 'var(--warn-bg)', fg: 'var(--warn-fg)' },
  info: { bg: 'var(--info-bg)', fg: 'var(--info-fg)' },
  danger: { bg: 'var(--danger-bg)', fg: 'var(--danger-fg)' },
  neutral: { bg: 'var(--surface-high)', fg: 'var(--muted)' },
};

export function StatusChip({ tone, children, className = '' }: StatusChipProps) {
  const { bg, fg } = TONE_VARS[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none whitespace-nowrap ${className}`}
      style={{ backgroundColor: bg, color: fg }}
    >
      {children}
    </span>
  );
}

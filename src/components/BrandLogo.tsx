'use client';

import { useId } from 'react';

interface BrandLogoProps {
  compact?: boolean;
  subtitle?: string;
  inverted?: boolean;
}

/**
 * Official Homeey house-arch + botanical leaf mark, identical to
 * Mobile/assets/branding/homeey_logo.svg & HomeeyLogoMark.
 */
export function HomeeyLogoMark({ size = 38 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const archGradId = `homeeyArchGrad-${uid}`;
  const archHiId = `homeeyArchHi-${uid}`;
  const leafBaseId = `homeeyLeafBase-${uid}`;
  const leafLightId = `homeeyLeafLight-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={archGradId} x1="50%" y1="6%" x2="50%" y2="90%">
          <stop offset="0%" stopColor="#5EC062" />
          <stop offset="32%" stopColor="#439E4D" />
          <stop offset="70%" stopColor="#226D38" />
          <stop offset="100%" stopColor="#0E3B1F" />
        </linearGradient>
        <linearGradient id={archHiId} x1="42%" y1="4%" x2="56%" y2="54%">
          <stop offset="0%" stopColor="#89DB86" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#226D38" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={leafBaseId} x1="26%" y1="54%" x2="72%" y2="92%">
          <stop offset="0%" stopColor="#5AC060" />
          <stop offset="48%" stopColor="#358C45" />
          <stop offset="100%" stopColor="#154D28" />
        </linearGradient>
        <linearGradient id={leafLightId} x1="30%" y1="52%" x2="62%" y2="85%">
          <stop offset="0%" stopColor="#7AD479" stopOpacity="0.72" />
          <stop offset="65%" stopColor="#45A450" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#216C37" stopOpacity="0" />
        </linearGradient>
      </defs>

      <path
        d="M 50 6.5 C 53.6 6.5 57.1 7.7 60.0 10.0 L 87.8 32.0 C 91.1 34.6 93.0 38.6 93.0 42.8 L 93.0 69.2 C 93.0 74.2 90.6 78.9 86.5 81.8 L 78.6 87.6 L 78.6 59.8 C 78.6 57.1 77.3 54.6 75.2 53.0 L 51.4 34.4 C 50.6 33.8 49.4 33.8 48.6 34.4 L 24.8 53.0 C 22.7 54.6 21.4 57.1 21.4 59.8 L 21.4 87.6 L 13.5 81.8 C 9.4 78.9 7.0 74.2 7.0 69.2 L 7.0 42.8 C 7.0 38.6 8.9 34.6 12.2 32.0 L 40.0 10.0 C 42.9 7.7 46.4 6.5 50 6.5 Z"
        fill={`url(#${archGradId})`}
      />
      <path
        d="M 50 6.5 C 53.6 6.5 57.1 7.7 60.0 10.0 L 87.8 32.0 C 91.1 34.6 93.0 38.6 93.0 42.8 L 93.0 69.2 C 93.0 74.2 90.6 78.9 86.5 81.8 L 78.6 87.6 L 78.6 59.8 C 78.6 57.1 77.3 54.6 75.2 53.0 L 51.4 34.4 C 50.6 33.8 49.4 33.8 48.6 34.4 L 24.8 53.0 C 22.7 54.6 21.4 57.1 21.4 59.8 L 21.4 87.6 L 13.5 81.8 C 9.4 78.9 7.0 74.2 7.0 69.2 L 7.0 42.8 C 7.0 38.6 8.9 34.6 12.2 32.0 L 40.0 10.0 C 42.9 7.7 46.4 6.5 50 6.5 Z"
        fill={`url(#${archHiId})`}
      />
      <path
        d="M 33.2 95.5 C 34.2 89.2 34.1 82.8 34.3 75.8 C 34.6 62.6 43.2 53.2 57.2 53.0 C 62.8 52.9 66.2 55.6 66.4 60.8 C 66.8 73.2 61.6 84.8 47.6 88.6 C 42.4 90.0 37.6 92.6 33.2 95.5 Z"
        fill={`url(#${leafBaseId})`}
      />
      <path
        d="M 33.2 95.5 C 34.2 89.2 34.1 82.8 34.3 75.8 C 34.6 62.6 43.2 53.2 57.2 53.0 C 61.0 52.9 63.8 54.2 65.1 56.8 C 55.2 62.8 44.2 74.6 33.2 95.5 Z"
        fill={`url(#${leafLightId})`}
      />
      <path
        d="M 36.4 89.4 C 43.0 78.8 50.8 68.8 60.4 60.0"
        stroke="#164E28"
        strokeOpacity="0.16"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BrandLogo({
  compact = false,
  subtitle = 'Perawatan & keamanan hunian',
  inverted = false,
}: BrandLogoProps) {
  return (
    <div className="flex items-center gap-3 select-none">
      {inverted ? (
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1.5"
          style={{ boxShadow: '0 4px 14px rgba(0, 0, 0, 0.18)' }}
        >
          <HomeeyLogoMark size={28} />
        </div>
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center">
          <HomeeyLogoMark size={36} />
        </div>
      )}
      <div className="min-w-0">
        <div
          className="text-[18px] font-bold leading-tight tracking-[-0.02em]"
          style={{ color: inverted ? '#FFFFFF' : 'var(--ink)' }}
        >
          Homeey
        </div>
        {!compact && (
          <div
            className="truncate text-[12px] font-medium"
            style={{ color: inverted ? 'rgba(255, 255, 255, 0.8)' : 'var(--muted)' }}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}

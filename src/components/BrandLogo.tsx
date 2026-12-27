'use client';

interface BrandLogoProps {
  compact?: boolean;
  subtitle?: string;
  inverted?: boolean;
}

export function BrandLogo({
  compact = false,
  subtitle = 'Perawatan Rumah & Kawasan',
  inverted = false,
}: BrandLogoProps) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        style={{
          backgroundColor: inverted ? 'rgba(255, 255, 255, 0.16)' : 'var(--primary)',
        }}
        aria-hidden="true"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 28 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4.5 13.2L14 5.2L23.5 13.2V22.4C23.5 23.28 22.78 24 21.9 24H6.1C5.22 24 4.5 23.28 4.5 22.4V13.2Z"
            fill="#FFFFFF"
          />
          <path
            d="M11.2 24V16.6C11.2 15.72 11.92 15 12.8 15H15.2C16.08 15 16.8 15.72 16.8 16.6V24H11.2Z"
            fill={inverted ? '#0F766E' : '#0F766E'}
          />
          <path
            d="M16.2 22.2C16.2 18.8 18.9 16.4 22.2 16.4C22.2 19.7 19.8 22.2 16.2 22.2Z"
            fill="#99F6E4"
          />
        </svg>
      </div>
      <div className="min-w-0">
        <div
          className="text-[17px] font-bold leading-tight tracking-[-0.02em]"
          style={{ color: inverted ? '#FFFFFF' : 'var(--ink)' }}
        >
          Homeey
        </div>
        {!compact && (
          <div
            className="truncate text-[12px] font-medium"
            style={{ color: inverted ? 'rgba(255, 255, 255, 0.78)' : 'var(--muted)' }}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}

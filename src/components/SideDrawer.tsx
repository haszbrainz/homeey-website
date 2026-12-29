'use client';

import { X } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerBadge?: ReactNode;
  footer?: ReactNode;
  disableEscape?: boolean;
  children: ReactNode;
}

/**
 * Floating half-screen side drawer rendered via Portal into document.body
 * so it always overlays the full viewport (sidebar, header, and tables)
 * with a clean blurred backdrop.
 */
export function SideDrawer({
  open,
  onClose,
  title,
  subtitle,
  headerBadge,
  footer,
  disableEscape = false,
  children,
}: SideDrawerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disableEscape) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, disableEscape]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="drawer-backdrop fixed inset-0 z-[300] flex justify-end bg-black/35 p-2.5 backdrop-blur-[6px] sm:p-3.5"
      onClick={onClose}
    >
      <div
        className="drawer-panel flex h-full w-full max-w-[96vw] flex-col overflow-hidden rounded-[20px] bg-surface md:w-[50vw] md:min-w-[520px] md:max-w-[740px]"
        style={{
          boxShadow: '0 20px 60px rgba(17, 24, 39, 0.22)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Sticky Drawer Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 px-6 pb-4 pt-6 sm:px-7">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[18px] font-semibold leading-snug text-ink sm:text-[19px]">
                {title}
              </h2>
              {headerBadge}
            </div>
            {subtitle && (
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-canvas text-muted transition-colors duration-150 hover:bg-surface-high hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.65} />
          </button>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 pb-6 pt-1 sm:px-7">
          {children}
        </div>

        {/* Sticky Drawer Footer */}
        {footer && (
          <div className="shrink-0 bg-surface-subtle px-6 py-4 sm:px-7">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

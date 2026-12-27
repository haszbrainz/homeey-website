'use client';

import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Eye,
  LogOut,
  type LucideIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { recordClientAudit } from '@/lib/audit';
import { ROLE_LABELS } from '@/lib/constants';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/lib/types';
import { BrandLogo } from './BrandLogo';
import { useImpersonation } from './ImpersonationProvider';
import { ThemeSwitcher } from './ThemeSwitcher';

export interface NavMenuItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  badgeDanger?: boolean;
}

interface PortalShellProps {
  profile: Profile;
  navItems: NavMenuItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  pageTitle?: string;
  activeSosCount?: number;
  onOpenSafetyTab?: () => void;
  children: ReactNode;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function PortalShell({
  profile,
  navItems,
  activeTab,
  onTabChange,
  pageTitle,
  activeSosCount = 0,
  onOpenSafetyTab,
  children,
}: PortalShellProps) {
  const router = useRouter();
  const { impersonation, clearImpersonation } = useImpersonation();

  const currentNav = navItems.find((item) => item.id === activeTab);
  const resolvedTitle = pageTitle ?? currentNav?.label ?? 'Homeey';

  const handleLogout = async () => {
    const supabase = createClient();
    try {
      await recordClientAudit({
        profile,
        action: 'Keluar dari Portal Website',
        impersonation,
      });
    } catch {
      // non-blocking
    }
    clearImpersonation();
    await supabase.auth.signOut();
    router.replace('/login');
  };

  const handleExitImpersonation = async () => {
    if (impersonation) {
      try {
        await recordClientAudit({
          profile,
          action: `Kembali ke panel Master dari area ${impersonation.target.username}`,
          impersonation,
        });
      } catch {
        // non-blocking
      }
    }
    clearImpersonation();
    router.push('/master');
  };

  return (
    <div className="flex min-h-[100dvh] w-full bg-canvas">
      {/* Desktop Full-Height White Sidebar (stroke-free, inspired by Workload + Mobile DESIGN.md) */}
      <aside
        className="sticky top-0 hidden h-[100dvh] w-[252px] shrink-0 flex-col justify-between bg-surface px-4 py-6 min-[900px]:flex"
        style={{ boxShadow: 'var(--sidebar-shadow)' }}
      >
        <div className="space-y-7">
          <div className="px-2">
            <BrandLogo subtitle="Taman Lestari" />
          </div>

          <nav aria-label="Menu utama portal" className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeTab;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[14px] transition-colors duration-150"
                  style={
                    isActive
                      ? {
                          backgroundColor: 'var(--primary-soft)',
                          color: 'var(--primary)',
                          fontWeight: 600,
                        }
                      : {
                          color: 'var(--muted)',
                          fontWeight: 500,
                        }
                  }
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = 'var(--surface-subtle)';
                      e.currentTarget.style.color = 'var(--ink)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = 'transparent';
                      e.currentTarget.style.color = 'var(--muted)';
                    }
                  }}
                >
                  <span className="flex items-center gap-3 truncate">
                    <Icon
                      className="h-[18px] w-[18px] shrink-0"
                      strokeWidth={isActive ? 2.2 : 1.85}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className="inline-flex min-w-[24px] items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
                      style={
                        item.badgeDanger
                          ? { backgroundColor: 'var(--danger-solid)', color: '#FFFFFF' }
                          : isActive
                          ? {
                              backgroundColor: 'var(--primary)',
                              color: 'var(--on-primary)',
                            }
                          : {
                              backgroundColor: 'var(--canvas)',
                              color: 'var(--ink)',
                            }
                      }
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sidebar Footer */}
        <div className="space-y-3">
          <div className="tonal-block p-3.5">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: 'var(--primary-soft)',
                  color: 'var(--primary)',
                }}
              >
                <Building2 className="h-4 w-4" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-ink">
                  Taman Lestari
                </div>
                <div className="text-[11.5px] text-muted">40 rumah · 48 peta blok</div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="btn-soft flex w-full items-center justify-center gap-2 px-3 text-[13.5px] text-muted hover:text-ink"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.9} />
            <span>Keluar akun</span>
          </button>
        </div>
      </aside>

      {/* Right Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Airy Top Bar (stroke-free) */}
        <header className="sticky top-0 z-[100] bg-canvas/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-7">
            <div className="flex items-center gap-3">
              <div className="min-[900px]:hidden">
                <BrandLogo compact />
              </div>
              <h1 className="text-[21px] font-bold tracking-[-0.02em] text-ink sm:text-[23px]">
                {resolvedTitle}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <ThemeSwitcher />

              <div className="hidden items-center gap-2.5 rounded-full bg-surface py-1.5 pl-1.5 pr-4 sm:inline-flex" style={{ boxShadow: 'var(--card-shadow)' }}>
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-bold"
                  style={{
                    backgroundColor: 'var(--primary-soft)',
                    color: 'var(--primary)',
                  }}
                >
                  {getInitials(profile.full_name)}
                </span>
                <div className="leading-tight">
                  <div className="text-[13px] font-semibold text-ink">
                    {profile.full_name}
                  </div>
                  <div className="text-[11px] font-medium text-muted">
                    {ROLE_LABELS[profile.role]}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Keluar akun"
                className="btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3 text-[13px] min-[900px]:hidden"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </div>

          {/* Mobile/Tablet Horizontal Nav Strip (<900px) */}
          <div className="mx-auto max-w-[1360px] px-4 pb-3 min-[900px]:hidden">
            <nav
              aria-label="Menu navigasi mobile"
              className="surface-card flex gap-1 overflow-x-auto p-1.5"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-[13px] transition-colors"
                    style={
                      isActive
                        ? {
                            backgroundColor: 'var(--primary-soft)',
                            color: 'var(--primary)',
                            fontWeight: 600,
                          }
                        : {
                            color: 'var(--muted)',
                            fontWeight: 500,
                          }
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="whitespace-nowrap">{item.label}</span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className="rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums"
                        style={
                          item.badgeDanger
                            ? { backgroundColor: 'var(--danger-solid)', color: '#FFFFFF' }
                            : {
                                backgroundColor: 'var(--primary)',
                                color: 'var(--on-primary)',
                              }
                        }
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 space-y-5 px-4 pb-10 pt-1 sm:px-7">
          {/* Dynamic Banners — Stroke-Free */}
          {impersonation && profile.role === 'master' && (
            <div
              className="animate-enter flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5"
              style={{
                backgroundColor: 'var(--info-bg)',
                color: 'var(--info-fg)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold">
                <Eye className="h-4 w-4 shrink-0" />
                <span>
                  Sedang melihat sebagai{' '}
                  <strong>{impersonation.target.full_name}</strong> (
                  {ROLE_LABELS[impersonation.target.role]}
                  {impersonation.target.unit_code
                    ? ` Blok ${impersonation.target.unit_code}`
                    : ''}
                  ). Pelapor anonim tetap dirahasiakan.
                </span>
              </div>
              <button
                type="button"
                onClick={handleExitImpersonation}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--info-fg)',
                  color: '#FFFFFF',
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali ke Panel Admin</span>
              </button>
            </div>
          )}

          {activeSosCount > 0 && (
            <div
              role="alert"
              className="sos-banner-live animate-enter flex flex-wrap items-center justify-between gap-3 px-5 py-4"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <AlertTriangle className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="text-[15px] font-bold leading-tight tabular-nums">
                    {activeSosCount} darurat aktif. Tanggapi segera.
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-white/85">
                    Target respons pertama petugas keamanan & pengelola maksimal 5 menit.
                  </div>
                </div>
              </div>
              {onOpenSafetyTab && (
                <button
                  type="button"
                  onClick={onOpenSafetyTab}
                  className="inline-flex min-h-[40px] items-center rounded-xl bg-white px-4 text-[13px] font-bold text-[#B91C1C] transition-opacity hover:opacity-95"
                >
                  Tanggapi sekarang
                </button>
              )}
            </div>
          )}

          <div className="animate-enter space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

'use client';

import {
  Building2,
  ClipboardCheck,
  Clock,
  Coins,
  Flame,
  Info,
  Lock,
  PieChart as PieChartIcon,
  RefreshCw,
  Shield,
  Wrench,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CategoryBarChart } from '@/components/charts/CategoryBarChart';
import { DefectDonutChart } from '@/components/charts/DefectDonutChart';
import { PortalShell, type NavMenuItem } from '@/components/PortalShell';
import { DashboardSkeleton } from '@/components/PortalSkeleton';
import { StatusChip } from '@/components/StatusChip';
import {
  CATEGORY_LABELS,
  DEV_SPEC_RECOMMENDATIONS,
  TICKET_CATEGORIES,
} from '@/lib/constants';
import { formatIDR } from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import type {
  DeveloperDefectView,
  DeveloperPortfolioView,
  DeveloperSafetyAggView,
  Profile,
  TicketCategory,
} from '@/lib/types';

interface DeveloperPortalProps {
  profile: Profile;
}

type DevTab = 'portofolio' | 'defect' | 'keselamatan';

/**
 * Portal Pengembang — Data Ringkas Tanpa Identitas (Zero-PII)
 * Hanya membaca 3 SQL View agregat:
 *   1. v_developer_portfolio
 *   2. v_developer_defects
 *   3. v_developer_safety_agg
 */
export function DeveloperPortal({ profile }: DeveloperPortalProps) {
  const [activeTab, setActiveTab] = useState<DevTab>('portofolio');
  const [loading, setLoading] = useState(true);
  const [portfolio, setPortfolio] = useState<DeveloperPortfolioView | null>(null);
  const [defects, setDefects] = useState<DeveloperDefectView[]>([]);
  const [safetyAgg, setSafetyAgg] = useState<DeveloperSafetyAggView | null>(null);

  const loadAggregates = useCallback(async () => {
    const supabase = createClient();
    const [portRes, defRes, safeRes] = await Promise.all([
      supabase.from('v_developer_portfolio').select('*').maybeSingle(),
      supabase.from('v_developer_defects').select('*'),
      supabase.from('v_developer_safety_agg').select('*').maybeSingle(),
    ]);

    if (portRes.data) setPortfolio(portRes.data as DeveloperPortfolioView);
    if (defRes.data) setDefects(defRes.data as DeveloperDefectView[]);
    if (safeRes.data) setSafetyAgg(safeRes.data as DeveloperSafetyAggView);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAggregates();
  }, [loadAggregates]);

  const normalizedDefects = useMemo(() => {
    const byCat = new Map<TicketCategory, DeveloperDefectView>(
      defects.map((row) => [row.category, row])
    );
    return TICKET_CATEGORIES.map((category) => {
      const row = byCat.get(category);
      return {
        category,
        count: Number(row?.ticket_count ?? 0),
        cost: Number(row?.category_cost ?? 0),
      };
    });
  }, [defects]);

  const topDefect = useMemo(() => {
    const sorted = [...normalizedDefects].sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.cost - a.cost;
    });
    const best = sorted[0] ?? {
      category: 'lainnya' as TicketCategory,
      count: 0,
      cost: 0,
    };
    const recommendation =
      DEV_SPEC_RECOMMENDATIONS[best.category] ?? DEV_SPEC_RECOMMENDATIONS.lainnya;
    return {
      ...best,
      label: CATEGORY_LABELS[best.category] ?? 'Lainnya',
      recommendation,
    };
  }, [normalizedDefects]);

  const navItems: NavMenuItem[] = [
    { id: 'portofolio', label: 'Ringkasan', icon: PieChartIcon },
    { id: 'defect', label: 'Keluhan & biaya', icon: Wrench },
    { id: 'keselamatan', label: 'Keamanan', icon: Shield },
  ];

  const pageTitles: Record<DevTab, string> = {
    portofolio: 'Ringkasan Mutu Kawasan',
    defect: 'Keluhan & Biaya Perawatan',
    keselamatan: 'Keamanan Kawasan',
  };

  const totalCost = Number(portfolio?.total_cost ?? 0);

  return (
    <PortalShell
      profile={profile}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(id) => setActiveTab(id as DevTab)}
      pageTitle={pageTitles[activeTab]}
      activeSosCount={0}
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {activeTab === 'portofolio' && (
            <div className="space-y-6">
              {/* Kartu Fokus Pengembang */}
              <section
                className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] px-6 py-5 sm:px-7"
                style={{ backgroundColor: '#0F766E', color: '#FFFFFF' }}
              >
                <div className="max-w-xl">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-[18px] font-bold leading-snug sm:text-[20px]">
                      Kualitas Bangunan {portfolio?.estate_name ?? 'Taman Lestari'}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11.5px] font-semibold">
                      <Lock className="h-3 w-3" />
                      Ringkasan Tanpa Identitas
                    </span>
                  </div>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-white/80">
                    Ringkasan kualitas rumah di seluruh kawasan tanpa identitas penghuni.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadAggregates()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 text-[13.5px] font-bold text-[#0F766E] transition-opacity hover:opacity-95"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Segarkan</span>
                </button>
              </section>

              {/* 4 KPI Pengembang */}
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">
                      Rumah serah-terima
                    </span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--primary-soft)',
                        color: 'var(--primary)',
                      }}
                    >
                      <Building2 className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
                    {portfolio?.units_count ?? 40} rumah
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted tabular-nums">
                    {portfolio?.total_tickets ?? 0} total laporan masuk
                  </div>
                </div>

                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">
                      Lama penyelesaian
                    </span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--info-bg)',
                        color: 'var(--info-fg)',
                      }}
                    >
                      <Clock className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
                    {portfolio
                      ? `${Number(portfolio.avg_resolution_days).toFixed(1)} hari`
                      : '-'}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted tabular-nums">
                    Respons awal rata-rata{' '}
                    {portfolio
                      ? `${Number(portfolio.avg_first_response_hours).toFixed(1)} jam`
                      : '-'}
                  </div>
                </div>

                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">Laporan berulang</span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--warn-bg)',
                        color: 'var(--warn-fg)',
                      }}
                    >
                      <Flame className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
                    {portfolio ? `${portfolio.repeat_ticket_pct}%` : '-'}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Keluhan serupa pada rumah yang sama
                  </div>
                </div>

                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">
                      Biaya perawatan / rumah
                    </span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--primary-soft)',
                        color: 'var(--primary)',
                      }}
                    >
                      <Coins className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[26px] font-bold leading-none text-ink tabular-nums">
                    {formatIDR(portfolio?.cost_per_unit ?? 0)}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted tabular-nums">
                    Total biaya {formatIDR(totalCost)}
                  </div>
                </div>
              </div>

              {/* Donut Chart + Bar Chart 6 Jenis Keluhan */}
              <div className="grid gap-5 lg:grid-cols-2">
                <section className="surface-card p-6">
                  <h2 className="text-[17px] font-semibold text-ink">
                    Sebaran Keluhan (6 Jenis)
                  </h2>
                  <div className="mt-5">
                    <DefectDonutChart items={normalizedDefects} />
                  </div>
                </section>

                <section className="surface-card p-6">
                  <h2 className="text-[17px] font-semibold text-ink">
                    Jumlah Laporan per Jenis
                  </h2>
                  <div className="mt-5">
                    <CategoryBarChart items={normalizedDefects} mode="count" />
                  </div>
                </section>
              </div>
            </div>
          )}

          {activeTab === 'defect' && (
            <div className="space-y-6">
              <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-6">
                <h2 className="text-[18px] font-semibold text-ink">
                  Biaya Perawatan &amp; Saran Spesifikasi
                </h2>
                <div className="tonal-block px-5 py-3 text-right">
                  <div className="text-[12px] font-medium text-muted">
                    Total biaya tercatat
                  </div>
                  <div className="mt-0.5 text-[22px] font-bold text-ink tabular-nums">
                    {formatIDR(totalCost)}
                  </div>
                </div>
              </div>

              <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
                <section className="surface-card p-6">
                  <h3 className="text-[17px] font-semibold text-ink">
                    Biaya per Jenis Keluhan
                  </h3>
                  <div className="mt-5">
                    <CategoryBarChart items={normalizedDefects} mode="cost" />
                  </div>
                </section>

                <section className="surface-card flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[17px] font-semibold text-ink">
                        Saran Perbaikan Spesifikasi
                      </h3>
                      <StatusChip tone="warning">Fokus Utama</StatusChip>
                    </div>
                    <p className="mt-1 text-[13px] text-muted">
                      Berdasarkan jenis keluhan yang paling banyak muncul saat ini.
                    </p>

                    <div
                      className="mt-4 rounded-xl p-4"
                      style={{
                        backgroundColor: 'var(--primary-soft)',
                      }}
                    >
                      <div
                        className="flex items-center gap-2 text-[14px] font-bold"
                        style={{ color: 'var(--primary)' }}
                      >
                        <ClipboardCheck className="h-4 w-4 shrink-0" />
                        <span>
                          {topDefect.label} ({topDefect.count} laporan)
                        </span>
                      </div>
                      <p className="mt-2 text-[14px] leading-relaxed text-ink">
                        {topDefect.recommendation}
                      </p>
                    </div>

                    <div className="mt-5 space-y-2">
                      <div className="text-[12px] font-semibold text-muted">
                        Referensi saran untuk seluruh 6 jenis keluhan
                      </div>
                      <div className="space-y-2 text-[12.5px]">
                        {TICKET_CATEGORIES.map((cat) => (
                          <div key={cat} className="tonal-block px-3.5 py-2.5">
                            <div className="font-semibold text-ink">
                              {CATEGORY_LABELS[cat]}
                            </div>
                            <div className="mt-0.5 text-muted">
                              {DEV_SPEC_RECOMMENDATIONS[cat]}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 text-[12px] font-medium text-muted">
                    <Info className="h-4 w-4 shrink-0" />
                    <span>Saran awal dari pola laporan warga. Pastikan tetap dicek tenaga ahli.</span>
                  </div>
                </section>
              </div>
            </div>
          )}

          {activeTab === 'keselamatan' && (
            <div className="space-y-6">
              <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-6">
                <div>
                  <h2 className="text-[18px] font-semibold text-ink">
                    Ringkasan Keamanan Kawasan
                  </h2>
                  <p className="mt-1 text-[13.5px] text-muted">
                    Gambaran kesiapan respons keamanan kawasan untuk evaluasi fasilitas lingkungan.
                  </p>
                </div>
                <StatusChip tone="info">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Tanpa identitas pelapor dan tanpa nomor rumah.</span>
                </StatusChip>
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                <div className="surface-card p-6">
                  <div className="text-[13px] font-medium text-muted">
                    Total Panggilan Darurat
                  </div>
                  <div className="mt-3 text-[34px] font-bold leading-none text-ink tabular-nums">
                    {safetyAgg?.sos_count ?? 0}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Seluruh panggilan darurat di kawasan
                  </div>
                </div>

                <div className="surface-card p-6">
                  <div className="text-[13px] font-medium text-muted">
                    Total Laporan Sekitar Warga
                  </div>
                  <div className="mt-3 text-[34px] font-bold leading-none text-ink tabular-nums">
                    {safetyAgg?.observation_count ?? 0}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Termasuk laporan anonim yang dirahasiakan
                  </div>
                </div>

                <div className="surface-card p-6">
                  <div className="text-[13px] font-medium text-muted">
                    Rata-rata Respons Darurat
                  </div>
                  <div className="mt-3 text-[34px] font-bold leading-none text-ink tabular-nums">
                    {safetyAgg ? `${safetyAgg.avg_sos_response_minutes} mnt` : '-'}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Target respons Pos Keamanan maksimal 5 menit
                  </div>
                </div>
              </div>

              <div className="surface-card flex items-start gap-3.5 p-6 text-[14px] text-muted">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: 'var(--primary-soft)',
                    color: 'var(--primary)',
                  }}
                >
                  <Shield className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-semibold text-ink">Privasi warga tetap terjaga</div>
                  <p className="mt-0.5 leading-relaxed">
                    Halaman pengembang hanya menampilkan angka ringkasan kawasan tanpa identitas
                    pelapor, nomor HP, maupun nomor rumah.
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </PortalShell>
  );
}

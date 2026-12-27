'use client';

import { Eye, Home, ShieldAlert, Smartphone, Wrench } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useImpersonation } from '@/components/ImpersonationProvider';
import { PortalShell, type NavMenuItem } from '@/components/PortalShell';
import { DashboardSkeleton } from '@/components/PortalSkeleton';
import { SafetyManagementPanel } from '@/components/shared/SafetyManagementPanel';
import { TicketDetailDrawer } from '@/components/shared/TicketDetailDrawer';
import { StatusChip } from '@/components/StatusChip';
import { CATEGORY_LABELS, ROLE_LABELS } from '@/lib/constants';
import { formatDateTime, formatIDR, getTicketStatusChip } from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import type {
  Profile,
  RaporRumahResult,
  SafetyReportSafe,
  Ticket,
} from '@/lib/types';

interface MobileActorPreviewProps {
  profile: Profile;
}

export function MobileActorPreview({ profile }: MobileActorPreviewProps) {
  const router = useRouter();
  const { impersonation } = useImpersonation();

  const [loading, setLoading] = useState(true);
  const [rapor, setRapor] = useState<RaporRumahResult | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [safetyReports, setSafetyReports] = useState<SafetyReportSafe[]>([]);
  const [detailTicket, setDetailTicket] = useState<Ticket | null>(null);

  const target = impersonation?.target ?? null;

  const loadPreview = useCallback(async () => {
    if (!target) return;
    const supabase = createClient();

    if (target.role === 'penghuni' && target.unit_code) {
      const [raporRes, tRes] = await Promise.all([
        supabase.rpc('calc_rapor_rumah', { p_unit_code: target.unit_code }),
        supabase
          .from('tickets')
          .select('*')
          .eq('unit_code', target.unit_code)
          .order('created_at', { ascending: false }),
      ]);
      if (raporRes.data) setRapor(raporRes.data as RaporRumahResult);
      if (tRes.data) setTickets(tRes.data as Ticket[]);
    } else if (target.role === 'teknisi') {
      const { data } = await supabase
        .from('tickets')
        .select('*')
        .eq('technician_id', target.id)
        .is('confirmed_at', null)
        .gte('stage', 2)
        .order('created_at', { ascending: false });
      if (data) setTickets(data as Ticket[]);
    } else if (target.role === 'keamanan') {
      const { data } = await supabase
        .from('v_safety_reports_safe')
        .select('*')
        .order('created_at', { ascending: false });
      if (data) setSafetyReports(data as SafetyReportSafe[]);
    }

    setLoading(false);
  }, [target]);

  useEffect(() => {
    if (!target) {
      router.replace('/master');
      return;
    }
    loadPreview();
  }, [target, router, loadPreview]);

  if (!target) return null;

  const navItems: NavMenuItem[] = [
    {
      id: 'preview',
      label:
        target.role === 'penghuni'
          ? `Blok ${target.unit_code ?? ''}`
          : target.role === 'teknisi'
          ? 'Tugas Teknisi'
          : 'Pos Keamanan',
      icon:
        target.role === 'penghuni'
          ? Home
          : target.role === 'teknisi'
          ? Wrench
          : ShieldAlert,
    },
  ];

  const activeSosCount =
    target.role === 'keamanan'
      ? safetyReports.filter((s) => s.kind === 'sos' && s.stage < 3).length
      : 0;

  return (
    <PortalShell
      profile={profile}
      navItems={navItems}
      activeTab="preview"
      onTabChange={() => {}}
      pageTitle={`Pratinjau ${target.full_name}`}
      activeSosCount={activeSosCount}
    >
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-3.5">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{
              backgroundColor: 'var(--primary-soft)',
              color: 'var(--primary)',
            }}
          >
            <Smartphone className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold text-ink">{target.full_name}</h2>
            <p className="text-[13px] text-muted">
              Peran {ROLE_LABELS[target.role]} menggunakan aplikasi Mobile Homeey. Di bawah ini
              ringkasan data terbarunya.
            </p>
          </div>
        </div>
        <StatusChip tone="info">Aplikasi Mobile</StatusChip>
      </div>

      {loading ? (
        <DashboardSkeleton />
      ) : target.role === 'penghuni' ? (
        <div className="space-y-5">
          {rapor && (
            <section className="surface-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[17px] font-semibold text-ink">
                    Rapor Rumah Blok {rapor.unit_code}
                  </h3>
                  <p className="mt-0.5 text-[13px] text-muted">
                    Skor perawatan dari laporan dan pengecekan, bukan penilaian struktur bangunan.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[32px] font-bold text-ink tabular-nums">
                    {rapor.total}
                  </span>
                  <StatusChip
                    tone={
                      rapor.band === 'Baik'
                        ? 'ok'
                        : rapor.band === 'Perlu Cek'
                        ? 'warning'
                        : 'danger'
                    }
                  >
                    {rapor.band}
                  </StatusChip>
                </div>
              </div>

              <div className="mt-5 grid gap-3.5 sm:grid-cols-4">
                {(
                  [
                    ['Atap (25%)', rapor.areas.atap],
                    ['Dinding (25%)', rapor.areas.dinding],
                    ['Air (30%)', rapor.areas.air],
                    ['Listrik (20%)', rapor.areas.listrik],
                  ] as Array<[string, number]>
                ).map(([label, score]) => (
                  <div key={label} className="tonal-block p-4">
                    <div className="text-[12.5px] font-medium text-muted">{label}</div>
                    <div className="mt-1.5 text-[24px] font-bold text-ink tabular-nums">
                      {score}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="surface-card p-6">
            <h3 className="text-[17px] font-semibold text-ink">
              Daftar Laporan Blok {target.unit_code} ({tickets.length})
            </h3>
            <div className="mt-4 space-y-2.5">
              {tickets.length === 0 ? (
                <p className="text-[13.5px] text-muted">
                  Belum ada laporan perawatan di rumah ini.
                </p>
              ) : (
                tickets.map((t) => {
                  const status = getTicketStatusChip(t);
                  return (
                    <div
                      key={t.id}
                      className="tonal-block flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div>
                        <div className="font-semibold text-ink tabular-nums">
                          Laporan {t.ticket_number}, {CATEGORY_LABELS[t.category]} ({t.location})
                        </div>
                        <p className="mt-0.5 text-[13px] text-muted">{t.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusChip tone={status.tone}>{status.label}</StatusChip>
                        <button
                          type="button"
                          onClick={() => setDetailTicket(t)}
                          className="btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-3 text-[12.5px]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Detail</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      ) : target.role === 'teknisi' ? (
        <section className="surface-card p-6">
          <h3 className="text-[17px] font-semibold text-ink">
            Tugas Aktif {target.full_name} ({tickets.length})
          </h3>
          <div className="mt-4 space-y-2.5">
            {tickets.length === 0 ? (
              <p className="text-[13.5px] text-muted">
                Belum ada tugas perbaikan aktif untuk teknisi ini.
              </p>
            ) : (
              tickets.map((t) => {
                const status = getTicketStatusChip(t);
                return (
                  <div
                    key={t.id}
                    className="tonal-block flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div>
                      <div className="font-semibold text-ink tabular-nums">
                        Laporan {t.ticket_number}, Blok {t.unit_code},{' '}
                        {CATEGORY_LABELS[t.category]}
                      </div>
                      <p className="mt-0.5 text-[13px] text-muted">{t.description}</p>
                      <div className="mt-1 text-[12px] text-muted tabular-nums">
                        Dilaporkan {formatDateTime(t.created_at)} · Biaya {formatIDR(t.total_cost)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusChip tone={status.tone}>{status.label}</StatusChip>
                      <button
                        type="button"
                        onClick={() => setDetailTicket(t)}
                        className="btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-3 text-[12.5px]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Detail</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      ) : (
        <SafetyManagementPanel
          profile={profile}
          reports={safetyReports}
          onRefresh={loadPreview}
        />
      )}

      <TicketDetailDrawer
        ticket={detailTicket}
        onClose={() => setDetailTicket(null)}
      />
    </PortalShell>
  );
}

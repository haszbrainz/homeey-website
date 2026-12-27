'use client';

import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Camera,
  Clock,
  Download,
  Eye,
  FileText,
  Flame,
  Home,
  LayoutDashboard,
  RefreshCw,
  Search,
  ShieldAlert,
  Ticket as TicketIcon,
  Wrench,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CategoryBarChart } from '@/components/charts/CategoryBarChart';
import { SlaCircularRing } from '@/components/charts/SlaCircularRing';
import { Tickets14DayChart } from '@/components/charts/Tickets14DayChart';
import { UnitHeatmap48 } from '@/components/charts/UnitHeatmap48';
import { useImpersonation } from '@/components/ImpersonationProvider';
import { PortalShell, type NavMenuItem } from '@/components/PortalShell';
import { DashboardSkeleton } from '@/components/PortalSkeleton';
import { AuditAndWaLogsPanel } from '@/components/shared/AuditAndWaLogsPanel';
import { SafetyManagementPanel } from '@/components/shared/SafetyManagementPanel';
import { TicketDetailDrawer } from '@/components/shared/TicketDetailDrawer';
import {
  normalizeOccupancyState,
  UnitOccupancyPanel,
} from '@/components/shared/UnitOccupancyPanel';
import { StatusChip } from '@/components/StatusChip';
import { useToast } from '@/components/ToastProvider';
import { recordClientAudit } from '@/lib/audit';
import { CATEGORY_LABELS, SEVERITY_LABELS, TICKET_CATEGORIES } from '@/lib/constants';
import { downloadCsvFile, getCsvDateStamp } from '@/lib/csv';
import {
  formatDateTime,
  formatIDR,
  getTicketResponseHours,
  getTicketStatusChip,
  isTicketWithinSla,
} from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import type {
  AuditLog,
  Profile,
  SafetyReportSafe,
  Ticket,
  TicketSeverity,
  UnitOccupantHistory,
  UnitOccupancyRow,
  WhatsappLog,
} from '@/lib/types';

interface PengelolaPortalProps {
  profile: Profile;
  accessToken: string | null;
}

type PengelolaTab = 'ringkasan' | 'tiket' | 'hunian' | 'keselamatan' | 'log';
type TicketFilter = 'all' | 'open' | 'overdue' | 'closed';

export function PengelolaPortal({ profile, accessToken }: PengelolaPortalProps) {
  const { impersonation } = useImpersonation();
  const { notify } = useToast();

  const [activeTab, setActiveTab] = useState<PengelolaTab>('ringkasan');
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [technicians, setTechnicians] = useState<Profile[]>([]);
  const [safetyReports, setSafetyReports] = useState<SafetyReportSafe[]>([]);
  const [unitOccupancy, setUnitOccupancy] = useState<UnitOccupancyRow[]>([]);
  const [occupantHistory, setOccupantHistory] = useState<UnitOccupantHistory[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [waLogs, setWaLogs] = useState<WhatsappLog[]>([]);

  const [ticketFilter, setTicketFilter] = useState<TicketFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [detailTicketId, setDetailTicketId] = useState<string | null>(null);

  const detailTicket = useMemo(
    () => tickets.find((t) => t.id === detailTicketId) ?? null,
    [tickets, detailTicketId]
  );

  const loadAll = useCallback(async () => {
    const supabase = createClient();
    const [ticketsRes, techRes, safetyRes, occupancyRes, historyRes, auditRes, waRes] =
      await Promise.all([
        supabase.from('tickets').select('*').order('created_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('*')
          .eq('role', 'teknisi')
          .eq('is_active', true)
          .order('full_name', { ascending: true }),
        supabase
          .from('v_safety_reports_safe')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('v_unit_occupancy_status')
          .select('*')
          .order('unit_code', { ascending: true }),
        supabase
          .from('unit_occupant_history')
          .select('*')
          .order('started_at', { ascending: false }),
        supabase
          .from('audit_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('whatsapp_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
      ]);

    if (ticketsRes.data) setTickets(ticketsRes.data as Ticket[]);
    if (techRes.data) setTechnicians(techRes.data as Profile[]);
    if (safetyRes.data) setSafetyReports(safetyRes.data as SafetyReportSafe[]);
    if (occupancyRes.data) setUnitOccupancy(occupancyRes.data as UnitOccupancyRow[]);
    if (historyRes.data) setOccupantHistory(historyRes.data as UnitOccupantHistory[]);
    if (auditRes.data) setAuditLogs(auditRes.data as AuditLog[]);
    if (waRes.data) setWaLogs(waRes.data as WhatsappLog[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('pengelola-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'safety_events' },
        (payload) => {
          loadAll();
          const row = payload.new as {
            kind?: string;
            stage?: number;
            target_location?: string;
          } | null;
          if (payload.eventType === 'INSERT' && row?.kind === 'sos' && row?.stage === 0) {
            notify(
              `Panggilan darurat baru dari Blok ${row.target_location ?? '-'}! Tanggapi segera.`,
              'danger'
            );
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tickets' },
        () => {
          loadAll();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => {
          loadAll();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'unit_occupant_history' },
        () => {
          loadAll();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAll, notify]);

  const metrics = useMemo(() => {
    const total = tickets.length;
    const openTickets = tickets.filter((t) => !t.confirmed_at);
    const awaitingAction = openTickets.filter((t) => t.stage <= 1).length;
    const withinCount = tickets.filter((t) => isTicketWithinSla(t)).length;
    const overdueCount = total - withinCount;
    const openOverdueCount = openTickets.filter((t) => !isTicketWithinSla(t)).length;
    const slaPct = total > 0 ? Math.round((withinCount / total) * 100) : null;

    const responded = tickets.filter((t) => Boolean(t.responded_at));
    const avgFirstResponseHours =
      responded.length > 0
        ? responded.reduce((sum, t) => sum + getTicketResponseHours(t), 0) /
          responded.length
        : null;

    const pairCount = new Map<string, number>();
    for (const t of tickets) {
      const k = `${t.unit_code}::${t.category}`;
      pairCount.set(k, (pairCount.get(k) ?? 0) + 1);
    }
    const repeatCount = tickets.filter(
      (t) => (pairCount.get(`${t.unit_code}::${t.category}`) ?? 0) > 1
    ).length;
    const repeatPct = total > 0 ? Math.round((repeatCount / total) * 100) : null;

    const activeSosCount = safetyReports.filter(
      (s) => s.kind === 'sos' && s.stage < 3
    ).length;
    const activeSafetyCount = safetyReports.filter((s) => s.stage < 3).length;

    const categoryItems = TICKET_CATEGORIES.map((category) => ({
      category,
      count: tickets.filter((t) => t.category === category).length,
    }));

    const severityRank: Record<TicketSeverity, number> = {
      tinggi: 0,
      sedang: 1,
      rendah: 2,
    };

    const topOpen6 = [...openTickets]
      .sort((a, b) => {
        const aOverdue = isTicketWithinSla(a) ? 1 : 0;
        const bOverdue = isTicketWithinSla(b) ? 1 : 0;
        if (aOverdue !== bOverdue) return aOverdue - bOverdue;
        if (severityRank[a.severity] !== severityRank[b.severity]) {
          return severityRank[a.severity] - severityRank[b.severity];
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      })
      .slice(0, 6);

    const vacantHouseCount = unitOccupancy.filter(
      (u) => normalizeOccupancyState(u) === 'kosong'
    ).length;

    return {
      total,
      openCount: openTickets.length,
      awaitingAction,
      withinCount,
      overdueCount,
      openOverdueCount,
      slaPct,
      avgFirstResponseHours,
      repeatPct,
      activeSosCount,
      activeSafetyCount,
      vacantHouseCount,
      categoryItems,
      topOpen6,
    };
  }, [tickets, safetyReports, unitOccupancy]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (ticketFilter === 'open' && t.confirmed_at) return false;
      if (ticketFilter === 'closed' && !t.confirmed_at) return false;
      if (ticketFilter === 'overdue' && (t.confirmed_at || isTicketWithinSla(t))) {
        return false;
      }
      if (!q) return true;
      const haystack = `laporan #${t.ticket_number} #tk-${t.ticket_number} ${t.unit_code} ${t.description} ${t.location} ${CATEGORY_LABELS[t.category]} ${t.technician_name}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [tickets, ticketFilter, searchQuery]);

  const handleChangeSeverity = async (ticket: Ticket, severity: TicketSeverity) => {
    if (ticket.confirmed_at) return;
    setBusyTicketId(ticket.id);
    const supabase = createClient();

    try {
      const { error } = await supabase
        .from('tickets')
        .update({ severity })
        .eq('id', ticket.id);

      if (error) {
        notify('Tidak dapat mengubah prioritas laporan. Silakan coba lagi.', 'danger');
        return;
      }

      await recordClientAudit({
        profile,
        impersonation,
        action: `Ubah prioritas Laporan ${ticket.ticket_number} menjadi ${SEVERITY_LABELS[severity]}`,
      });

      notify(
        `Prioritas Laporan ${ticket.ticket_number} diubah menjadi ${SEVERITY_LABELS[severity]}.`,
        'ok'
      );
      await loadAll();
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleTriage = async (ticket: Ticket) => {
    setBusyTicketId(ticket.id);
    const supabase = createClient();

    try {
      const { error } = await supabase.rpc('transition_ticket', {
        p_ticket_id: ticket.id,
        p_action: 'triage',
      });

      if (error) {
        notify('Tidak dapat memperbarui status laporan. Silakan coba lagi.', 'danger');
        return;
      }

      if (impersonation) {
        await recordClientAudit({
          profile,
          impersonation,
          action: `Laporan ${ticket.ticket_number} sedang dicek pengelola`,
        });
      }

      notify(
        `Laporan ${ticket.ticket_number} kini sedang dicek. Silakan pilih teknisi.`,
        'ok'
      );
      await loadAll();
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleAssignTechnician = async (ticket: Ticket, technicianId: string) => {
    if (!technicianId) return;
    setBusyTicketId(ticket.id);
    const supabase = createClient();

    try {
      const { error } = await supabase.rpc('transition_ticket', {
        p_ticket_id: ticket.id,
        p_action: 'assign',
        p_technician_id: technicianId,
      });

      if (error) {
        notify('Tidak dapat menugaskan teknisi. Silakan coba lagi.', 'danger');
        return;
      }

      const tech = technicians.find((t) => t.id === technicianId);

      if (impersonation) {
        await recordClientAudit({
          profile,
          impersonation,
          action: `Laporan ${ticket.ticket_number} ditugaskan ke ${tech?.full_name ?? 'teknisi'}`,
        });
      }

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (accessToken) {
          headers.Authorization = `Bearer ${accessToken}`;
        }
        await fetch('/api/whatsapp/notify', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            event: 'ticket_assigned',
            entity_id: ticket.id,
          }),
        });
      } catch {
        // Non-blocking
      }

      notify(
        `Laporan ${ticket.ticket_number} ditugaskan ke ${tech?.full_name ?? 'Teknisi'} dan kabar WhatsApp dikirim.`,
        'ok'
      );
      await loadAll();
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleExportTicketsCsv = () => {
    if (filteredTickets.length === 0) {
      notify('Belum ada data laporan untuk diekspor.', 'warning');
      return;
    }

    const headers = [
      'Nomor Laporan',
      'Blok Rumah',
      'Bagian',
      'Jenis Keluhan',
      'Lokasi',
      'Keterangan',
      'Prioritas',
      'Status',
      'Target 24 Jam',
      'Durasi Respons (Jam)',
      'Teknisi',
      'Biaya Perbaikan (Rp)',
      'Waktu Dilaporkan',
      'Waktu Direspons',
      'Waktu Selesai',
    ];

    const rows = filteredTickets.map((t) => {
      const within = isTicketWithinSla(t);
      const hours = getTicketResponseHours(t);
      const status = getTicketStatusChip(t);
      return [
        `Laporan ${t.ticket_number}`,
        `Blok ${t.unit_code}`,
        t.area,
        CATEGORY_LABELS[t.category],
        t.location,
        t.description,
        SEVERITY_LABELS[t.severity],
        status.label,
        within ? 'Tepat waktu' : 'Melewati 24 jam',
        hours.toFixed(1),
        t.technician_name || 'Belum ditugaskan',
        t.total_cost,
        formatDateTime(t.created_at),
        formatDateTime(t.responded_at),
        formatDateTime(t.confirmed_at),
      ];
    });

    downloadCsvFile(
      `homeey-daftar-laporan-${getCsvDateStamp()}.csv`,
      headers,
      rows
    );
    notify(
      `Berhasil mengunduh ${filteredTickets.length} data laporan ke file CSV.`,
      'ok'
    );
  };

  const navItems: NavMenuItem[] = [
    { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
    {
      id: 'tiket',
      label: 'Daftar Laporan',
      icon: TicketIcon,
      badge: metrics.openCount,
    },
    {
      id: 'hunian',
      label: 'Hunian & Rumah',
      icon: Home,
      badge: metrics.vacantHouseCount,
    },
    {
      id: 'keselamatan',
      label: 'Darurat & warga',
      icon: ShieldAlert,
      badge: metrics.activeSafetyCount,
      badgeDanger: metrics.activeSosCount > 0,
    },
    { id: 'log', label: 'Riwayat & WA', icon: FileText },
  ];

  const pageTitles: Record<PengelolaTab, string> = {
    ringkasan: 'Ringkasan Kawasan',
    tiket: 'Daftar Laporan Warga',
    hunian: 'Hunian & Rumah Kosong',
    keselamatan: 'Darurat & Laporan Warga',
    log: 'Riwayat & Pesan WhatsApp',
  };

  return (
    <PortalShell
      profile={profile}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(id) => setActiveTab(id as PengelolaTab)}
      pageTitle={pageTitles[activeTab]}
      activeSosCount={metrics.activeSosCount}
      onOpenSafetyTab={() => setActiveTab('keselamatan')}
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {activeTab === 'ringkasan' && (
            <div className="space-y-6">
              {/* Kartu Fokus Hijau Solid */}
              <section
                className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] px-6 py-5 sm:px-7"
                style={{ backgroundColor: '#0F766E', color: '#FFFFFF' }}
              >
                <div className="max-w-xl">
                  <h2 className="text-[18px] font-bold leading-snug tracking-[-0.015em] sm:text-[20px]">
                    Kelola Laporan Taman Lestari
                  </h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-white/80 tabular-nums">
                    {metrics.awaitingAction > 0
                      ? `${metrics.awaitingAction} laporan baru menunggu tindakan.`
                      : 'Semua laporan masuk sudah ditangani.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => loadAll()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white/15 px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-white/25"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Segarkan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketFilter('open');
                      setActiveTab('tiket');
                    }}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-5 text-[13.5px] font-bold text-[#0F766E] transition-opacity hover:opacity-95"
                  >
                    <span>Buka Daftar Laporan</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </section>

              {/* Peringatan laporan melewati 24 jam */}
              {metrics.openOverdueCount > 0 && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4"
                  style={{
                    backgroundColor: 'var(--warn-bg)',
                    color: 'var(--warn-fg)',
                  }}
                >
                  <div className="flex items-center gap-3 text-[14px] font-semibold">
                    <AlertTriangle className="h-5 w-5 shrink-0" />
                    <span className="tabular-nums">
                      {metrics.openOverdueCount} laporan aktif sudah melewati batas respons 24
                      jam.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketFilter('overdue');
                      setActiveTab('tiket');
                    }}
                    className="min-h-[38px] rounded-xl px-4 text-[13px] font-bold transition-opacity hover:opacity-90"
                    style={{ backgroundColor: 'var(--warn-fg)', color: '#FFFFFF' }}
                  >
                    Lihat yang terlambat
                  </button>
                </div>
              )}

              {/* 4 KPI Cards */}
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">Laporan aktif</span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--primary-soft)',
                        color: 'var(--primary)',
                      }}
                    >
                      <TicketIcon className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
                    {metrics.openCount}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted tabular-nums">
                    Dari {metrics.total} total laporan masuk
                  </div>
                </div>

                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">Ketepatan 24 jam</span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--primary-soft)',
                        color: 'var(--primary)',
                      }}
                    >
                      <Clock className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
                    {metrics.slaPct === null ? '-' : `${metrics.slaPct}%`}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Target respons awal maksimal 24 jam
                  </div>
                </div>

                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">Rata-rata respons</span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--info-bg)',
                        color: 'var(--info-fg)',
                      }}
                    >
                      <Wrench className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
                    {metrics.avgFirstResponseHours === null
                      ? '-'
                      : `${metrics.avgFirstResponseHours.toFixed(1)} jam`}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Waktu tunggu sampai teknisi ditugaskan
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
                    {metrics.repeatPct === null ? '-' : `${metrics.repeatPct}%`}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Rumah &amp; keluhan serupa &gt; 1×
                  </div>
                </div>
              </div>

              {/* Area Chart 14 Hari + Ring Ketepatan 24 Jam */}
              <div className="grid gap-5 lg:grid-cols-[1.45fr_0.9fr]">
                <section className="surface-card p-6">
                  <h2 className="text-[17px] font-semibold text-ink">
                    Laporan Masuk 14 Hari Terakhir
                  </h2>
                  <div className="mt-4">
                    <Tickets14DayChart tickets={tickets} />
                  </div>
                </section>

                <section className="surface-card flex flex-col justify-between p-6">
                  <div>
                    <h2 className="text-[17px] font-semibold text-ink">
                      Ketepatan Respons 24 Jam
                    </h2>
                  </div>
                  <div className="mt-5">
                    <SlaCircularRing
                      slaPct={metrics.slaPct}
                      withinCount={metrics.withinCount}
                      overdueCount={metrics.overdueCount}
                      totalCount={metrics.total}
                    />
                  </div>
                </section>
              </div>

              {/* Sebaran 48 Rumah + Bar Chart 6 Jenis Keluhan */}
              <div className="grid gap-5 xl:grid-cols-[1.35fr_0.95fr]">
                <section className="surface-card p-6">
                  <h2 className="text-[17px] font-semibold text-ink">
                    Sebaran Laporan per Rumah (Blok A sampai D)
                  </h2>
                  <div className="mt-4">
                    <UnitHeatmap48 tickets={tickets} />
                  </div>
                </section>

                <section className="surface-card p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[17px] font-semibold text-ink">6 Jenis Keluhan</h2>
                    <BarChart3 className="h-5 w-5 text-muted" />
                  </div>
                  <div className="mt-5">
                    <CategoryBarChart items={metrics.categoryItems} mode="count" />
                  </div>
                </section>
              </div>

              {/* Tabel 6 Laporan Prioritas Teratas */}
              <section className="surface-card p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[17px] font-semibold text-ink">
                      6 Laporan Prioritas Teratas
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketFilter('open');
                      setActiveTab('tiket');
                    }}
                    className="btn-secondary min-h-[40px] px-4 text-[13px]"
                  >
                    Lihat semua laporan
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] border-separate border-spacing-y-1.5 text-left text-[13.5px]">
                    <thead>
                      <tr className="text-[12px] font-semibold text-muted">
                        <th className="rounded-l-xl bg-canvas px-4 py-3">Laporan</th>
                        <th className="bg-canvas px-4 py-3">Rumah</th>
                        <th className="bg-canvas px-4 py-3">Keluhan</th>
                        <th className="bg-canvas px-4 py-3">Prioritas</th>
                        <th className="bg-canvas px-4 py-3">Target 24 Jam</th>
                        <th className="bg-canvas px-4 py-3">Status</th>
                        <th className="rounded-r-xl bg-canvas px-4 py-3 text-right">
                          Detail
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {metrics.topOpen6.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-muted">
                            Semua laporan warga sudah selesai ditangani.
                          </td>
                        </tr>
                      ) : (
                        metrics.topOpen6.map((t) => {
                          const within = isTicketWithinSla(t);
                          const status = getTicketStatusChip(t);
                          const sevTone =
                            t.severity === 'tinggi'
                              ? 'danger'
                              : t.severity === 'sedang'
                              ? 'warning'
                              : 'info';
                          return (
                            <tr
                              key={t.id}
                              className="transition-colors hover:bg-surface-subtle"
                            >
                              <td className="whitespace-nowrap rounded-l-xl px-4 py-3.5 font-semibold text-ink tabular-nums">
                                Laporan {t.ticket_number}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-ink tabular-nums">
                                Blok {t.unit_code}
                              </td>
                              <td className="max-w-xs px-4 py-3.5">
                                <div className="font-semibold text-ink">
                                  {CATEGORY_LABELS[t.category]}
                                </div>
                                <div className="truncate text-[12.5px] text-muted">
                                  {t.description}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5">
                                <StatusChip tone={sevTone}>
                                  {SEVERITY_LABELS[t.severity]}
                                </StatusChip>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5">
                                <StatusChip tone={within ? 'ok' : 'danger'}>
                                  {within ? 'Tepat waktu' : 'Melewati 24 jam'}
                                </StatusChip>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5">
                                <StatusChip tone={status.tone}>{status.label}</StatusChip>
                              </td>
                              <td className="whitespace-nowrap rounded-r-xl px-4 py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => setDetailTicketId(t.id)}
                                  className="btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-3 text-[12.5px]"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Detail</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'tiket' && (
            <div className="space-y-5">
              <div className="surface-card p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="text-[18px] font-semibold text-ink">
                    Antrean Laporan &amp; Teknisi
                  </h2>
                  <button
                    type="button"
                    onClick={handleExportTicketsCsv}
                    disabled={filteredTickets.length === 0}
                    className="btn-secondary inline-flex min-h-[40px] items-center gap-2 px-4 text-[13px]"
                  >
                    <Download className="h-4 w-4" />
                    <span>Ekspor CSV</span>
                  </button>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="inline-flex flex-wrap items-center gap-1 rounded-full p-1"
                    style={{ backgroundColor: 'var(--canvas)' }}
                  >
                    {(
                      [
                        ['all', `Semua (${tickets.length})`],
                        ['open', `Aktif (${metrics.openCount})`],
                        ['overdue', `Melewati 24 jam (${metrics.openOverdueCount})`],
                        ['closed', `Selesai (${tickets.length - metrics.openCount})`],
                      ] as Array<[TicketFilter, string]>
                    ).map(([id, label]) => {
                      const active = ticketFilter === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setTicketFilter(id)}
                          className="min-h-[34px] rounded-full px-3.5 text-[12.5px] font-semibold tabular-nums transition-all"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--surface)',
                                  color: 'var(--primary)',
                                  boxShadow: '0 1px 4px rgba(17, 24, 39, 0.08)',
                                }
                              : { color: 'var(--muted)' }
                          }
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nomor laporan, blok, keluhan..."
                      className="field-control w-full pl-10 pr-4 text-[13.5px]"
                    />
                  </div>
                </div>
              </div>

              <section className="surface-card p-5 sm:p-6">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[960px] border-separate border-spacing-y-1.5 text-left text-[13.5px]">
                    <thead>
                      <tr className="text-[12px] font-semibold text-muted">
                        <th className="rounded-l-xl bg-canvas px-4 py-3">Laporan &amp; Rumah</th>
                        <th className="bg-canvas px-4 py-3">Jenis &amp; Keterangan</th>
                        <th className="bg-canvas px-4 py-3">Prioritas</th>
                        <th className="bg-canvas px-4 py-3">Target 24 Jam</th>
                        <th className="bg-canvas px-4 py-3">Status</th>
                        <th className="rounded-r-xl bg-canvas px-4 py-3">Tindakan / Teknisi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTickets.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-12 text-center text-muted">
                            Tidak ada laporan yang cocok dengan pencarian Anda.
                          </td>
                        </tr>
                      ) : (
                        filteredTickets.map((t) => {
                          const within = isTicketWithinSla(t);
                          const hours = getTicketResponseHours(t);
                          const status = getTicketStatusChip(t);
                          const isBusy = busyTicketId === t.id;
                          const photoCount = [
                            t.photo_report_url,
                            t.photo_before_url,
                            t.photo_after_url,
                          ].filter(Boolean).length;
                          const sevTone =
                            t.severity === 'tinggi'
                              ? 'danger'
                              : t.severity === 'sedang'
                              ? 'warning'
                              : 'info';

                          return (
                            <tr
                              key={t.id}
                              className="align-top transition-colors hover:bg-surface-subtle"
                            >
                              <td className="whitespace-nowrap rounded-l-xl px-4 py-4">
                                <div className="font-semibold text-ink tabular-nums">
                                  Laporan {t.ticket_number}
                                </div>
                                <div className="mt-0.5 text-[12.5px] font-medium text-muted tabular-nums">
                                  Blok {t.unit_code}, bagian{' '}
                                  <span className="capitalize">{t.area}</span>
                                </div>
                                <div className="mt-0.5 text-[11.5px] text-muted tabular-nums">
                                  {formatDateTime(t.created_at)}
                                </div>
                              </td>

                              <td className="max-w-xs px-4 py-4">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-ink">
                                    {CATEGORY_LABELS[t.category]}
                                  </span>
                                  {photoCount > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                                      <Camera className="h-3 w-3" />
                                      {photoCount} foto
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 text-[12px] text-muted">
                                  {t.location}
                                </div>
                                <p className="mt-1 text-[13px] leading-snug text-ink/90">
                                  {t.description}
                                </p>
                                {t.total_cost > 0 && (
                                  <div className="mt-1.5 text-[12px] font-semibold text-primary tabular-nums">
                                    Biaya perbaikan {formatIDR(t.total_cost)}
                                  </div>
                                )}
                              </td>

                              <td className="whitespace-nowrap px-4 py-4">
                                {t.confirmed_at ? (
                                  <StatusChip tone={sevTone}>
                                    {SEVERITY_LABELS[t.severity]}
                                  </StatusChip>
                                ) : (
                                  <select
                                    aria-label={`Prioritas Laporan #${t.ticket_number}`}
                                    value={t.severity}
                                    disabled={isBusy}
                                    onChange={(e) =>
                                      handleChangeSeverity(
                                        t,
                                        e.target.value as TicketSeverity
                                      )
                                    }
                                    className="field-control min-h-[38px] px-3 text-[13px] font-semibold"
                                  >
                                    <option value="tinggi">Tinggi</option>
                                    <option value="sedang">Sedang</option>
                                    <option value="rendah">Rendah</option>
                                  </select>
                                )}
                              </td>

                              <td className="whitespace-nowrap px-4 py-4">
                                <StatusChip tone={within ? 'ok' : 'danger'}>
                                  {within ? 'Tepat waktu' : 'Melewati 24 jam'}
                                </StatusChip>
                                <div className="mt-1 text-[11.5px] text-muted tabular-nums">
                                  {t.responded_at
                                    ? `Direspons ${hours.toFixed(1)} jam`
                                    : `Menunggu ${hours.toFixed(1)} jam`}
                                </div>
                              </td>

                              <td className="whitespace-nowrap px-4 py-4">
                                <StatusChip tone={status.tone}>{status.label}</StatusChip>
                              </td>

                              <td className="whitespace-nowrap rounded-r-xl px-4 py-4">
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setDetailTicketId(t.id)}
                                    className="btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3 text-[12.5px]"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>Detail</span>
                                  </button>

                                  {t.stage === 0 && !t.confirmed_at && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleTriage(t)}
                                      className="btn-primary min-h-[38px] px-4 text-[13px]"
                                    >
                                      {isBusy ? 'Menyimpan...' : 'Cek laporan'}
                                    </button>
                                  )}

                                  {t.stage === 1 && !t.confirmed_at && (
                                    <select
                                      aria-label={`Pilih teknisi untuk Laporan #${t.ticket_number}`}
                                      defaultValue=""
                                      disabled={isBusy}
                                      onChange={(e) =>
                                        handleAssignTechnician(t, e.target.value)
                                      }
                                      className="field-control min-h-[38px] px-3 text-[13px] font-semibold"
                                    >
                                      <option value="" disabled>
                                        Pilih teknisi...
                                      </option>
                                      {technicians.map((tech) => (
                                        <option key={tech.id} value={tech.id}>
                                          {tech.full_name}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                </div>

                                {t.stage >= 2 && (
                                  <div className="mt-2 text-[12.5px]">
                                    <div className="font-semibold text-ink">
                                      {t.technician_name || 'Teknisi ditugaskan'}
                                    </div>
                                    <div className="text-[11.5px] text-muted">
                                      {t.confirmed_at
                                        ? 'Disetujui penghuni'
                                        : t.stage === 4
                                        ? 'Menunggu persetujuan penghuni'
                                        : t.stage === 3
                                        ? 'Sedang diperbaiki teknisi'
                                        : 'Siap dikerjakan teknisi'}
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'hunian' && (
            <UnitOccupancyPanel
              units={unitOccupancy}
              occupantHistory={occupantHistory}
              tickets={tickets}
              accessToken={accessToken}
              onRefresh={loadAll}
              onOpenTicket={(t) => setDetailTicketId(t.id)}
            />
          )}

          {activeTab === 'keselamatan' && (
            <SafetyManagementPanel
              profile={profile}
              reports={safetyReports}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'log' && (
            <AuditAndWaLogsPanel
              auditLogs={auditLogs}
              waLogs={waLogs}
              onRefresh={loadAll}
            />
          )}
        </>
      )}

      <TicketDetailDrawer
        ticket={detailTicket}
        onClose={() => setDetailTicketId(null)}
        onTriage={handleTriage}
        busy={Boolean(detailTicket && busyTicketId === detailTicket.id)}
      />
    </PortalShell>
  );
}

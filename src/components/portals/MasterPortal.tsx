'use client';

import {
  AlertTriangle,
  Eye,
  FileText,
  Home,
  Power,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Ticket as TicketIcon,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  isWebRole,
  ROLE_HOME_ROUTE,
  ROLE_LABELS,
  ROLE_PLATFORM,
} from '@/lib/constants';
import { createClient } from '@/lib/supabase/client';
import type {
  AuditLog,
  Profile,
  SafetyReportSafe,
  Ticket,
  UnitOccupantHistory,
  UnitOccupancyRow,
  WhatsappLog,
} from '@/lib/types';

interface MasterPortalProps {
  profile: Profile;
  accessToken: string | null;
}

type MasterTab = 'akun' | 'hunian' | 'keselamatan' | 'log';

export function MasterPortal({ profile, accessToken }: MasterPortalProps) {
  const router = useRouter();
  const { setImpersonation } = useImpersonation();
  const { notify } = useToast();

  const [activeTab, setActiveTab] = useState<MasterTab>('akun');
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<Profile[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [safetyReports, setSafetyReports] = useState<SafetyReportSafe[]>([]);
  const [unitOccupancy, setUnitOccupancy] = useState<UnitOccupancyRow[]>([]);
  const [occupantHistory, setOccupantHistory] = useState<UnitOccupantHistory[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [waLogs, setWaLogs] = useState<WhatsappLog[]>([]);

  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [detailTicketId, setDetailTicketId] = useState<string | null>(null);

  const detailTicket = useMemo(
    () => tickets.find((t) => t.id === detailTicketId) ?? null,
    [tickets, detailTicketId]
  );

  const loadAll = useCallback(async () => {
    const supabase = createClient();
    const [accRes, ticketsRes, safetyRes, occupancyRes, historyRes, auditRes, waRes] =
      await Promise.all([
        supabase.from('profiles').select('*').order('role', { ascending: true }),
        supabase.from('tickets').select('*').order('created_at', { ascending: false }),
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
          .limit(120),
        supabase
          .from('whatsapp_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(120),
      ]);

    if (accRes.data) setAccounts(accRes.data as Profile[]);
    if (ticketsRes.data) setTickets(ticketsRes.data as Ticket[]);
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
      .channel('master-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'safety_events' },
        () => {
          loadAll();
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
  }, [loadAll]);

  const stats = useMemo(() => {
    const nonMaster = accounts.filter((a) => a.role !== 'master');
    const activeAccounts = accounts.filter((a) => a.is_active).length;
    const openTickets = tickets.filter((t) => !t.confirmed_at).length;
    const activeSos = safetyReports.filter(
      (s) => s.kind === 'sos' && s.stage < 3
    ).length;
    const activeObs = safetyReports.filter(
      (s) => s.kind === 'observation' && s.stage < 3
    ).length;
    const vacantHouses = unitOccupancy.filter(
      (u) => normalizeOccupancyState(u) === 'kosong'
    ).length;

    return {
      nonMaster,
      activeAccounts,
      totalAccounts: accounts.length,
      openTickets,
      activeSos,
      activeObs,
      vacantHouses,
    };
  }, [accounts, tickets, safetyReports, unitOccupancy]);

  const buildAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    return headers;
  };

  const handleToggleAccount = async (target: Profile) => {
    setBusyAccountId(target.id);
    try {
      const res = await fetch('/api/master/toggle-account', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          target_user_id: target.id,
          is_active: !target.is_active,
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !body.ok) {
        notify(body.error ?? 'Gagal mengubah status akun.', 'danger');
        return;
      }

      const displayLabel =
        target.full_name.trim() ||
        (target.unit_code ? `Akun Blok ${target.unit_code}` : target.username);
      notify(
        `${displayLabel} sekarang ${!target.is_active ? 'Aktif' : 'Nonaktif'}.`,
        'ok'
      );
      await loadAll();
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleImpersonate = async (target: Profile) => {
    if (!target.is_active) return;
    setBusyAccountId(target.id);
    try {
      const res = await fetch('/api/master/impersonate', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          target_username: target.username,
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        impersonated_by?: string;
        master_name?: string;
        target?: {
          id: string;
          estate_id: string;
          username: string;
          full_name: string;
          role: Profile['role'];
          unit_code: string | null;
        };
      };

      if (!res.ok || !body.ok || !body.target) {
        notify(body.error ?? 'Gagal membuka tampilan akun.', 'danger');
        return;
      }

      setImpersonation({
        impersonatedBy: body.impersonated_by ?? profile.id,
        masterName: body.master_name ?? profile.full_name,
        target: body.target,
      });

      if (isWebRole(body.target.role)) {
        router.push(ROLE_HOME_ROUTE[body.target.role]);
      } else {
        router.push('/impersonate');
      }
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await fetch('/api/admin/seed-demo', {
        method: 'POST',
        headers: buildAuthHeaders(),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        seeded_users?: number;
        seeded_tickets?: number;
        seeded_safety?: number;
      };

      if (!res.ok || !body.ok) {
        notify(body.error ?? 'Gagal memulihkan data contoh.', 'danger');
        return;
      }

      setConfirmReset(false);
      notify(
        `Data contoh berhasil dipulihkan (${body.seeded_users} akun, ${body.seeded_tickets} laporan, ${body.seeded_safety} laporan keamanan).`,
        'ok'
      );
      await loadAll();
    } finally {
      setResetting(false);
    }
  };

  const navItems: NavMenuItem[] = [
    { id: 'akun', label: 'Akun pengguna', icon: Users },
    {
      id: 'hunian',
      label: 'Hunian & Rumah',
      icon: Home,
      badge: stats.vacantHouses,
    },
    {
      id: 'keselamatan',
      label: 'Darurat & warga',
      icon: ShieldAlert,
      badge: stats.activeSos + stats.activeObs,
      badgeDanger: stats.activeSos > 0,
    },
    { id: 'log', label: 'Riwayat & WA', icon: FileText },
  ];

  const pageTitles: Record<MasterTab, string> = {
    akun: 'Kelola Akun Pengguna',
    hunian: 'Hunian & Rumah Kosong',
    keselamatan: 'Darurat & Laporan Warga',
    log: 'Riwayat & Pesan WhatsApp',
  };

  return (
    <PortalShell
      profile={profile}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(id) => setActiveTab(id as MasterTab)}
      pageTitle={pageTitles[activeTab]}
      activeSosCount={stats.activeSos}
      onOpenSafetyTab={() => setActiveTab('keselamatan')}
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {activeTab === 'akun' && (
            <div className="space-y-6">
              {/* Kartu Fokus Pengawasan */}
              <section
                className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] px-6 py-5 sm:px-7"
                style={{ backgroundColor: '#0F766E', color: '#FFFFFF' }}
              >
                <div className="max-w-xl">
                  <h2 className="text-[18px] font-bold leading-snug sm:text-[20px]">
                    Kendali Akun Kawasan
                  </h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-white/80">
                    Kelola akses seluruh peran Website dan aplikasi Mobile Taman Lestari.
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

                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 text-[13.5px] font-bold text-[#0F766E] transition-opacity hover:opacity-95"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Pulihkan data contoh</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3.5 py-1.5 text-[#111827]">
                      <span className="text-[12.5px] font-semibold">
                        Pulihkan akun &amp; laporan contoh?
                      </span>
                      <button
                        type="button"
                        disabled={resetting}
                        onClick={handleResetDemo}
                        className="rounded-lg bg-[#0F766E] px-3 py-1.5 text-[12px] font-bold text-white"
                      >
                        {resetting ? 'Memulihkan...' : 'Ya, pulihkan'}
                      </button>
                      <button
                        type="button"
                        disabled={resetting}
                        onClick={() => setConfirmReset(false)}
                        className="rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-[#475569] hover:text-[#111827]"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* 4 KPI Master */}
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">Akun aktif</span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--primary-soft)',
                        color: 'var(--primary)',
                      }}
                    >
                      <Users className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
                    {stats.activeAccounts}/{stats.totalAccounts}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Website &amp; aplikasi Mobile
                  </div>
                </div>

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
                    {stats.openTickets}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted tabular-nums">
                    Dari {tickets.length} laporan warga
                  </div>
                </div>

                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">Darurat aktif</span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--danger-bg)',
                        color: 'var(--danger-fg)',
                      }}
                    >
                      <AlertTriangle className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
                    {stats.activeSos}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Target respons maksimal 5 menit
                  </div>
                </div>

                <div className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-muted">
                      Laporan warga aktif
                    </span>
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: 'var(--info-bg)',
                        color: 'var(--info-fg)',
                      }}
                    >
                      <ShieldAlert className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
                    {stats.activeObs}
                  </div>
                  <div className="mt-2 text-[12.5px] text-muted">
                    Pelapor anonim tetap dirahasiakan
                  </div>
                </div>
              </div>

              {/* Tabel seluruh akun non-master */}
              <section className="surface-card p-6">
                <div className="mb-5">
                  <h2 className="text-[17px] font-semibold text-ink">
                    Daftar Akun Kawasan
                  </h2>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-separate border-spacing-y-1.5 text-left text-[13.5px]">
                    <thead>
                      <tr className="text-[12px] font-semibold text-muted">
                        <th className="rounded-l-xl bg-canvas px-4 py-3">Pengguna</th>
                        <th className="bg-canvas px-4 py-3">Peran</th>
                        <th className="bg-canvas px-4 py-3">Aplikasi</th>
                        <th className="bg-canvas px-4 py-3">Rumah / WhatsApp</th>
                        <th className="bg-canvas px-4 py-3">Status</th>
                        <th className="rounded-r-xl bg-canvas px-4 py-3 text-right">
                          Tindakan
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.nonMaster.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-muted">
                            Belum ada akun pengguna. Klik &quot;Pulihkan data contoh&quot; untuk
                            membuat 8 akun awal.
                          </td>
                        </tr>
                      ) : (
                        stats.nonMaster.map((acc) => {
                          const isBusy = busyAccountId === acc.id;
                          const platform = ROLE_PLATFORM[acc.role];
                          const isVacantHouse =
                            acc.role === 'penghuni' &&
                            (!acc.is_resident_profile_complete ||
                              !acc.full_name.trim());
                          const residentTypeText =
                            acc.resident_type === 'penyewa' ? 'Penyewa' : 'Pemilik';

                          return (
                            <tr
                              key={acc.id}
                              className="transition-colors hover:bg-surface-subtle"
                            >
                              <td className="rounded-l-xl px-4 py-3.5">
                                <div className="font-semibold text-ink">
                                  {isVacantHouse
                                    ? `Rumah Kosong (Blok ${acc.unit_code ?? '-'})`
                                    : acc.full_name}
                                </div>
                                <div className="font-mono text-[12px] text-muted">
                                  @{acc.username}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 font-medium text-ink">
                                <div>{ROLE_LABELS[acc.role]}</div>
                                {acc.role === 'penghuni' && !isVacantHouse && (
                                  <div className="text-[11.5px] font-normal text-muted">
                                    {residentTypeText}
                                  </div>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5">
                                <StatusChip tone={platform === 'Website' ? 'ok' : 'info'}>
                                  {platform}
                                </StatusChip>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-[12.5px] text-muted tabular-nums">
                                <div className="font-medium text-ink">
                                  {acc.unit_code ? `Blok ${acc.unit_code}` : 'Staf kawasan'}
                                </div>
                                <div>
                                  {isVacantHouse
                                    ? 'Detail penghuni masih kosong'
                                    : `${acc.phone_wa ?? 'Belum diisi'}${
                                        acc.role === 'penghuni'
                                          ? acc.consent_wa
                                            ? ' (Kabar aktif)'
                                            : ' (Dimatikan)'
                                          : ''
                                      }`}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <StatusChip tone={acc.is_active ? 'ok' : 'danger'}>
                                    {acc.is_active ? 'Aktif' : 'Nonaktif'}
                                  </StatusChip>
                                  {isVacantHouse && (
                                    <StatusChip tone="warning">Kosong</StatusChip>
                                  )}
                                </div>
                              </td>
                              <td className="whitespace-nowrap rounded-r-xl px-4 py-3.5 text-right">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleToggleAccount(acc)}
                                    className="btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3.5 text-[12.5px]"
                                  >
                                    <Power className="h-3.5 w-3.5" />
                                    <span>
                                      {acc.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={!acc.is_active || isBusy}
                                    onClick={() => handleImpersonate(acc)}
                                    className="btn-primary inline-flex min-h-[38px] items-center gap-1.5 px-4 text-[12.5px]"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>Lihat sebagai</span>
                                  </button>
                                </div>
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
              canProvision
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
      />
    </PortalShell>
  );
}

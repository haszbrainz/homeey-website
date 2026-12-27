'use client';

import {
  Activity,
  Download,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { StatusChip, type ChipTone } from '@/components/StatusChip';
import { useToast } from '@/components/ToastProvider';
import { WA_EVENT_LABELS } from '@/lib/constants';
import { downloadCsvFile, getCsvDateStamp } from '@/lib/csv';
import { formatDateTime } from '@/lib/format';
import type { AuditLog, WhatsappLog } from '@/lib/types';

interface AuditAndWaLogsPanelProps {
  auditLogs: AuditLog[];
  waLogs: WhatsappLog[];
  onRefresh: () => Promise<void>;
}

function getWaStatusChip(status: string): { label: string; tone: ChipTone } {
  switch (status) {
    case 'sent':
      return { label: 'Terkirim', tone: 'ok' };
    case 'mocked':
      return { label: 'Mode Simulasi', tone: 'info' };
    case 'skipped_consent':
      return { label: 'Dimatikan penghuni', tone: 'warning' };
    case 'failed':
      return { label: 'Gagal terkirim', tone: 'danger' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function AuditAndWaLogsPanel({
  auditLogs,
  waLogs,
  onRefresh,
}: AuditAndWaLogsPanelProps) {
  const { notify } = useToast();
  const [subTab, setSubTab] = useState<'wa' | 'audit'>('wa');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleExportCsv = () => {
    if (subTab === 'wa') {
      if (waLogs.length === 0) {
        notify('Belum ada data pesan WhatsApp untuk diekspor.', 'warning');
        return;
      }

      const headers = [
        'Waktu',
        'Jenis Kabar',
        'Nomor Penerima',
        'Peran Penerima',
        'Jalur Kirim',
        'Status',
        'Isi Pesan',
      ];
      const rows = waLogs.map((log) => [
        formatDateTime(log.created_at),
        WA_EVENT_LABELS[log.event_type] ?? log.event_type,
        log.recipient_phone,
        log.recipient_role ?? '-',
        log.provider,
        getWaStatusChip(log.status).label,
        log.message_body,
      ]);

      downloadCsvFile(
        `homeey-pesan-whatsapp-${getCsvDateStamp()}.csv`,
        headers,
        rows
      );
      notify(
        `Berhasil mengunduh ${waLogs.length} riwayat pesan WhatsApp ke file CSV.`,
        'ok'
      );
      return;
    }

    if (auditLogs.length === 0) {
      notify('Belum ada riwayat aktivitas untuk diekspor.', 'warning');
      return;
    }

    const headers = ['Waktu', 'Pengguna', 'Aktivitas'];
    const rows = auditLogs.map((log) => [
      formatDateTime(log.created_at),
      log.actor_label,
      log.action,
    ]);

    downloadCsvFile(
      `homeey-riwayat-aktivitas-${getCsvDateStamp()}.csv`,
      headers,
      rows
    );
    notify(
      `Berhasil mengunduh ${auditLogs.length} riwayat aktivitas ke file CSV.`,
      'ok'
    );
  };

  const canExport = subTab === 'wa' ? waLogs.length > 0 : auditLogs.length > 0;

  return (
    <div className="space-y-5">
      <div className="surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-[18px] font-semibold text-ink">
            Riwayat &amp; Pesan WhatsApp
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="inline-flex items-center gap-1 rounded-full p-1"
              style={{ backgroundColor: 'var(--canvas)' }}
            >
              <button
                type="button"
                onClick={() => setSubTab('wa')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold transition-all"
                style={
                  subTab === 'wa'
                    ? {
                        backgroundColor: 'var(--surface)',
                        color: 'var(--primary)',
                        boxShadow: '0 1px 4px rgba(17, 24, 39, 0.08)',
                      }
                    : { color: 'var(--muted)' }
                }
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span className="tabular-nums">Pesan WhatsApp ({waLogs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('audit')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold transition-all"
                style={
                  subTab === 'audit'
                    ? {
                        backgroundColor: 'var(--surface)',
                        color: 'var(--primary)',
                        boxShadow: '0 1px 4px rgba(17, 24, 39, 0.08)',
                      }
                    : { color: 'var(--muted)' }
                }
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="tabular-nums">Riwayat Aktivitas ({auditLogs.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!canExport}
              className="btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-3.5 text-[13px]"
            >
              <Download className="h-4 w-4" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-3.5 text-[13px]"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Muat ulang</span>
            </button>
          </div>
        </div>
      </div>

      {subTab === 'wa' ? (
        <section className="surface-card p-5 sm:p-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-separate border-spacing-y-1.5 text-left text-[13.5px]">
              <thead>
                <tr className="text-[12px] font-semibold text-muted">
                  <th className="rounded-l-xl bg-canvas px-4 py-3">Waktu</th>
                  <th className="bg-canvas px-4 py-3">Jenis Kabar</th>
                  <th className="bg-canvas px-4 py-3">Penerima</th>
                  <th className="bg-canvas px-4 py-3">Jalur Kirim</th>
                  <th className="bg-canvas px-4 py-3">Status</th>
                  <th className="rounded-r-xl bg-canvas px-4 py-3">Isi Pesan</th>
                </tr>
              </thead>
              <tbody>
                {waLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted">
                      Belum ada riwayat pengiriman WhatsApp.
                    </td>
                  </tr>
                ) : (
                  waLogs.map((log) => {
                    const chip = getWaStatusChip(log.status);
                    return (
                      <tr
                        key={log.id}
                        className="align-top transition-colors hover:bg-surface-subtle"
                      >
                        <td className="whitespace-nowrap rounded-l-xl px-4 py-3.5 text-[12.5px] text-muted tabular-nums">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-ink">
                          {WA_EVENT_LABELS[log.event_type] ?? log.event_type}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                          <div className="font-semibold text-ink">{log.recipient_phone}</div>
                          {log.recipient_role && (
                            <div className="text-[11.5px] capitalize text-muted">
                              {log.recipient_role}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <code className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[12px] font-semibold text-ink">
                            {log.provider}
                          </code>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusChip tone={chip.tone}>{chip.label}</StatusChip>
                        </td>
                        <td className="max-w-md rounded-r-xl px-4 py-3.5 text-[13px] leading-relaxed text-muted">
                          {log.message_body}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* Clean Activity Feed List inspired by Workload's Latest Activity panel */
        <section className="surface-card p-6">
          {auditLogs.length === 0 ? (
            <div className="py-10 text-center text-[14px] text-muted">
              Belum ada catatan aktivitas akses.
            </div>
          ) : (
            <div className="space-y-2">
              {auditLogs.map((log) => {
                const isDenied =
                  log.action.toLowerCase().includes('ditolak') ||
                  log.action.toLowerCase().includes('gagal');
                const isMaster = log.actor_label.toLowerCase().includes('master');
                return (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3.5 transition-colors hover:bg-surface-subtle"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                        style={
                          isDenied
                            ? { backgroundColor: 'var(--danger-bg)', color: 'var(--danger-fg)' }
                            : isMaster
                            ? { backgroundColor: 'var(--info-bg)', color: 'var(--info-fg)' }
                            : { backgroundColor: 'var(--ok-bg)', color: 'var(--ok-fg)' }
                        }
                      >
                        <Activity className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-ink">
                          {log.actor_label}
                        </div>
                        <div className="text-[13px] text-muted">{log.action}</div>
                      </div>
                    </div>
                    <span className="shrink-0 text-[12px] font-medium text-muted tabular-nums">
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

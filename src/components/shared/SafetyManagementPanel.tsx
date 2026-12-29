'use client';

import {
  AlertTriangle,
  ArrowRight,
  Clock,
  EyeOff,
  MapPin,
  Shield,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { useImpersonation } from '@/components/ImpersonationProvider';
import { StatusChip } from '@/components/StatusChip';
import { useToast } from '@/components/ToastProvider';
import { recordClientAudit } from '@/lib/audit';
import { formatDateTime, formatRelativeTime, getSafetyStageInfo } from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import type { Profile, SafetyReportSafe } from '@/lib/types';

interface SafetyManagementPanelProps {
  profile: Profile;
  reports: SafetyReportSafe[];
  onRefresh: () => Promise<void>;
}

type SafetyFilter = 'all' | 'active' | 'sos' | 'observation';

export function SafetyManagementPanel({
  profile,
  reports,
  onRefresh,
}: SafetyManagementPanelProps) {
  const { impersonation } = useImpersonation();
  const { notify } = useToast();
  const [filter, setFilter] = useState<SafetyFilter>('all');
  const [advancingId, setAdvancingId] = useState<string | null>(null);

  const sorted = [...reports].sort((a, b) => {
    const aActive = a.stage < 3 ? 0 : 1;
    const bActive = b.stage < 3 ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    if (aActive === 0 && a.kind !== b.kind) {
      return a.kind === 'sos' ? -1 : 1;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const filtered = sorted.filter((item) => {
    if (filter === 'active') return item.stage < 3;
    if (filter === 'sos') return item.kind === 'sos';
    if (filter === 'observation') return item.kind === 'observation';
    return true;
  });

  const handleAdvance = async (report: SafetyReportSafe) => {
    setAdvancingId(report.id);
    const supabase = createClient();

    try {
      const { error } = await supabase.rpc('advance_safety_report', {
        p_report_id: report.id,
      });

      if (error) {
        notify('Gagal memperbarui tahap laporan. Silakan coba lagi.', 'danger');
        return;
      }

      if (impersonation) {
        const nextInfo = getSafetyStageInfo(report.kind, Math.min(3, report.stage + 1));
        await recordClientAudit({
          profile,
          impersonation,
          action: `Laporan E${report.report_number} diperbarui ke ${nextInfo.label}`,
        });
      }

      notify(`Laporan E${report.report_number} berhasil diperbarui.`, 'ok');
      await onRefresh();
    } finally {
      setAdvancingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Filter Card — Stroke-Free */}
      <div className="surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-semibold text-ink">
              Panggilan Darurat &amp; Laporan Sekitar Warga
            </h2>
            <p className="mt-1 text-[13.5px] text-muted">
              Pelapor yang memilih anonim tetap dirahasiakan dan hanya tampil sebagai{' '}
              <strong className="font-semibold text-ink">Anonim</strong>.
            </p>
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-[10px] p-1"
            style={{ backgroundColor: 'var(--canvas)' }}
          >
            {(
              [
                ['all', 'Semua'],
                ['active', 'Aktif'],
                ['sos', 'Darurat'],
                ['observation', 'Laporan warga'],
              ] as Array<[SafetyFilter, string]>
            ).map(([id, label]) => {
              const active = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className="h-8 rounded-[7px] px-3 text-[12px] font-medium transition-[background-color,color,box-shadow] duration-150"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--surface)',
                          color: 'var(--ink)',
                          boxShadow: '0 1px 2px rgba(17, 24, 39, 0.08)',
                        }
                      : { color: 'var(--muted)' }
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center p-12 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
          >
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="mt-4 text-[15px] font-semibold text-ink">
            Belum ada laporan masuk
          </p>
          <p className="mt-1 text-[13.5px] text-muted">
            Panggilan darurat dan laporan sekitar warga akan muncul otomatis di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((rep) => {
            const stageInfo = getSafetyStageInfo(rep.kind, rep.stage);
            const isSos = rep.kind === 'sos';

            return (
              <article key={rep.id} className="surface-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <div
                      className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                      style={
                        isSos
                          ? { backgroundColor: 'var(--danger-bg)', color: 'var(--danger-fg)' }
                          : { backgroundColor: 'var(--info-bg)', color: 'var(--info-fg)' }
                      }
                    >
                      {isSos ? (
                        <AlertTriangle className="h-5 w-5" />
                      ) : (
                        <Shield className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[13.5px] font-bold text-ink tabular-nums">
                          E{rep.report_number}
                        </span>
                        <StatusChip tone={isSos ? 'danger' : 'info'}>
                          {isSos ? 'Darurat' : 'Laporan warga'}
                        </StatusChip>
                        <StatusChip tone={stageInfo.tone}>{stageInfo.label}</StatusChip>
                        {rep.is_late && (
                          <StatusChip tone="danger">
                            <Clock className="h-3.5 w-3.5" />
                            <span>Belum direspons</span>
                          </StatusChip>
                        )}
                      </div>

                      <h3 className="text-[16px] font-semibold text-ink">{rep.report_type}</h3>
                      {rep.description && (
                        <p className="max-w-[70ch] text-[14px] leading-relaxed text-muted">
                          {rep.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-[12.5px] text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" />
                          <strong className="font-semibold text-ink">
                            {rep.target_location}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          {rep.is_anonymous ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <User className="h-3.5 w-3.5" />
                          )}
                          <strong className="font-semibold text-ink">
                            {rep.is_anonymous ? 'Anonim' : rep.reporter_display}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          <span>
                            {formatDateTime(rep.created_at)} ({formatRelativeTime(rep.created_at)})
                          </span>
                        </span>
                        {rep.handler_name && (
                          <span>
                            Ditangani{' '}
                            <strong className="font-semibold text-ink">
                              {rep.handler_name}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {stageInfo.nextActionLabel && (
                    <button
                      type="button"
                      disabled={advancingId === rep.id}
                      onClick={() => handleAdvance(rep)}
                      className={`${
                        isSos ? 'btn-sos' : 'btn-primary'
                      } inline-flex shrink-0 items-center gap-2 px-5 text-[13.5px]`}
                    >
                      <span>
                        {advancingId === rep.id
                          ? 'Memperbarui...'
                          : stageInfo.nextActionLabel}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

'use client';

import {
  CheckCircle2,
  Circle,
  ExternalLink,
  ImageOff,
  Maximize2,
  Receipt,
  Wrench,
  X,
} from 'lucide-react';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SideDrawer } from '@/components/SideDrawer';
import { StatusChip } from '@/components/StatusChip';
import { CATEGORY_LABELS, SEVERITY_LABELS } from '@/lib/constants';
import {
  formatDateTime,
  formatIDR,
  getTicketResponseHours,
  getTicketStatusChip,
  isTicketWithinSla,
} from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import type { Ticket, TicketLog, TicketMaterial } from '@/lib/types';

interface TicketDetailDrawerProps {
  ticket: Ticket | null;
  onClose: () => void;
  onTriage?: (ticket: Ticket) => Promise<void> | void;
  busy?: boolean;
}

const AREA_LABELS: Record<Ticket['area'], string> = {
  atap: 'Atap & Plafon',
  dinding: 'Dinding & Struktur',
  air: 'Air & Saluran',
  listrik: 'Kelistrikan',
};

function formatTimelineEntry(entry: TicketLog): {
  title: string;
  actorSentence: string;
} {
  const lower = entry.label.toLowerCase();
  const actor = entry.actor_name?.trim() || 'Sistem';

  if (lower.includes('konfirmasi') || lower.includes('setuju')) {
    return {
      title: 'Perbaikan disetujui penghuni',
      actorSentence: `Disetujui oleh ${actor}.`,
    };
  }
  if (lower.includes('selesai')) {
    return {
      title: 'Perbaikan selesai dikerjakan',
      actorSentence: `Diselesaikan oleh ${actor}.`,
    };
  }
  if (lower.includes('mulai') || lower.includes('kerjakan')) {
    return {
      title: 'Sedang diperbaiki teknisi',
      actorSentence: `Dikerjakan oleh ${actor}.`,
    };
  }
  if (lower.includes('tugas')) {
    return {
      title: 'Teknisi ditugaskan',
      actorSentence: `Ditugaskan oleh ${actor}.`,
    };
  }
  if (lower.includes('triase') || lower.includes('cek')) {
    return {
      title: 'Sedang dicek pengelola',
      actorSentence: `Dicek oleh ${actor}.`,
    };
  }
  if (lower.includes('buka') || lower.includes('ulang')) {
    return {
      title: 'Perlu pengecekan ulang',
      actorSentence: `Diminta oleh ${actor}.`,
    };
  }
  if (lower.includes('diterima') || lower.includes('dibuat') || entry.stage === 0) {
    return {
      title: 'Laporan diterima',
      actorSentence: `Dilaporkan oleh ${actor}.`,
    };
  }
  return {
    title: entry.label,
    actorSentence: `Diperbarui oleh ${actor}.`,
  };
}

function getLogOrderWeight(entry: TicketLog): number {
  const lower = entry.label.toLowerCase();
  if (lower.includes('konfirmasi') || lower.includes('setuju')) return 50;
  if (lower.includes('selesai')) return 40;
  if (lower.includes('buka') || lower.includes('ulang')) return 35;
  if (lower.includes('mulai') || lower.includes('kerjakan')) return 30;
  if (lower.includes('tugas')) return 20;
  if (lower.includes('triase') || lower.includes('cek')) return 10;
  return entry.stage * 10;
}

function formatTimelineTime(iso: string): string {
  const formatted = formatDateTime(iso);
  return formatted === '-' ? '-' : `${formatted} WIB`;
}

export function TicketDetailDrawer({
  ticket,
  onClose,
  onTriage,
  busy = false,
}: TicketDetailDrawerProps) {
  const [logs, setLogs] = useState<TicketLog[]>([]);
  const [materials, setMaterials] = useState<TicketMaterial[]>([]);
  const [loadingExtra, setLoadingExtra] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    if (!ticket) {
      setLogs([]);
      setMaterials([]);
      setLightboxImage(null);
      return;
    }

    let cancelled = false;
    setLoadingExtra(true);

    const loadDetails = async () => {
      const supabase = createClient();
      const [logsRes, matRes] = await Promise.all([
        supabase
          .from('ticket_logs')
          .select('*')
          .eq('ticket_id', ticket.id)
          .order('created_at', { ascending: false })
          .order('stage', { ascending: false }),
        supabase
          .from('ticket_materials')
          .select('*')
          .eq('ticket_id', ticket.id)
          .order('created_at', { ascending: true }),
      ]);

      if (cancelled) return;
      const sortedLogs = [...((logsRes.data ?? []) as TicketLog[])].sort((a, b) => {
        const ta = new Date(a.created_at).getTime();
        const tb = new Date(b.created_at).getTime();
        if (tb !== ta) return tb - ta;
        return getLogOrderWeight(b) - getLogOrderWeight(a);
      });
      setLogs(sortedLogs);
      setMaterials((matRes.data ?? []) as TicketMaterial[]);
      setLoadingExtra(false);
    };

    loadDetails();
    return () => {
      cancelled = true;
    };
  }, [ticket]);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLightboxImage(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [lightboxImage]);

  if (!ticket) return null;

  const status = getTicketStatusChip(ticket);
  const withinSla = isTicketWithinSla(ticket);
  const responseHours = getTicketResponseHours(ticket);
  const sevTone =
    ticket.severity === 'tinggi'
      ? 'danger'
      : ticket.severity === 'sedang'
      ? 'warning'
      : 'info';

  const photoSlots = [
    {
      key: 'report',
      label: 'Foto laporan penghuni',
      url: ticket.photo_report_url,
    },
    {
      key: 'before',
      label: 'Foto sebelum perbaikan',
      url: ticket.photo_before_url,
    },
    {
      key: 'after',
      label: 'Foto sesudah perbaikan',
      url: ticket.photo_after_url,
    },
  ];

  const hasAnyPhoto = photoSlots.some((p) => Boolean(p.url));

  const checklistItems = [
    { label: 'Atap & plafon', done: ticket.checklist_atap },
    { label: 'Instalasi air', done: ticket.checklist_air },
    { label: 'Instalasi listrik', done: ticket.checklist_listrik },
  ];

  return (
    <>
      <SideDrawer
        open={Boolean(ticket)}
        onClose={onClose}
        disableEscape={Boolean(lightboxImage)}
        title={`Detail Laporan ${ticket.ticket_number}`}
        subtitle={`Blok ${ticket.unit_code} · Dilaporkan ${formatDateTime(ticket.created_at)}`}
        headerBadge={<StatusChip tone={status.tone}>{status.label}</StatusChip>}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary min-w-[110px] px-5 text-[13.5px]"
            >
              Tutup
            </button>
            {onTriage && ticket.stage === 0 && !ticket.confirmed_at && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await onTriage(ticket);
                  onClose();
                }}
                className="btn-primary min-w-[140px] px-5 text-[13.5px]"
              >
                {busy ? 'Menyimpan...' : 'Cek laporan'}
              </button>
            )}
          </div>
        }
      >
        <div className="space-y-6">
          {/* Bagian 1: Informasi Utama Laporan */}
          <section className="space-y-3">
            <div>
              <h3 className="text-[14.5px] font-bold text-ink">
                Informasi Laporan
              </h3>
              <p className="mt-0.5 text-[12.5px] text-muted">
                Ringkasan keluhan, prioritas penanganan, dan target respons.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="tonal-block p-3.5">
                <div className="text-[11.5px] font-medium text-muted">
                  Rumah &amp; Bagian
                </div>
                <div className="mt-1 text-[14px] font-semibold text-ink tabular-nums">
                  Blok {ticket.unit_code} · {AREA_LABELS[ticket.area]}
                </div>
              </div>

              <div className="tonal-block p-3.5">
                <div className="text-[11.5px] font-medium text-muted">
                  Jenis Keluhan &amp; Lokasi
                </div>
                <div className="mt-1 text-[14px] font-semibold text-ink">
                  {CATEGORY_LABELS[ticket.category]} ({ticket.location})
                </div>
              </div>

              <div className="tonal-block p-3.5">
                <div className="text-[11.5px] font-medium text-muted">
                  Prioritas &amp; Target 24 Jam
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <StatusChip tone={sevTone}>
                    {SEVERITY_LABELS[ticket.severity]}
                  </StatusChip>
                  <StatusChip tone={withinSla ? 'ok' : 'danger'}>
                    {withinSla ? 'Tepat waktu' : 'Melewati 24 jam'}
                  </StatusChip>
                </div>
                <div className="mt-1.5 text-[12px] text-muted tabular-nums">
                  {ticket.responded_at
                    ? `Direspons dalam ${responseHours.toFixed(1)} jam`
                    : `Menunggu respons ${responseHours.toFixed(1)} jam`}
                </div>
              </div>

              <div className="tonal-block p-3.5">
                <div className="text-[11.5px] font-medium text-muted">
                  Teknisi &amp; Biaya Perbaikan
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[14px] font-semibold text-ink">
                  <Wrench className="h-3.5 w-3.5 text-primary" />
                  <span>{ticket.technician_name || 'Belum ditugaskan'}</span>
                </div>
                <div className="mt-1 text-[12.5px] font-semibold text-primary tabular-nums">
                  {ticket.total_cost > 0
                    ? formatIDR(ticket.total_cost)
                    : 'Belum ada biaya tercatat'}
                </div>
              </div>
            </div>

            <div className="tonal-block p-4">
              <div className="text-[11.5px] font-medium text-muted">
                Keterangan Keluhan
              </div>
              <p className="mt-1 text-[14px] leading-relaxed text-ink">
                {ticket.description}
              </p>
            </div>
          </section>

          {/* Bagian 2: Dokumentasi Foto */}
          <section className="space-y-3">
            <div>
              <h3 className="text-[14.5px] font-bold text-ink">
                Dokumentasi Foto
              </h3>
              <p className="mt-0.5 text-[12.5px] text-muted">
                {hasAnyPhoto
                  ? 'Ketuk foto untuk memperbesar tampilan dokumentasi.'
                  : 'Belum ada foto yang diunggah pada laporan ini.'}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {photoSlots.map((slot) => (
                <div key={slot.key} className="tonal-block overflow-hidden p-2.5">
                  <div className="mb-2 text-[12px] font-semibold text-ink">
                    {slot.label}
                  </div>
                  {slot.url ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          url: slot.url!,
                          label: `${slot.label} (Laporan ${ticket.ticket_number})`,
                        })
                      }
                      className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-canvas"
                    >
                      <Image
                        src={slot.url}
                        alt={slot.label}
                        fill
                        unoptimized
                        sizes="(max-width: 768px) 90vw, 240px"
                        className="object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/55 text-white opacity-90 transition-opacity group-hover:opacity-100">
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  ) : (
                    <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-xl bg-canvas px-3 text-center text-muted">
                      <ImageOff className="h-5 w-5 opacity-60" />
                      <span className="mt-1.5 text-[11.5px]">Belum diunggah</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Bagian 3: Pengecekan Teknisi & Rincian Material */}
          <section className="space-y-3">
            <h3 className="text-[14.5px] font-bold text-ink">
              Pengecekan &amp; Rincian Biaya
            </h3>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {checklistItems.map((item) => (
                <div
                  key={item.label}
                  className="tonal-block flex items-center gap-2.5 px-3.5 py-3"
                >
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-muted/60" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-ink">
                      {item.label}
                    </div>
                    <div className="text-[11.5px] text-muted">
                      {item.done ? 'Sudah dicek' : 'Belum dicek'}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {loadingExtra ? (
              <div className="space-y-2">
                <div className="skeleton h-10 w-full" />
                <div className="skeleton h-10 w-2/3" />
              </div>
            ) : materials.length > 0 ? (
              <div className="tonal-block p-4">
                <div className="mb-2.5 flex items-center justify-between text-[12.5px] font-semibold text-ink">
                  <span className="inline-flex items-center gap-1.5">
                    <Receipt className="h-3.5 w-3.5 text-primary" />
                    <span>Rincian Material Perbaikan</span>
                  </span>
                  <span className="text-primary tabular-nums">
                    {formatIDR(ticket.total_cost)}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {materials.map((mat) => (
                    <div
                      key={mat.id}
                      className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2 text-[13px]"
                    >
                      <span className="text-ink">{mat.item_name}</span>
                      <span className="font-semibold text-ink tabular-nums">
                        {formatIDR(mat.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          {/* Bagian 4: Linimasa Penanganan (Terbaru / Status Sekarang di Paling Atas) */}
          <section className="space-y-3">
            <div>
              <h3 className="text-[14.5px] font-bold text-ink">
                Linimasa Penanganan
              </h3>
              <p className="mt-0.5 text-[12.5px] text-muted">
                Status terkini berada paling atas untuk memudahkan pelacakan proses.
              </p>
            </div>

            {loadingExtra ? (
              <div className="space-y-2.5">
                <div className="skeleton h-14 w-full" />
                <div className="skeleton h-14 w-full" />
              </div>
            ) : logs.length === 0 ? (
              <div className="tonal-block px-4 py-5 text-center text-[13px] text-muted">
                Belum ada catatan tahapan pada laporan ini.
              </div>
            ) : (
              <div className="pt-1">
                <ol className="relative">
                  {logs.map((entry, idx) => {
                    const isCurrent = idx === 0;
                    const isLast = idx === logs.length - 1;
                    const formatted = formatTimelineEntry(entry);

                    return (
                      <li
                        key={entry.id}
                        className={`relative pl-8 ${isLast ? 'pb-2' : 'pb-7'}`}
                      >
                        {/* Garis vertikal penghubung bersih seperti tracking status */}
                        <span
                          aria-hidden="true"
                          className="absolute left-[5.5px] top-3 w-[1.5px]"
                          style={{
                            bottom: isLast ? '4px' : '-6px',
                            backgroundColor: 'var(--button-stroke)',
                            opacity: 0.75,
                          }}
                        />

                        {/* Titik indikator: hijau terang menyala & kelap-kelip halus untuk status sekarang */}
                        {isCurrent ? (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-[4px] flex h-3 w-3 items-center justify-center"
                          >
                            <span
                              className="live-dot-ripple absolute inline-flex h-full w-full rounded-full"
                              style={{ backgroundColor: 'var(--live-dot-halo)' }}
                            />
                            <span
                              className="live-dot-core relative inline-flex h-2.5 w-2.5 rounded-full"
                              style={{
                                backgroundColor: 'var(--live-dot)',
                              }}
                            />
                          </span>
                        ) : (
                          <span
                            aria-hidden="true"
                            className="absolute left-[1px] top-[5px] h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: 'var(--button-stroke)' }}
                          />
                        )}

                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-[14.5px] font-bold leading-snug text-ink">
                            {formatted.title}
                          </span>
                          {isCurrent && (
                            <StatusChip tone={status.tone}>{status.label}</StatusChip>
                          )}
                        </div>

                        <div className="mt-1.5 text-[13px] font-medium text-muted tabular-nums">
                          {formatTimelineTime(entry.created_at)}
                        </div>

                        <div className="mt-1 text-[13.5px] text-muted">
                          {formatted.actorSentence}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </section>
        </div>
      </SideDrawer>

      {/* Lightbox perbesar foto */}
      {lightboxImage &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightboxImage.label}
            className="drawer-backdrop fixed inset-0 z-[400] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => setLightboxImage(null)}
          >
            <div
              className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-surface p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="truncate text-[14px] font-semibold text-ink">
                  {lightboxImage.label}
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={lightboxImage.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-3 text-[12.5px]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Buka tab baru</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setLightboxImage(null)}
                    aria-label="Tutup foto"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-canvas text-muted hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-canvas">
                <Image
                  src={lightboxImage.url}
                  alt={lightboxImage.label}
                  fill
                  unoptimized
                  sizes="90vw"
                  className="object-contain"
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

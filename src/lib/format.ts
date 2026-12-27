import type { Ticket } from './types';

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatIDR(amount: number | null | undefined): string {
  const safe = Number(amount ?? 0);
  if (!Number.isFinite(safe)) return 'Rp 0';
  return idrFormatter.format(safe);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatDateOnly(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs)) return '-';
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} mnt lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

export function getTicketResponseHours(ticket: Ticket): number {
  const start = new Date(ticket.created_at).getTime();
  const end = ticket.responded_at ? new Date(ticket.responded_at).getTime() : Date.now();
  return Math.max(0, (end - start) / 3600000);
}

export function isTicketWithinSla(ticket: Ticket): boolean {
  return getTicketResponseHours(ticket) <= 24;
}

export function getTicketStatusChip(ticket: Ticket): {
  label: string;
  tone: 'ok' | 'warning' | 'info' | 'danger';
} {
  if (ticket.confirmed_at) {
    return { label: 'Selesai', tone: 'ok' };
  }
  if (ticket.stage === 4) {
    return { label: 'Menunggu setuju', tone: 'warning' };
  }
  if (ticket.stage === 3) {
    return { label: 'Sedang diperbaiki', tone: 'info' };
  }
  if (ticket.stage === 2) {
    return { label: 'Teknisi ditugaskan', tone: 'info' };
  }
  if (ticket.stage === 1) {
    return { label: 'Sedang dicek', tone: 'warning' };
  }
  return { label: 'Baru masuk', tone: 'danger' };
}

export function getSafetyStageInfo(kind: 'sos' | 'observation', stage: number): {
  label: string;
  nextActionLabel: string | null;
  tone: 'ok' | 'warning' | 'info' | 'danger';
} {
  if (kind === 'sos') {
    const labels = [
      'Darurat diterima',
      'Petugas menuju lokasi',
      'Sedang ditangani',
      'Selesai',
    ];
    const nexts = [
      'Menuju lokasi',
      'Mulai tangani',
      'Tandai selesai',
      null,
    ];
    const tones: Array<'danger' | 'warning' | 'info' | 'ok'> = [
      'danger',
      'warning',
      'info',
      'ok',
    ];
    return {
      label: labels[stage] ?? 'Darurat diterima',
      nextActionLabel: nexts[stage] ?? null,
      tone: tones[stage] ?? 'danger',
    };
  }

  const labels = [
    'Laporan diterima',
    'Sedang dicek petugas',
    'Sedang ditindaklanjuti',
    'Selesai',
  ];
  const nexts = [
    'Cek laporan',
    'Tindak lanjuti',
    'Tandai selesai',
    null,
  ];
  const tones: Array<'warning' | 'info' | 'info' | 'ok'> = [
    'warning',
    'info',
    'info',
    'ok',
  ];
  return {
    label: labels[stage] ?? 'Laporan diterima',
    nextActionLabel: nexts[stage] ?? null,
    tone: tones[stage] ?? 'info',
  };
}

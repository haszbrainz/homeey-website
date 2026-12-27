import { CATEGORY_LABELS } from './constants';
import { formatDateTime, formatIDR } from './format';
import type { Ticket, TicketCategory } from './types';

function categoryText(category: TicketCategory | string): string {
  const label = CATEGORY_LABELS[category as TicketCategory] ?? category;
  return label.toLowerCase();
}

function formatDateLongId(iso: string | Date): string {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return 'hari ini';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

function remainingWarrantyMonths(warrantyEndIso: string | null | undefined): number {
  if (!warrantyEndIso) return 0;
  const end = new Date(warrantyEndIso);
  if (Number.isNaN(end.getTime())) return 0;
  const now = new Date();
  const months =
    (end.getFullYear() - now.getFullYear()) * 12 +
    (end.getMonth() - now.getMonth());
  return Math.max(0, months);
}

function computeRaporFromTickets(tickets: Ticket[]) {
  const pen = { atap: 0, dinding: 0, air: 0, listrik: 0 };
  const nowMs = Date.now();

  for (const t of tickets) {
    const base = t.severity === 'tinggi' ? 25 : t.severity === 'sedang' ? 10 : 3;
    let p = 0;
    if (!t.confirmed_at) {
      const ageDays = Math.max(0, (nowMs - new Date(t.created_at).getTime()) / 86400000);
      p = base * (1 + Math.min(ageDays, 30) / 60);
    } else {
      const doneDays = Math.max(0, (nowMs - new Date(t.confirmed_at).getTime()) / 86400000);
      p = doneDays <= 30 ? base * 0.2 : 0;
    }
    if (t.area in pen) {
      pen[t.area] += p;
    }
  }

  const atap = Math.round(Math.max(0, 100 - pen.atap));
  const dinding = Math.round(Math.max(0, 100 - pen.dinding));
  const air = Math.round(Math.max(0, 100 - pen.air));
  const listrik = Math.round(Math.max(0, 100 - pen.listrik));
  const total = Math.round(atap * 0.25 + dinding * 0.25 + air * 0.3 + listrik * 0.2);

  const bandNatural =
    total >= 85
      ? 'terawat dengan baik'
      : total >= 70
      ? 'perlu pengecekan ringan'
      : 'perlu segera diperhatikan';

  return { atap, dinding, air, listrik, total, bandNatural };
}

function ticketStageNatural(ticket: Ticket): string {
  if (ticket.confirmed_at) return 'sudah selesai dan Anda setujui';
  switch (ticket.stage) {
    case 0:
      return 'sudah kami terima dan menunggu pengecekan pengelola';
    case 1:
      return 'sedang dicek oleh pengelola kawasan';
    case 2:
      return 'sudah dijadwalkan ke teknisi';
    case 3:
      return 'sedang dalam proses perbaikan oleh teknisi';
    case 4:
      return 'sudah selesai dikerjakan dan menunggu persetujuan Anda';
    default:
      return 'sedang diproses oleh tim pengelola';
  }
}

export function buildResidentTicketMessage(params: {
  event:
    | 'ticket_created'
    | 'ticket_assigned'
    | 'ticket_started'
    | 'ticket_finished'
    | 'ticket_confirmed';
  residentName: string;
  estateName: string;
  ticket: Ticket;
  technicianName?: string;
}): string {
  const { event, residentName, estateName, ticket, technicianName } = params;
  const keluhan = categoryText(ticket.category);
  const lokasi = ticket.location.toLowerCase();
  const tech = technicianName || ticket.technician_name || 'teknisi kami';

  switch (event) {
    case 'ticket_created':
      return (
        `Halo ${residentName}, terima kasih sudah memberi kabar soal ${keluhan} di bagian ${lokasi} rumah Blok ${ticket.unit_code}.\n\n` +
        `Laporan Anda (nomor ${ticket.ticket_number}) sudah kami terima dan sedang dicek oleh tim Pengelola ${estateName}. Kami usahakan memberi kabar lanjutan maksimal dalam 24 jam ya.\n\n` +
        `Salam hangat,\nTim Pengelola ${estateName}`
      );

    case 'ticket_assigned':
      return (
        `Halo ${residentName}, ada kabar terbaru untuk laporan ${keluhan} di bagian ${lokasi} rumah Blok ${ticket.unit_code} (nomor ${ticket.ticket_number}).\n\n` +
        `Kami sudah menugaskan teknisi ${tech} untuk membantu menanganinya. Nanti akan kami kabari lagi begitu pengerjaan dimulai ya.\n\n` +
        `Salam hangat,\nTim Pengelola ${estateName}`
      );

    case 'ticket_started':
      return (
        `Halo ${residentName}, kami kabari bahwa teknisi ${tech} sudah mulai memperbaiki ${keluhan} di bagian ${lokasi} rumah Blok ${ticket.unit_code} (nomor ${ticket.ticket_number}).\n\n` +
        `Begitu pengerjaannya selesai, kami langsung kabari kembali ya.\n\n` +
        `Salam hangat,\nTim Pengelola ${estateName}`
      );

    case 'ticket_finished':
      return (
        `Halo ${residentName}, perbaikan ${keluhan} di bagian ${lokasi} rumah Blok ${ticket.unit_code} (nomor ${ticket.ticket_number}) sudah selesai dikerjakan oleh ${tech}.\n\n` +
        `Kalau sempat, silakan dicek dulu hasilnya di rumah ya. Jika sudah beres, Bapak/Ibu bisa langsung menekan tombol sudah sesuai di aplikasi Homeey. Kalau masih ada yang kurang pas, tinggal beri tahu lewat aplikasi supaya teknisi segera memperbaiki ulang.\n\n` +
        `Terima kasih banyak,\nTim Pengelola ${estateName}`
      );

    case 'ticket_confirmed':
      return (
        `Halo ${residentName}, terima kasih sudah memastikan perbaikan ${keluhan} di rumah Blok ${ticket.unit_code} (nomor ${ticket.ticket_number}) berjalan lancar.\n\n` +
        `Laporan Anda kini sudah kami tutup dan nilai kondisi rumah di aplikasi Homeey ikut diperbarui. Semoga rumahnya makin nyaman ditempati ya.\n\n` +
        `Salam hangat,\nTim Pengelola ${estateName}`
      );
  }
}

export function buildStaffTicketMessage(params: {
  event: 'ticket_created' | 'ticket_assigned' | 'ticket_reopened';
  recipientRole: 'pengelola' | 'teknisi';
  recipientName?: string;
  residentName?: string;
  ticket: Ticket;
  technicianName?: string;
}): string {
  const { event, recipientRole, recipientName, residentName, ticket, technicianName } =
    params;
  const keluhan = categoryText(ticket.category);
  const lokasi = ticket.location.toLowerCase();
  const tech = technicianName || ticket.technician_name || 'teknisi';

  if (event === 'ticket_created' && recipientRole === 'pengelola') {
    const pelapor = residentName ? `${residentName} di Blok ${ticket.unit_code}` : `warga Blok ${ticket.unit_code}`;
    return (
      `Halo tim Pengelola, ada laporan baru dari ${pelapor} soal ${keluhan} di bagian ${lokasi} (nomor ${ticket.ticket_number}).\n\n` +
      `Keluhannya "${ticket.description}". Mohon bantu dicek dan pilihkan teknisinya ya.`
    );
  }

  if (event === 'ticket_assigned' && recipientRole === 'teknisi') {
    const sapaan = recipientName ? `Halo ${recipientName}` : 'Halo rekan Teknisi';
    return (
      `${sapaan}, ada tugas perbaikan baru di rumah Blok ${ticket.unit_code} untuk masalah ${keluhan} di bagian ${lokasi} (nomor ${ticket.ticket_number}).\n\n` +
      `Keluhan penghuni "${ticket.description}". Silakan lihat rinciannya di aplikasi Homeey ya, terima kasih.`
    );
  }

  if (event === 'ticket_reopened' && recipientRole === 'teknisi') {
    const sapaan = recipientName ? `Halo ${recipientName}` : 'Halo rekan Teknisi';
    return (
      `${sapaan}, penghuni rumah Blok ${ticket.unit_code} mengabari bahwa perbaikan ${keluhan} di bagian ${lokasi} (nomor ${ticket.ticket_number}) masih ada kendala dan perlu dicek ulang.\n\n` +
      `Mohon dibantu tindak lanjuti kembali dan unggah foto hasil perbaikan terbarunya di aplikasi Homeey ya. Terima kasih.`
    );
  }

  return (
    `Halo tim Pengelola, laporan ${keluhan} di rumah Blok ${ticket.unit_code} (nomor ${ticket.ticket_number}) dibuka kembali oleh penghuni karena masih ada kendala. Mohon bantu pantau penanganannya bersama ${tech} ya.`
  );
}

export function buildSosMessage(params: {
  reportType: string;
  targetLocation: string;
  description?: string | null;
}): string {
  const note = params.description?.trim()
    ? ` Catatan dari warga "${params.description.trim()}".`
    : '';
  return (
    `Panggilan darurat dari warga Blok ${params.targetLocation} terkait ${params.reportType.toLowerCase()}.${note}\n\n` +
    `Mohon petugas segera menuju Blok ${params.targetLocation} secepatnya (target tiba maksimal 5 menit). Terima kasih.`
  );
}

export function buildHouseRecapMessage(params: {
  residentName: string;
  estateName: string;
  unitCode: string;
  warrantyEndDate?: string | null;
  tickets: Ticket[];
}): string {
  const { residentName, estateName, unitCode, warrantyEndDate, tickets } = params;
  const rapor = computeRaporFromTickets(tickets);
  const activeCount = tickets.filter((t) => !t.confirmed_at).length;
  const completed = tickets.filter((t) => Boolean(t.confirmed_at));
  const remainingMonths = remainingWarrantyMonths(warrantyEndDate);

  const warrantySentence = warrantyEndDate
    ? remainingMonths > 0
      ? `Masa garansi rumah Anda masih berlaku sekitar ${remainingMonths} bulan lagi sampai ${formatDateLongId(warrantyEndDate)}.`
      : `Masa garansi standar rumah tercatat berakhir pada ${formatDateLongId(warrantyEndDate)}.`
    : '';

  const reportSummary =
    activeCount > 0
      ? `Saat ini ada ${activeCount} laporan yang sedang ditangani dan ${completed.length} perbaikan yang sudah beres.`
      : completed.length > 0
      ? `Saat ini tidak ada keluhan aktif, dan sudah ada ${completed.length} perbaikan yang beres ditangani.`
      : 'Saat ini belum ada laporan perbaikan yang berjalan.';

  const latestDone = completed[0];
  const latestNote = latestDone
    ? ` Perbaikan terakhir adalah ${categoryText(latestDone.category)} di bagian ${latestDone.location.toLowerCase()} pada ${formatDateLongId(latestDone.confirmed_at ?? latestDone.created_at)}.`
    : '';

  return (
    `Halo ${residentName}, berikut kabar ringkas kondisi rumah Anda di Blok ${unitCode} ${estateName} per ${formatDateLongId(new Date())}.\n\n` +
    `Secara keseluruhan kondisi rumah Anda berada di skor ${rapor.total} dari 100 (${rapor.bandNatural}). Rinciannya, bagian atap ${rapor.atap}, dinding ${rapor.dinding}, saluran air ${rapor.air}, dan kelistrikan ${rapor.listrik}.\n\n` +
    `${warrantySentence ? `${warrantySentence} ` : ''}${reportSummary}${latestNote}\n\n` +
    `Kalau ada bagian rumah yang ingin dicek, langsung kabari saja lewat aplikasi Homeey ya.\n\n` +
    `Salam hangat,\nTim Pengelola ${estateName}`
  );
}

export function buildTicketRecapMessage(params: {
  residentName: string;
  estateName: string;
  ticket: Ticket;
}): string {
  const { residentName, estateName, ticket } = params;
  const keluhan = categoryText(ticket.category);
  const lokasi = ticket.location.toLowerCase();
  const statusText = ticketStageNatural(ticket);
  const techText = ticket.technician_name
    ? `ditangani oleh teknisi ${ticket.technician_name}`
    : 'belum dijadwalkan ke teknisi';
  const costText =
    ticket.total_cost > 0
      ? ` Total biaya material dan perbaikan yang tercatat sebesar ${formatIDR(ticket.total_cost)}.`
      : '';

  return (
    `Halo ${residentName}, ini kabar terbaru untuk laporan ${keluhan} di bagian ${lokasi} rumah Blok ${ticket.unit_code} (nomor ${ticket.ticket_number}).\n\n` +
    `Saat ini statusnya ${statusText} dan ${techText}. Laporan ini Anda kirim pada ${formatDateTime(ticket.created_at)} dengan keterangan "${ticket.description}".${costText}\n\n` +
    `Jika ada yang ingin ditanyakan atau dibantu lagi, silakan langsung kabari kami lewat aplikasi Homeey ya.\n\n` +
    `Salam hangat,\nTim Pengelola ${estateName}`
  );
}

/**
 * Membersihkan pesan fallback (jika recap dikirim tanpa entity_id/unit) agar tetap hangat
 * dan bebas gaya template bot.
 */
export function humanizeFallbackRecap(rawMessage: string, residentName: string): string {
  const cleaned = rawMessage
    .replace(/_Dikirim dari aplikasi Homeey_/gi, '')
    .replace(/\*+/g, '')
    .replace(/[—–]/g, ', ')
    .replace(/Laporan\s+#(\d+)/gi, 'Laporan nomor $1')
    .replace(/^\s*•\s*/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (cleaned.toLowerCase().startsWith('halo ')) {
    return cleaned;
  }

  return `Halo ${residentName}, berikut ringkasan informasi dari rumah Anda.\n\n${cleaned}\n\nSalam hangat,\nTim Pengelola Taman Lestari`;
}

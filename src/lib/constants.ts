import type { TicketCategory, TicketSeverity, UserRole, WebRole } from './types';

export const WEB_ROLES: WebRole[] = ['master', 'pengelola', 'developer'];

export function isWebRole(role: string): role is WebRole {
  return WEB_ROLES.includes(role as WebRole);
}

export const ROLE_LABELS: Record<UserRole, string> = {
  master: 'Admin Utama',
  pengelola: 'Pengelola',
  developer: 'Pengembang',
  penghuni: 'Penghuni',
  teknisi: 'Teknisi',
  keamanan: 'Keamanan',
};

export const ROLE_PLATFORM: Record<UserRole, 'Website' | 'Mobile'> = {
  master: 'Website',
  pengelola: 'Website',
  developer: 'Website',
  penghuni: 'Mobile',
  teknisi: 'Mobile',
  keamanan: 'Mobile',
};

export const ROLE_HOME_ROUTE: Record<WebRole, string> = {
  master: '/master',
  pengelola: '/pengelola',
  developer: '/developer',
};

export const TICKET_CATEGORIES: TicketCategory[] = [
  'kebocoran_air',
  'kerusakan_bangunan',
  'gangguan_listrik',
  'kelembapan_jamur',
  'drainase_genangan',
  'lainnya',
];

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
  kebocoran_air: 'Kebocoran Air',
  kerusakan_bangunan: 'Kerusakan Bangunan',
  gangguan_listrik: 'Gangguan Listrik',
  kelembapan_jamur: 'Kelembapan & Jamur',
  drainase_genangan: 'Drainase & Genangan',
  lainnya: 'Lainnya',
};

/**
 * Saran perbaikan spesifikasi untuk seluruh 6 kategori keluhan (termasuk 'lainnya').
 */
export const DEV_SPEC_RECOMMENDATIONS: Record<TicketCategory, string> = {
  kebocoran_air:
    'Periksa kembali detail talang, sambungan atap, dan pelapis kedap air area sanitasi sebelum serah-terima rumah.',
  kerusakan_bangunan:
    'Tinjau ulang mutu plesteran, rangka plafon, dan lapisan akhir dinding pada tahap penyelesaian bangunan.',
  gangguan_listrik:
    'Lakukan uji beban sekring (MCB), pembagian jalur daya, dan keamanan stop kontak sebelum serah-terima.',
  kelembapan_jamur:
    'Perkuat pelapis anti-lembap dinding luar, sambungan kusen jendela, serta sirkulasi udara ruangan.',
  drainase_genangan:
    'Pastikan kemiringan saluran pembuangan, lantai area basah, dan tekanan aliran air berjalan lancar.',
  lainnya:
    'Lakukan pemeriksaan menyeluruh pada komponen umum, engsel pintu/jendela, dan kerapian serah-terima.',
};

export const DONUT_PALETTE: string[] = [
  '#0F766E',
  '#14B8A6',
  '#5EEAD4',
  '#F59E0B',
  '#E86C52',
  '#64748B',
];

export const SEVERITY_LABELS: Record<TicketSeverity, string> = {
  tinggi: 'Tinggi',
  sedang: 'Sedang',
  rendah: 'Rendah',
};

// Selaras penuh dengan HomeeyConstants.ticketStageLabels di Mobile
export const TICKET_STAGE_LABELS: Record<number, string> = {
  0: 'Laporan diterima',
  1: 'Sedang dicek pengelola',
  2: 'Teknisi ditugaskan',
  3: 'Sedang diperbaiki',
  4: 'Menunggu persetujuan penghuni',
};

export const SOS_STAGE_LABELS: Record<number, string> = {
  0: 'Darurat diterima',
  1: 'Petugas menuju lokasi',
  2: 'Sedang ditangani',
  3: 'Selesai',
};

export const OBSERVATION_STAGE_LABELS: Record<number, string> = {
  0: 'Laporan diterima',
  1: 'Sedang dicek petugas',
  2: 'Sedang ditindaklanjuti',
  3: 'Selesai',
};

export const WA_EVENT_LABELS: Record<string, string> = {
  ticket_created: 'Laporan Masuk',
  ticket_assigned: 'Teknisi Ditugaskan',
  ticket_started: 'Perbaikan Dimulai',
  ticket_finished: 'Perbaikan Selesai',
  ticket_reopened: 'Laporan Dibuka Kembali',
  ticket_confirmed: 'Laporan Disetujui',
  sos_alert: 'Panggilan Darurat',
  house_recap: 'Rekap Kondisi Rumah',
  ticket_recap: 'Rekap Detail Laporan',
};

export const DEMO_WEB_ACCOUNTS = [
  {
    username: 'master',
    password: 'master123',
    name: 'Admin Utama',
    role: 'master' as WebRole,
    desc: 'Atur akun pengguna, pantau kawasan, dan pulihkan data contoh',
  },
  {
    username: 'pengelola',
    password: 'kelola123',
    name: 'Pengelola Taman Lestari',
    role: 'pengelola' as WebRole,
    desc: 'Pantau laporan warga, tugaskan teknisi, dan tanggapi darurat',
  },
  {
    username: 'developer',
    password: 'dev123',
    name: 'Tim Pengembang',
    role: 'developer' as WebRole,
    desc: 'Lihat ringkasan keluhan bangunan dan biaya perawatan kawasan',
  },
];

export const DEMO_MOBILE_USERNAMES = ['arif', 'dewi', 'budi', 'sari', 'satpam'];

export const HEATMAP_BLOCKS = ['A', 'B', 'C', 'D'] as const;
export const HEATMAP_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export function normalizeUsernameToEmail(input: string): {
  identifier: string;
  email: string;
} {
  const cleaned = input.trim().toLowerCase();
  if (cleaned.includes('@')) {
    const identifier = cleaned.split('@')[0] || cleaned;
    return { identifier, email: cleaned };
  }
  return {
    identifier: cleaned,
    email: `${cleaned}@homeey.app`,
  };
}

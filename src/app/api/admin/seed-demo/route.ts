import type { NextRequest } from 'next/server';
import { jsonWithCors, optionsCorsResponse } from '@/lib/cors';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { authenticateApiRequest } from '@/lib/supabase/auth-helper';
import type { HouseArea, TicketCategory, TicketSeverity, UserRole } from '@/lib/types';

interface DemoUserSeed {
  username: string;
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
  unit_code: string | null;
  phone_wa: string | null;
  resident_email?: string | null;
  resident_type?: 'pemilik' | 'penyewa';
  is_resident_profile_complete?: boolean;
  moved_in_at?: string | null;
}

const DEMO_USERS: DemoUserSeed[] = [
  {
    username: 'master',
    email: 'master@homeey.app',
    password: 'master123',
    full_name: 'Master Admin',
    role: 'master',
    unit_code: null,
    phone_wa: '6281200000000',
  },
  {
    username: 'pengelola',
    email: 'pengelola@homeey.app',
    password: 'kelola123',
    full_name: 'Pengelola Taman Lestari',
    role: 'pengelola',
    unit_code: null,
    phone_wa: '6281200000001',
  },
  {
    username: 'developer',
    email: 'developer@homeey.app',
    password: 'dev123',
    full_name: 'Tim Developer',
    role: 'developer',
    unit_code: null,
    phone_wa: '6281200000003',
  },
  {
    username: 'arif',
    email: 'arif@homeey.app',
    password: 'arif123',
    full_name: 'Arif Pratama',
    role: 'penghuni',
    unit_code: 'B-12',
    phone_wa: '6281200000012',
    resident_email: 'arif.pratama@example.com',
    resident_type: 'pemilik',
    is_resident_profile_complete: true,
    moved_in_at: '2025-11-20T09:00:00.000Z',
  },
  {
    username: 'dewi',
    email: 'dewi@homeey.app',
    password: 'dewi123',
    full_name: 'Dewi Lestari',
    role: 'penghuni',
    unit_code: 'A-03',
    phone_wa: '6281200000013',
    resident_email: 'dewi.lestari@example.com',
    resident_type: 'pemilik',
    is_resident_profile_complete: true,
    moved_in_at: '2025-11-22T09:00:00.000Z',
  },
  // 2 akun rumah permanen kosong untuk simulasi onboarding penghuni baru
  {
    username: 'rumah_a01',
    email: 'rumah_a01@homeey.app',
    password: 'homeey123',
    full_name: '',
    role: 'penghuni',
    unit_code: 'A-01',
    phone_wa: null,
    resident_email: null,
    resident_type: 'pemilik',
    is_resident_profile_complete: false,
    moved_in_at: null,
  },
  {
    username: 'rumah_a02',
    email: 'rumah_a02@homeey.app',
    password: 'homeey123',
    full_name: '',
    role: 'penghuni',
    unit_code: 'A-02',
    phone_wa: null,
    resident_email: null,
    resident_type: 'pemilik',
    is_resident_profile_complete: false,
    moved_in_at: null,
  },
  {
    username: 'budi',
    email: 'budi@homeey.app',
    password: 'budi123',
    full_name: 'Budi Santoso',
    role: 'teknisi',
    unit_code: null,
    phone_wa: '6281200000021',
  },
  {
    username: 'sari',
    email: 'sari@homeey.app',
    password: 'sari123',
    full_name: 'Sari Wulandari',
    role: 'teknisi',
    unit_code: null,
    phone_wa: '6281200000022',
  },
  {
    username: 'satpam',
    email: 'satpam@homeey.app',
    password: 'satpam123',
    full_name: 'Pak Yanto',
    role: 'keamanan',
    unit_code: null,
    phone_wa: '6281200000002',
  },
];

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function minsAgo(mins: number): string {
  return new Date(Date.now() - mins * 60 * 1000).toISOString();
}

export async function OPTIONS() {
  return optionsCorsResponse();
}

export async function POST(request: NextRequest) {
  try {
    const expectedSecret = process.env.DEMO_SEED_SECRET || 'homeey-lomba-2026';
    const providedSecret = request.headers.get('x-seed-secret');
    let authorizedBy = 'seed-secret';
    let masterId: string | null = null;

    if (!providedSecret || providedSecret !== expectedSecret) {
      const caller = await authenticateApiRequest(request);
      if (!caller || caller.profile.role !== 'master' || !caller.profile.is_active) {
        return jsonWithCors(
          {
            ok: false,
            error:
              'Unauthorized. Sertakan header x-seed-secret yang benar atau login sebagai Master Admin.',
          },
          401
        );
      }
      authorizedBy = `${caller.profile.full_name} (master)`;
      masterId = caller.profile.id;
    }

    const admin = createAdminSupabaseClient();

    // 1. Pastikan estate Taman Lestari, 48 unit, dan pengumuman kawasan tersedia
    const { data: existingEstate } = await admin
      .from('estates')
      .select('id')
      .eq('code', 'taman-lestari')
      .maybeSingle();

    let estateId = existingEstate?.id as string | undefined;
    if (!estateId) {
      const { data: createdEstate, error: estateErr } = await admin
        .from('estates')
        .insert({
          code: 'taman-lestari',
          name: 'Taman Lestari',
          handover_units_count: 40,
          manager_phone: '6281200000001',
          security_phone: '6281200000002',
          next_inspection_date: '2026-12-10',
        })
        .select('id')
        .single();

      if (estateErr || !createdEstate) {
        throw new Error(`Gagal membuat kawasan Taman Lestari: ${estateErr?.message}`);
      }
      estateId = createdEstate.id as string;
    }

    const resolvedEstateId: string = estateId;

    // Pastikan 48 unit A-01..D-12 ada
    const unitRows: Array<{
      estate_id: string;
      unit_code: string;
      block: string;
      unit_number: number;
    }> = [];
    for (const block of ['A', 'B', 'C', 'D']) {
      for (let num = 1; num <= 12; num += 1) {
        unitRows.push({
          estate_id: resolvedEstateId,
          unit_code: `${block}-${String(num).padStart(2, '0')}`,
          block,
          unit_number: num,
        });
      }
    }
    await admin.from('units').upsert(unitRows, { onConflict: 'estate_id,unit_code' });

    // 2. Sinkronkan 8 akun demo ke Supabase Auth + public.profiles
    const { data: listedUsers, error: listErr } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    if (listErr) {
      throw new Error(`Gagal membaca daftar user Auth: ${listErr.message}`);
    }

    const emailToAuthId = new Map<string, string>();
    for (const user of listedUsers.users) {
      if (user.email) {
        emailToAuthId.set(user.email.toLowerCase(), user.id);
      }
    }

    const userIdByUsername = new Map<string, string>();

    for (const demo of DEMO_USERS) {
      let uid = emailToAuthId.get(demo.email.toLowerCase());
      if (!uid) {
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email: demo.email,
          password: demo.password,
          email_confirm: true,
          user_metadata: {
            username: demo.username,
            full_name: demo.full_name,
            role: demo.role,
          },
        });
        if (createErr || !created.user) {
          throw new Error(`Gagal membuat akun ${demo.username}: ${createErr?.message}`);
        }
        uid = created.user.id;
      } else {
        await admin.auth.admin.updateUserById(uid, {
          password: demo.password,
          email_confirm: true,
        });
      }

      userIdByUsername.set(demo.username, uid);

      const { error: profErr } = await admin.from('profiles').upsert(
        {
          id: uid,
          estate_id: estateId,
          username: demo.username,
          full_name: demo.full_name,
          role: demo.role,
          unit_code: demo.unit_code,
          phone_wa: demo.phone_wa,
          resident_email: demo.resident_email ?? null,
          resident_type: demo.resident_type ?? 'pemilik',
          is_resident_profile_complete:
            demo.role === 'penghuni'
              ? Boolean(demo.is_resident_profile_complete)
              : false,
          moved_in_at: demo.moved_in_at ?? null,
          is_active: true,
          consent_sensor: false,
          consent_developer_tech: true,
          consent_wa: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (profErr) {
        throw new Error(`Gagal sinkron profil ${demo.username}: ${profErr.message}`);
      }
    }

    const arifId = userIdByUsername.get('arif')!;
    const dewiId = userIdByUsername.get('dewi')!;
    const budiId = userIdByUsername.get('budi')!;
    const sariId = userIdByUsername.get('sari')!;
    const satpamId = userIdByUsername.get('satpam')!;
    const pengelolaId = userIdByUsername.get('pengelola')!;
    const masterUid = masterId ?? userIdByUsername.get('master')!;

    // 3. Bersihkan data transaksional lama (idempotent reset)
    await admin.from('tickets').delete().eq('estate_id', estateId);
    await admin.from('safety_reports').delete().eq('estate_id', estateId);
    await admin.from('maintenance_checklists').delete().eq('estate_id', estateId);
    await admin.from('whatsapp_logs').delete().eq('estate_id', estateId);
    await admin.from('audit_logs').delete().eq('estate_id', estateId);
    await admin.from('unit_occupant_history').delete().eq('estate_id', estateId);
    await admin.from('login_attempts').delete().neq('identifier', '__never__');

    // Seed riwayat penghuni awal untuk rumah berjalan (B-12 & A-03)
    await admin.from('unit_occupant_history').insert([
      {
        estate_id: estateId,
        profile_id: arifId,
        unit_code: 'B-12',
        occupant_name: 'Arif Pratama',
        resident_type: 'pemilik',
        contact_email: 'arif.pratama@example.com',
        contact_phone: '6281200000012',
        started_at: '2025-11-20T09:00:00.000Z',
        ended_at: null,
        handover_note: 'Penghuni awal',
      },
      {
        estate_id: estateId,
        profile_id: dewiId,
        unit_code: 'A-03',
        occupant_name: 'Dewi Lestari',
        resident_type: 'pemilik',
        contact_email: 'dewi.lestari@example.com',
        contact_phone: '6281200000013',
        started_at: '2025-11-22T09:00:00.000Z',
        ended_at: null,
        handover_note: 'Penghuni awal',
      },
    ]);

    // 4. Seed 9 tiket awal (dengan perbaikan Bug #1 & #3: #2790 -> kebocoran_air, #2735 -> gangguan_listrik, #2701 & #2811 -> area atap)
    interface TicketSeedSpec {
      ticket_number: number;
      unit_code: string;
      reporter_id: string | null;
      technician_id: string | null;
      technician_name: string;
      category: TicketCategory;
      area: HouseArea;
      location: string;
      description: string;
      severity: TicketSeverity;
      stage: number;
      checklist_atap: boolean;
      checklist_air: boolean;
      checklist_listrik: boolean;
      created_at: string;
      responded_at: string | null;
      finished_at: string | null;
      confirmed_at: string | null;
      materials: Array<{ item_name: string; amount: number }>;
      logs: Array<{ stage: number; label: string; actor_name: string; created_at: string }>;
    }

    const ticketSeeds: TicketSeedSpec[] = [
      // #2701 — Area ATAP (Selesai)
      {
        ticket_number: 2701,
        unit_code: 'B-12',
        reporter_id: arifId,
        technician_id: budiId,
        technician_name: 'Budi Santoso',
        category: 'kebocoran_air',
        area: 'atap',
        location: 'Atap / Plafon',
        description: 'Rembesan air hujan pada sambungan talang atap di atas kamar utama.',
        severity: 'tinggi',
        stage: 4,
        checklist_atap: true,
        checklist_air: true,
        checklist_listrik: true,
        created_at: hoursAgo(260),
        responded_at: hoursAgo(254),
        finished_at: hoursAgo(218),
        confirmed_at: hoursAgo(210),
        materials: [
          { item_name: 'Sealant waterproofing talang', amount: 185000 },
          { item_name: 'Genteng nok pengganti', amount: 140000 },
        ],
        logs: [
          { stage: 0, label: 'Laporan diterima', actor_name: 'Arif Pratama', created_at: hoursAgo(260) },
          { stage: 1, label: 'Dalam triase', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(257) },
          { stage: 2, label: 'Ditugaskan ke teknisi', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(254) },
          { stage: 3, label: 'Pengerjaan dimulai', actor_name: 'Budi Santoso', created_at: hoursAgo(236) },
          { stage: 4, label: 'Pekerjaan selesai', actor_name: 'Budi Santoso', created_at: hoursAgo(218) },
          { stage: 4, label: 'Dikonfirmasi penghuni', actor_name: 'Arif Pratama', created_at: hoursAgo(210) },
        ],
      },
      // #2735 — Gangguan Listrik (Perbaikan Bug #3, Selesai)
      {
        ticket_number: 2735,
        unit_code: 'A-03',
        reporter_id: dewiId,
        technician_id: sariId,
        technician_name: 'Sari Wulandari',
        category: 'gangguan_listrik',
        area: 'listrik',
        location: 'Ruang Tamu',
        description: 'Listrik sering turun saat AC ruang tamu dan dispenser dinyalakan bersamaan.',
        severity: 'tinggi',
        stage: 4,
        checklist_atap: true,
        checklist_air: true,
        checklist_listrik: true,
        created_at: hoursAgo(215),
        responded_at: hoursAgo(209),
        finished_at: hoursAgo(176),
        confirmed_at: hoursAgo(170),
        materials: [
          { item_name: 'MCB Schneider 16A', amount: 165000 },
          { item_name: 'Kabel NYM & terminal box', amount: 95000 },
        ],
        logs: [
          { stage: 0, label: 'Laporan diterima', actor_name: 'Dewi Lestari', created_at: hoursAgo(215) },
          { stage: 2, label: 'Ditugaskan ke teknisi', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(209) },
          { stage: 3, label: 'Pengerjaan dimulai', actor_name: 'Sari Wulandari', created_at: hoursAgo(190) },
          { stage: 4, label: 'Pekerjaan selesai', actor_name: 'Sari Wulandari', created_at: hoursAgo(176) },
          { stage: 4, label: 'Dikonfirmasi penghuni', actor_name: 'Dewi Lestari', created_at: hoursAgo(170) },
        ],
      },
      // #2762 — Drainase & Genangan (Selesai)
      {
        ticket_number: 2762,
        unit_code: 'C-05',
        reporter_id: null,
        technician_id: budiId,
        technician_name: 'Budi Santoso',
        category: 'drainase_genangan',
        area: 'air',
        location: 'Halaman',
        description: 'Saluran pembuangan halaman belakang menggenang setelah hujan deras.',
        severity: 'sedang',
        stage: 4,
        checklist_atap: true,
        checklist_air: true,
        checklist_listrik: true,
        created_at: hoursAgo(168),
        responded_at: hoursAgo(156),
        finished_at: hoursAgo(132),
        confirmed_at: hoursAgo(124),
        materials: [
          { item_name: 'Pipa PVC 3 inch & elbow', amount: 130000 },
          { item_name: 'Semen instan perataan saluran', amount: 85000 },
        ],
        logs: [
          { stage: 0, label: 'Laporan diterima', actor_name: 'Penghuni C-05', created_at: hoursAgo(168) },
          { stage: 2, label: 'Ditugaskan ke teknisi', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(156) },
          { stage: 4, label: 'Dikonfirmasi penghuni', actor_name: 'Penghuni C-05', created_at: hoursAgo(124) },
        ],
      },
      // #2790 — Kebocoran Air (Perbaikan Bug #3: Pipa bocor -> kebocoran_air, Selesai, pasangan repeat B-12 kebocoran_air)
      {
        ticket_number: 2790,
        unit_code: 'B-12',
        reporter_id: arifId,
        technician_id: budiId,
        technician_name: 'Budi Santoso',
        category: 'kebocoran_air',
        area: 'air',
        location: 'Dapur',
        description: 'Pipa bocor di bawah wastafel dapur menyebabkan genangan di kabinet.',
        severity: 'tinggi',
        stage: 4,
        checklist_atap: true,
        checklist_air: true,
        checklist_listrik: true,
        created_at: hoursAgo(120),
        responded_at: hoursAgo(113),
        finished_at: hoursAgo(92),
        confirmed_at: hoursAgo(86),
        materials: [
          { item_name: 'Pipa fleksibel & sifon wastafel', amount: 115000 },
          { item_name: 'Seal tape & lem pipa', amount: 35000 },
        ],
        logs: [
          { stage: 0, label: 'Laporan diterima', actor_name: 'Arif Pratama', created_at: hoursAgo(120) },
          { stage: 2, label: 'Ditugaskan ke teknisi', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(113) },
          { stage: 4, label: 'Pekerjaan selesai', actor_name: 'Budi Santoso', created_at: hoursAgo(92) },
          { stage: 4, label: 'Dikonfirmasi penghuni', actor_name: 'Arif Pratama', created_at: hoursAgo(86) },
        ],
      },
      // #2811 — Area ATAP (Kerusakan Bangunan di Atap / Plafon, Stage 4 Menunggu Konfirmasi Arif!)
      {
        ticket_number: 2811,
        unit_code: 'B-12',
        reporter_id: arifId,
        technician_id: budiId,
        technician_name: 'Budi Santoso',
        category: 'kerusakan_bangunan',
        area: 'atap',
        location: 'Atap / Plafon',
        description: 'Plafon gypsum sudut ruang keluarga mulai retak rambut dan sedikit melendut.',
        severity: 'sedang',
        stage: 4,
        checklist_atap: true,
        checklist_air: true,
        checklist_listrik: true,
        created_at: hoursAgo(74),
        responded_at: hoursAgo(66),
        finished_at: hoursAgo(10),
        confirmed_at: null,
        materials: [
          { item_name: 'Papan gypsum & compound finishing', amount: 210000 },
          { item_name: 'Cat plafon putih 2.5L', amount: 115000 },
        ],
        logs: [
          { stage: 0, label: 'Laporan diterima', actor_name: 'Arif Pratama', created_at: hoursAgo(74) },
          { stage: 1, label: 'Dalam triase', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(70) },
          { stage: 2, label: 'Ditugaskan ke teknisi', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(66) },
          { stage: 3, label: 'Pengerjaan dimulai', actor_name: 'Budi Santoso', created_at: hoursAgo(22) },
          { stage: 4, label: 'Pekerjaan selesai', actor_name: 'Budi Santoso', created_at: hoursAgo(10) },
        ],
      },
      // #2824 — Kelembapan & Jamur (Stage 2 Ditugaskan ke Sari — siap dikerjakan Teknisi Mobile!)
      {
        ticket_number: 2824,
        unit_code: 'A-03',
        reporter_id: dewiId,
        technician_id: sariId,
        technician_name: 'Sari Wulandari',
        category: 'kelembapan_jamur',
        area: 'dinding',
        location: 'Kamar Tidur',
        description: 'Dinding kamar tidur sisi timur berjamur dan cat mulai mengelupas.',
        severity: 'sedang',
        stage: 2,
        checklist_atap: false,
        checklist_air: false,
        checklist_listrik: false,
        created_at: hoursAgo(44),
        responded_at: hoursAgo(35),
        finished_at: null,
        confirmed_at: null,
        materials: [],
        logs: [
          { stage: 0, label: 'Laporan diterima', actor_name: 'Dewi Lestari', created_at: hoursAgo(44) },
          { stage: 1, label: 'Dalam triase', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(40) },
          { stage: 2, label: 'Ditugaskan ke teknisi', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(35) },
        ],
      },
      // #2838 — Kebocoran Air (Stage 1 Dalam Triase — LEWAT SLA > 24 jam agar alert SLA Pengelola terlihat!)
      {
        ticket_number: 2838,
        unit_code: 'D-08',
        reporter_id: null,
        technician_id: null,
        technician_name: '',
        category: 'kebocoran_air',
        area: 'air',
        location: 'Kamar Mandi',
        description: 'Keran shower kamar mandi utama menetes terus meski sudah ditutup rapat.',
        severity: 'tinggi',
        stage: 1,
        checklist_atap: false,
        checklist_air: false,
        checklist_listrik: false,
        created_at: hoursAgo(30),
        responded_at: null,
        finished_at: null,
        confirmed_at: null,
        materials: [],
        logs: [
          { stage: 0, label: 'Laporan diterima', actor_name: 'Penghuni D-08', created_at: hoursAgo(30) },
          { stage: 1, label: 'Dalam triase', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(26) },
        ],
      },
      // #2845 — Lainnya (Stage 2 Ditugaskan ke Budi — memastikan semua 6 kategori muncul di chart!)
      {
        ticket_number: 2845,
        unit_code: 'C-05',
        reporter_id: null,
        technician_id: budiId,
        technician_name: 'Budi Santoso',
        category: 'lainnya',
        area: 'dinding',
        location: 'Ruang Tamu',
        description: 'Engsel pintu utama berbunyi keras dan kunci slot atas seret saat dikunci.',
        severity: 'rendah',
        stage: 2,
        checklist_atap: false,
        checklist_air: false,
        checklist_listrik: false,
        created_at: hoursAgo(16),
        responded_at: hoursAgo(11),
        finished_at: null,
        confirmed_at: null,
        materials: [],
        logs: [
          { stage: 0, label: 'Laporan diterima', actor_name: 'Penghuni C-05', created_at: hoursAgo(16) },
          { stage: 1, label: 'Dalam triase', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(14) },
          { stage: 2, label: 'Ditugaskan ke teknisi', actor_name: 'Pengelola Taman Lestari', created_at: hoursAgo(11) },
        ],
      },
      // #2847 — Gangguan Listrik (Stage 0 Laporan Baru — siap di-Triase & Assign Pengelola di demo!)
      {
        ticket_number: 2847,
        unit_code: 'B-12',
        reporter_id: arifId,
        technician_id: null,
        technician_name: '',
        category: 'gangguan_listrik',
        area: 'listrik',
        location: 'Dapur',
        description: 'Stop kontak meja dapur tidak mengalirkan arus dan sempat hangat.',
        severity: 'tinggi',
        stage: 0,
        checklist_atap: false,
        checklist_air: false,
        checklist_listrik: false,
        created_at: hoursAgo(4),
        responded_at: null,
        finished_at: null,
        confirmed_at: null,
        materials: [],
        logs: [
          { stage: 0, label: 'Laporan diterima', actor_name: 'Arif Pratama', created_at: hoursAgo(4) },
        ],
      },
    ];

    for (const spec of ticketSeeds) {
      const { data: insertedTicket, error: tErr } = await admin
        .from('tickets')
        .insert({
          ticket_number: spec.ticket_number,
          estate_id: estateId,
          unit_code: spec.unit_code,
          reporter_id: spec.reporter_id,
          technician_id: spec.technician_id,
          technician_name: spec.technician_name,
          category: spec.category,
          area: spec.area,
          location: spec.location,
          description: spec.description,
          severity: spec.severity,
          stage: spec.stage,
          checklist_atap: spec.checklist_atap,
          checklist_air: spec.checklist_air,
          checklist_listrik: spec.checklist_listrik,
          created_at: spec.created_at,
          responded_at: spec.responded_at,
          finished_at: spec.finished_at,
          confirmed_at: spec.confirmed_at,
        })
        .select('id')
        .single();

      if (tErr || !insertedTicket) {
        throw new Error(`Gagal seed tiket #${spec.ticket_number}: ${tErr?.message}`);
      }

      if (spec.logs.length > 0) {
        await admin.from('ticket_logs').insert(
          spec.logs.map((l) => ({
            ticket_id: insertedTicket.id,
            stage: l.stage,
            label: l.label,
            actor_name: l.actor_name,
            created_at: l.created_at,
          }))
        );
      }

      if (spec.materials.length > 0) {
        await admin.from('ticket_materials').insert(
          spec.materials.map((m) => ({
            ticket_id: insertedTicket.id,
            item_name: m.item_name,
            amount: m.amount,
          }))
        );
      }
    }

    // 5. Seed 2 laporan keselamatan awal (#E901 pengamatan anonim aktif, #E902 SOS selesai dgn respons 3 mnt)
    const { data: rep901, error: s1Err } = await admin
      .from('safety_reports')
      .insert({
        report_number: 901,
        estate_id: estateId,
        kind: 'observation',
        report_type: 'Pintu atau pagar terbuka tidak wajar',
        reporter_id: dewiId,
        reporter_unit: 'A-03',
        target_location: 'Area umum kawasan',
        description:
          'Pintu gerbang pejalan kaki sisi timur Blok C terbuka lebar tanpa petugas sejak sore.',
        is_anonymous: true,
        priority: 'Normal',
        stage: 1,
        handler_id: satpamId,
        handler_name: 'Pak Yanto',
        responded_at: minsAgo(42),
        created_at: minsAgo(55),
      })
      .select('id')
      .single();

    if (s1Err || !rep901) {
      throw new Error(`Gagal seed laporan keselamatan #901: ${s1Err?.message}`);
    }

    await admin.from('safety_logs').insert([
      {
        report_id: rep901.id,
        stage: 0,
        label: 'Laporan diterima',
        actor_name: 'Anonim',
        created_at: minsAgo(55),
      },
      {
        report_id: rep901.id,
        stage: 1,
        label: 'Sedang diverifikasi',
        actor_name: 'Pak Yanto',
        created_at: minsAgo(42),
      },
    ]);

    const { data: rep902, error: s2Err } = await admin
      .from('safety_reports')
      .insert({
        report_number: 902,
        estate_id: estateId,
        kind: 'sos',
        report_type: 'Korsleting / gas bocor',
        reporter_id: arifId,
        reporter_unit: 'B-12',
        target_location: 'B-12',
        description: 'Tercium bau gas di area dapur belakang, regulator sudah dicabut.',
        is_anonymous: false,
        priority: 'Kritis',
        stage: 3,
        handler_id: satpamId,
        handler_name: 'Pak Yanto',
        created_at: hoursAgo(18),
        responded_at: hoursAgo(17.95), // 3 menit respons!
        resolved_at: hoursAgo(17.6),
      })
      .select('id')
      .single();

    if (s2Err || !rep902) {
      throw new Error(`Gagal seed laporan keselamatan #902: ${s2Err?.message}`);
    }

    await admin.from('safety_logs').insert([
      {
        report_id: rep902.id,
        stage: 0,
        label: 'Darurat diterima',
        actor_name: 'Arif Pratama',
        created_at: hoursAgo(18),
      },
      {
        report_id: rep902.id,
        stage: 1,
        label: 'Petugas menuju lokasi',
        actor_name: 'Pak Yanto',
        created_at: hoursAgo(17.95),
      },
      {
        report_id: rep902.id,
        stage: 2,
        label: 'Sedang ditangani',
        actor_name: 'Pak Yanto',
        created_at: hoursAgo(17.8),
      },
      {
        report_id: rep902.id,
        stage: 3,
        label: 'Selesai',
        actor_name: 'Pak Yanto',
        created_at: hoursAgo(17.6),
      },
    ]);

    // 6. Seed log awal audit & WhatsApp agar tab Log akses & WA terisi rapi
    await admin.from('audit_logs').insert([
      {
        estate_id: estateId,
        actor_id: pengelolaId,
        actor_label: 'Pengelola Taman Lestari (pengelola)',
        action: 'Laporan 2845 ditugaskan ke Budi Santoso',
        created_at: hoursAgo(11),
      },
      {
        estate_id: estateId,
        actor_id: null,
        actor_label: 'Anonim',
        action: 'Laporan warga dikirim (E901)',
        created_at: minsAgo(55),
      },
      {
        estate_id: estateId,
        actor_id: masterUid,
        actor_label: authorizedBy,
        action: 'Data contoh Homeey berhasil dipulihkan',
        created_at: new Date().toISOString(),
      },
    ]);

    await admin.from('whatsapp_logs').insert([
      {
        estate_id: estateId,
        event_type: 'ticket_assigned',
        recipient_phone: '6281200000013',
        recipient_role: 'penghuni',
        provider: process.env.WA_PROVIDER || 'mock',
        message_body:
          'Halo Dewi Lestari, ada kabar terbaru untuk laporan kelembapan & jamur di bagian kamar tidur rumah Blok A-03 (nomor 2824). Kami sudah menugaskan teknisi Sari Wulandari untuk membantu menanganinya.',
        status: 'mocked',
        provider_response: { seeded: true },
        created_at: hoursAgo(35),
      },
      {
        estate_id: estateId,
        event_type: 'sos_alert',
        recipient_phone: '6281200000002',
        recipient_role: 'keamanan',
        provider: process.env.WA_PROVIDER || 'mock',
        message_body:
          'Panggilan darurat dari warga Blok B-12 terkait korsleting atau gas bocor. Mohon petugas segera menuju Blok B-12 secepatnya (target tiba maksimal 5 menit).',
        status: 'mocked',
        provider_response: { seeded: true },
        created_at: hoursAgo(18),
      },
    ]);

    return jsonWithCors({
      ok: true,
      seeded_users: DEMO_USERS.length,
      seeded_tickets: ticketSeeds.length,
      seeded_safety: 2,
    });
  } catch (error) {
    console.error('[POST /api/admin/seed-demo]', error);
    return jsonWithCors(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat seed data demo.',
      },
      500
    );
  }
}

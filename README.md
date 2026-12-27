# Homeey Website — Portal Pengelolaan Hunian & Server API

Portal Website multi-peran dan lapisan Server API untuk ekosistem **Homeey** (kawasan studi kasus **Taman Lestari**). Terhubung langsung dengan basis data **Supabase** (*PostgreSQL, Auth, RLS, Storage, Realtime*) serta melayani endpoint notifikasi WhatsApp bagi aplikasi **Homeey Mobile (Flutter)**.

---

## Ringkasan Fitur

| Peran / Modul | Rute | Kemampuan Utama |
|---|---|---|
| **Autentikasi & RBAC** | `/login`, `/akses-ditolak` | Login username/email, proteksi *brute-force lockout* di server (`check_or_record_login`), isolasi platform Web vs Mobile, mode **Terang** & **Gelap**. |
| **Pengelola Kawasan** | `/pengelola` | KPI operasional real-time, ketepatan respons 24 jam, grafik tren 14 hari, sebaran laporan 48 rumah (`A-01` s.d. `D-12`), pemantauan **Hunian & Rumah Kosong** beserta riwayat penghuni, pengecekan & penugasan teknisi (+ kabar WhatsApp otomatis), tanggap darurat real-time, ekspor CSV, dan riwayat WA. |
| **Pengembang (*Zero-PII*)** | `/developer` | Analitik mutu pasca-serah-terima **tanpa identitas warga** (membaca 3 SQL View agregat saja): 40 rumah serah-terima, sebaran 6 jenis keluhan, biaya perawatan per rumah, saran spesifikasi otomatis, dan ringkasan keamanan kawasan. |
| **Admin Utama** | `/master`, `/impersonate` | Kelola status aktif/nonaktif akun lintas Web & Mobile, buat akun rumah permanen (satuan atau massal) & pantau rumah kosong, pratinjau tampilan peran lain secara teraudit (*impersonation*), pantau darurat (anonimitas pelapor tetap terjaga), riwayat aktivitas & WA (+ ekspor CSV), dan pemulihan data contoh. |
| **Server API Routes** | `/api/*` | WhatsApp multi-provider adapter (`fonnte`, `meta_cloud`, `waha`, `mock`), aksi admin terotorisasi, dan seeder demo idempotent — seluruhnya dilengkapi CORS untuk klien Flutter Mobile. |

---

## Arsitektur & Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript (Strict Mode)
- **Styling & Tipografi:** Tailwind CSS 3, sistem desain *stroke-free* tonal (`DESIGN.md`), font **Plus Jakarta Sans** (*self-hosted*), ikon **Lucide**
- **Backend & Realtime:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`) dengan PostgreSQL RLS & Realtime WebSocket
- **Visualisasi & Validasi:** Recharts, Zod

---

## Struktur Direktori

```text
.
├── .github/
│   ├── workflows/ci.yml            # CI: typecheck, lint, production build
│   └── PULL_REQUEST_TEMPLATE.md
├── public/
│   └── images/                     # Aset visual lokal
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── admin/seed-demo/             # POST seeder & reset data contoh idempotent
│   │   │   ├── house-accounts/manage/       # POST atur sandi awal & kosongkan akun rumah
│   │   │   ├── master/
│   │   │   │   ├── impersonate/             # POST mode pengawas teraudit
│   │   │   │   ├── provision-house-accounts/# POST buat akun rumah permanen kosong
│   │   │   │   └── toggle-account/          # POST aktif/nonaktifkan akun
│   │   │   └── whatsapp/notify/    # POST adapter WhatsApp + rekap Mobile
│   │   ├── akses-ditolak/
│   │   ├── developer/
│   │   ├── impersonate/
│   │   ├── login/
│   │   ├── master/
│   │   ├── pengelola/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── charts/                 # Area 14 hari, SLA ring, heatmap 48 rumah, donut & bar
│   │   ├── portals/                # Pengelola, Developer, Master, MobileActorPreview
│   │   └── shared/                 # Panel darurat & riwayat/WA (+ ekspor CSV)
│   ├── lib/
│   │   ├── supabase/               # Browser, SSR server, service-role admin, JWT auth helper
│   │   ├── csv.ts                  # Helper ekspor CSV UTF-8 BOM
│   │   ├── whatsapp.ts             # Multi-provider adapter (fonnte, meta_cloud, waha, mock)
│   │   └── whatsapp-messages.ts    # Format pesan WA natural untuk 9 skenario
│   └── middleware.ts               # Refresh sesi SSR & proteksi rute
├── DESIGN.md                       # Spesifikasi sistem desain & UX writing Website
├── vercel.json                     # Konfigurasi deployment Vercel (region sin1)
└── .env.example                    # Template variabel lingkungan
```

---

## Konfigurasi Environment

Salin `.env.example` menjadi `.env.local` (untuk lokal) atau masukkan seluruh variabel berikut pada **Vercel Project Settings → Environment Variables**:

| Variabel | Wajib | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | URL project Supabase (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ya | Public `anon` key Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya | Server-only `service_role` key (**jangan** pernah terekspos ke klien) |
| `WA_PROVIDER` | Ya | Pilihan: `fonnte`, `meta_cloud`, `waha`, atau `mock` |
| `FONNTE_TOKEN` | Jika `fonnte` | Device token dari dashboard Fonnte |
| `META_WA_PHONE_NUMBER_ID` | Jika `meta_cloud` | Phone Number ID Meta Cloud API |
| `META_WA_ACCESS_TOKEN` | Jika `meta_cloud` | Access Token Meta Cloud API |
| `DEMO_SEED_SECRET` | Opsional | Header rahasia `x-seed-secret` untuk `POST /api/admin/seed-demo` |

---

## Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env.local
# Lengkapi nilai di .env.local
npm run dev
```

Buka `http://localhost:3000/login`.

### Perintah Kualitas Kode

```bash
npm run typecheck   # Validasi TypeScript strict
npm run lint        # Validasi ESLint Next.js
npm run build       # Verifikasi build produksi
```

---

## Kontrak Endpoint Server API

| Endpoint | Autentikasi | Fungsi |
|---|---|---|
| `POST /api/whatsapp/notify` | Bearer JWT / Cookie | Kirim notifikasi otomatis (`ticket_*`, `sos_alert`) & rekap Mobile (`house_recap`, `ticket_recap`), patuh terhadap `consent_wa`, dan catat ke `whatsapp_logs`. |
| `POST /api/house-accounts/manage` | JWT `master` / `pengelola` | Mengatur sandi awal sementara untuk rumah kosong & mengosongkan akun rumah saat serah terima/jual beli (mengarsipkan penghuni lama + buat sandi baru). |
| `POST /api/master/provision-house-accounts` | JWT `master` | Membuat akun rumah permanen kosong (`rumah_a01`, dst.) tanpa mengubah akun berjalan. |
| `POST /api/master/toggle-account` | JWT `master` | Mengaktifkan atau menonaktifkan akun non-master dan menulis `audit_logs`. |
| `POST /api/master/impersonate` | JWT `master` | Memulai sesi pratinjau peran lain secara teraudit. |
| `POST /api/admin/seed-demo` | `x-seed-secret` atau JWT `master` | Menyinkronkan 10 akun contoh (termasuk 2 akun rumah kosong), 9 laporan awal, dan 2 laporan keamanan secara idempotent. |

---

## Deployment ke Vercel

1. Import repository ini di [Vercel](https://vercel.com/new) (framework terdeteksi otomatis sebagai **Next.js** dengan region `sin1` dari `vercel.json`).
2. Tambahkan seluruh environment variables dari tabel di atas pada pengaturan proyek Vercel.
3. Deploy — setelah URL produksi aktif (mis. `https://homeey-web.vercel.app`), perbarui `WEB_API_BASE_URL` di aplikasi **Homeey Mobile** ke URL tersebut agar fitur WhatsApp di HP fisik langsung tersambung.

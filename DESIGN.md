---
version: "1.0"
name: "Homeey Web — Minimalismo Funcional B2B"
description: "Clean, stroke-free, airy B2B portal design system for Homeey Website (Master, Pengelola, Developer), harmonized with Homeey Mobile (#0F766E teal-emerald, #F1F5F4 tonal canvas, Plus Jakarta Sans) and inspired by restrained Swiss-modern dashboard clarity."
colors:
  primary: "#0F766E"
  primary-soft: "#E6F4F1"
  on-primary: "#FFFFFF"
  canvas: "#F1F5F4"
  surface: "#FFFFFF"
  surface-high: "#E5ECEA"
  ink: "#111827"
  muted: "#475569"
  button-stroke: "#CBD5E1"
  success: "#0F766E"
  warning: "#D97706"
  info: "#2563EB"
  danger: "#B91C1C"
typography:
  h1:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.2
  h2:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.3
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
rounded:
  sm: "6px"
  md: "12px"
  lg: "18px"
  full: "9999px"
spacing:
  base: "8px"
  gutter: "20px"
  card-padding: "24px"
  sidebar-width: "248px"
  container-max: "1360px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    padding: "10px 18px"
    height: "44px"
    border: "none"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
    border: "1px solid {colors.button-stroke}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    border: "none"
    shadow: "0 2px 8px rgba(17, 24, 39, 0.04)"
  input:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "44px"
    border: "none"
  nav-item-active:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
    border: "none"
---

## Overview

**Homeey Web** mengadopsi filosofi **Minimalismo Funcional B2B** yang diselaraskan penuh dengan **Homeey Mobile (`Mobile/DESIGN.md`)**. Setiap elemen di layar hadir untuk fungsi operasional nyata — ruang kerja yang tenang seperti meja rapi, bukan kokpit penuh garis dan ornamen.

- **Density:** 3/10 — Lapang (*Airy*), banyak ruang bernapas antar-komponen.
- **Variance:** 2/10 — Terstruktur dan konsisten di seluruh peran (`Pengelola`, `Developer`, `Master`).
- **Motion:** 3/10 — Halus, fungsional, hanya `transform` dan `opacity` (`150–250ms ease-out`).
- **Style:** Clean, Simple, Elegan, Stroke-Free Tonal Surface.
- **Cross-Platform Harmony:** Satu keluarga palet teal-emerald (`#0F766E`), kanvas tonal (`#F1F5F4`), kartu putih bersih (`#FFFFFF`), tipografi **Plus Jakarta Sans**, dan ikon **Lucide** yang identik dengan aplikasi Mobile Flutter.

---

## Aturan Emas — Minimal Stroke, Maksimal Kejelasan

1. **Hindari stroke/border pada elemen non-tombol:** Kartu, tabel, input, dropdown, chip status, sidebar, header, banner, heatmap, dan daftar aktivitas **tidak menggunakan garis tepi (`border` / `stroke`)**.
2. **Pemisahan berbasis kontras permukaan tonal:** Pisahkan kartu putih (`#FFFFFF`) dari kanvas tonal (`#F1F5F4`), dan bidang input/tabel header dengan tonal lembut (`#F1F5F4` / `#E5ECEA`) serta spasi konsisten (`8px` grid).
3. **Pengecualian khusus tombol sekunder:** Hanya tombol sekunder (`btn-secondary`) yang diperbolehkan memakai stroke tipis `1px` (`#CBD5E1` di Terang, `#334155` di Gelap) agar hierarki tombol primer vs sekunder tetap terbaca seketika.
4. **Tanpa gradasi dekoratif & tanpa blur berlebihan:** Gunakan warna solid/flat yang jernih dan bayangan super lembut maksimal `0 2px 8px rgba(17, 24, 39, 0.05)`.

---

## Colors (2 Mode: Terang & Gelap)

| Token | Terang (`light` — Default) | Gelap (`dark`) | Kegunaan |
|---|---|---|---|
| `canvas` | `#F1F5F4` | `#0E1413` | Latar utama workspace |
| `surface` | `#FFFFFF` | `#18211F` | Kartu, sidebar, panel utama (tanpa stroke) |
| `surface-subtle` | `#F6F9F8` | `#1E2A27` | Baris hover, header tabel, area isi |
| `surface-high` | `#E5ECEA` | `#263532` | Track progress, segmented background |
| `primary` | `#0F766E` | `#2DD4BF` | Aksi utama, fokus, indikator aktif |
| `primary-hover` | `#0C625B` | `#14B8A6` | Hover tombol utama |
| `primary-soft` | `#E6F4F1` | `#13332F` | Latar item sidebar aktif & ikon KPI |
| `on-primary` | `#FFFFFF` | `#042F2E` | Teks di atas warna primer |
| `ink` | `#111827` | `#F8FAFC` | Judul & isi utama (bukan `#000000`) |
| `muted` | `#475569` | `#94A3B8` | Metadata, subjudul, label sekunder |
| `button-stroke` | `#CBD5E1` | `#334155` | Khusus stroke `1px` tombol sekunder |

### Warna Semantik (Chip & Indikator — Tanpa Border)
- **Success / Baik:** `#E6F4F1` bg · `#0F766E` text (Dark: `#13332F` · `#5EEAD4`)
- **Warning / Perhatian:** `#FEF3C7` bg · `#92400E` text (Dark: `#3B2A12` · `#FCD34D`)
- **Info / Proses:** `#EBF3FE` bg · `#1D4ED8` text (Dark: `#172A46` · `#93C5FD`)
- **Danger / SOS / Lewat SLA:** `#FEE2E2` bg · `#B91C1C` text; aksi kritis solid `#B91C1C` (Dark: `#3B1515` · `#FCA5A5` · solid `#DC2626`)

### Palet Chart & Heatmap (Flat, Saturasi Terkendali)
- **Grafik Area 14 Hari:** Garis `#0F766E` (`2.5px`), fill lembut `#0F766E` (`14% → 0%`), grid horizontal putus-putus samar (`#E5ECEA`).
- **Donut 6 Kategori:** `['#0F766E', '#14B8A6', '#5EEAD4', '#F59E0B', '#E86C52', '#475569']`.
- **Heatmap 48 Unit (`A-01`–`D-12`):** 5 tingkat tonal tanpa stroke sel (`#F1F5F4`, `#CCEBE6`, `#7FD4C6`, `#2FA499`, `#0F766E`) dipisahkan celah `6px`.

---

## Typography

Seluruh teks menggunakan **Plus Jakarta Sans** (self-hosted via `@fontsource-variable/plus-jakarta-sans`). Monospace hanya dipakai pada kode teknis (`#TK-xxxx`, `#E901`, nama provider WA). Seluruh angka KPI, persentase, jam SLA, dan nominal Rupiah wajib memakai `tabular-nums`.

| Level | Size | Weight | Line Height | Tracking |
|---|---|---|---|---|
| **Display / Login Hero** | `28px–32px` | `700` | `1.2` | `-0.025em` |
| **Page Title (`H1`)** | `22px–24px` | `700` | `1.25` | `-0.02em` |
| **Card Title (`H2`)** | `16px–17px` | `600` | `1.3` | `-0.01em` |
| **KPI Metric** | `28px–32px` | `700` | `1.1` | `-0.02em`, `tabular-nums` |
| **Body** | `14px–15px` | `400` | `1.55` | `0` (`max-w-[72ch]`) |
| **UI Label / Caption** | `12px–13px` | `500` | `1.35` | `0` |

---

## Layout & Grid

- **Shell Utama:** Sidebar putih full-height di kiri (`248px`, sticky, **tanpa border**) + area kerja kanvas `#F1F5F4` di kanan dengan header terintegrasi yang bersih dan lebar konten maksimum `1360px`. Pada layar `< 900px`, sidebar otomatis berubah menjadi strip navigasi pill horizontal tanpa overflow.
- **Halaman Login:** Layout **Split-Screen** — kolom kiri form masuk yang lapang di permukaan putih; kolom kanan panel informasi kawasan & Quick-Fill akun demo yang bersih.
- **Ritme Spasi:** Kelipatan `8px` (`16px` / `20px` / `24px` gutter dan card padding). Gunakan `min-h-[100dvh]` (hindari `h-screen`).
- **Kontrak z-index:** `base (0)` / `sticky-nav (100)` / `overlay (200)` / `modal (300)` / `toast (500)`.

---

## Elevation, Motion & Micro-Interactions

- **Permukaan Kartu:** Putih flat di atas kanvas `#F1F5F4` dengan bayangan sangat halus `0 2px 8px rgba(17, 24, 39, 0.04)` (maksimal `0 2px 8px rgba(0, 0, 0, 0.08)`).
- **Transisi:** `150–220ms cubic-bezier(0.2, 0, 0, 1)` hanya untuk `transform`, `opacity`, `background-color`, dan `box-shadow`.
- **Skeleton Loading:** Gunakan blok shimmer tonal (`#E5ECEA`) yang menyerupai struktur konten, bukan teks loading polos atau spinner berputar.

---

## Components

- **Primary Button (`btn-primary`):** Solid `#0F766E`, teks `#FFFFFF`, radius `12px`, tinggi min `44px`, tanpa stroke, tanpa glow. Hover: `#0D665F` + lift `0 2px 8px rgba(15, 118, 110, 0.22)`. Active: `translateY(1px)`.
- **Secondary Button (`btn-secondary`):** Permukaan `#FFFFFF`, teks `#111827`, radius `12px`, tinggi min `44px`, **stroke rapi `1px solid #CBD5E1`** (satu-satunya komponen dengan stroke). Hover: tonal `#F6F9F8`.
- **SOS / Critical Action (`btn-sos`):** Solid `#B91C1C`, teks `#FFFFFF`, radius `12px`, tanpa stroke.
- **Inputs & Selects (`field-control`):** Tonal solid `#F1F5F4` (tanpa stroke!), radius `12px`, tinggi min `44px`, label di atas input. Fokus: ring halus `2px solid #0F766E` dengan offset `2px`.
- **Navigation Item:** Radius `12px`, tinggi `44px`, tanpa stroke. Aktif: latar `#E6F4F1`, ikon & teks `#0F766E` (`font-semibold`). Tidak aktif: transparan, teks `#475569`, hover `#F6F9F8`.
- **Status Pill (`StatusChip`):** Radius `9999px`, tanpa border, warna latar semantik lembut + teks kontras tinggi.
- **Focus Highlight Card:** Kartu aksen solid `#0F766E` dengan teks putih bersih dan tombol CTA putih (`#FFFFFF` / teks `#0F766E`) untuk satu tindakan prioritas di setiap portal.

---

## Do's and Don'ts

- **Do:** Gunakan ruang kosong lapang, pemisahan tonal (`#FFFFFF` vs `#F1F5F4`), tipografi **Plus Jakarta Sans**, ikon **Lucide** konsisten, dan `tabular-nums` pada angka.
- **Do:** Tampilkan skeleton shimmer saat memuat data dan empty state berbasis ikon + penjelasan singkat.
- **Don't:** Jangan memasang border/stroke pada kartu, input, select, chip, tabel, sidebar, atau header (hanya tombol sekunder yang boleh memakai `1px` stroke).
- **Don't:** Jangan memakai gradasi dekoratif, efek glassmorphism/blur berat, emoji sebagai ikon, pure black `#000000`, atau `h-screen`.

---

## Voice & UX Writing (Serasi Homeey Mobile)

- **Nada bicara:** Hangat, ringkas, dan menggunakan Bahasa Indonesia sehari-hari — **dilarang** menampilkan istilah teknis internal atau nama tabel/view database (`v_safety_reports_safe`, `SQL View`, `RLS`, `Zero-PII`, `brute-force`, `impersonasi`, `triase`, `SLA`, `defect`) langsung di layar pengguna.
- **Kamus istilah seragam Web & Mobile:**
  - *Tiket* → **Laporan** (`Laporan #2847`, `Laporan aktif`, `Daftar Laporan`, `Laporan berulang`)
  - *Triase* → **Cek laporan** / **Sedang dicek**
  - *SLA 24 jam* → **Target 24 jam** / **Tepat waktu** / **Melewati 24 jam**
  - *Urgensi* → **Prioritas**
  - *Defect* → **Keluhan** (`Keluhan & Biaya`, `Sebaran Keluhan`)
  - *Zero-PII View* → **Ringkasan Tanpa Identitas** (*"Tanpa nama penghuni, nomor HP, atau nomor rumah pelapor."*)
  - *Log akses & WA* → **Riwayat & WhatsApp** (`Pesan WhatsApp`, `Riwayat Aktivitas`)
  - *Pengamatan* → **Laporan Warga** (`Darurat & Laporan Warga`)
  - *Quick-Fill Akun Demo* → **Coba Akun Contoh** (tombol **Pakai**)
  - *Impersonasi* → **Lihat sebagai** / **Mode Pengawas**
  - *Reset data demo* → **Pulihkan data contoh**
- **Label tombol:** Selalu gabungan kata kerja + hasil nyata (*"Cek laporan"*, *"Pilih teknisi..."*, *"Tanggapi sekarang"*, *"Kembali ke Panel Master"*).
- **Mode tema:** `Terang` dan `Gelap`.

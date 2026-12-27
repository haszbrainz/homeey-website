# Panduan Kontribusi — Homeey Website

## Konvensi Branch

- `main`: branch produksi yang selalu siap deploy ke Vercel.
- `feat/<nama-fitur>`: pengembangan fitur baru.
- `fix/<nama-perbaikan>`: perbaikan bug atau regresi.
- `chore/<nama-tugas>`: pemeliharaan dependensi, dokumentasi, atau konfigurasi CI.

## Konvensi Commit (Conventional Commits)

Gunakan format pesan commit yang ringkas dan jelas:

- `feat(pengelola): add CSV export for reports table`
- `fix(whatsapp): handle disconnected Fonnte device gracefully`
- `refactor(ui): simplify login layout and theme modes`
- `chore(ci): add GitHub Actions typecheck and build workflow`

## Standar Kualitas Sebelum Merge

Jalankan seluruh pemeriksaan berikut sebelum membuat Pull Request:

```bash
npm run typecheck
npm run lint
npm run build
```

## Keamanan & Privasi

1. **Jangan pernah** menaruh `SUPABASE_SERVICE_ROLE_KEY`, `FONNTE_TOKEN`, atau token WhatsApp di kode klien (`'use client'`) maupun melakukan commit terhadap `.env.local`.
2. Seluruh akses data pada Portal Pengembang (`/developer`) wajib dibatasi pada SQL View agregat tanpa PII (`v_developer_portfolio`, `v_developer_defects`, `v_developer_safety_agg`).
3. Seluruh tampilan laporan keselamatan wajib membaca `v_safety_reports_safe` agar pelapor anonim tetap terlindungi.

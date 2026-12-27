'use client';

import {
  Building2,
  Check,
  Copy,
  Download,
  History,
  Home,
  KeyRound,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { StatusChip } from '@/components/StatusChip';
import { useToast } from '@/components/ToastProvider';
import { downloadCsvFile, getCsvDateStamp } from '@/lib/csv';
import { formatDateOnly } from '@/lib/format';
import type {
  Ticket,
  UnitOccupantHistory,
  UnitOccupancyRow,
} from '@/lib/types';

type OccupancyFilter = 'all' | 'kosong' | 'terisi' | 'belum_ada_akun';
type NormalizedOccupancy = 'terisi' | 'kosong' | 'belum_ada_akun';

interface ProvisionedAccountInfo {
  unit_code: string;
  username: string;
  email: string;
  initial_password: string;
}

interface UnitOccupancyPanelProps {
  units: UnitOccupancyRow[];
  occupantHistory: UnitOccupantHistory[];
  tickets: Ticket[];
  canProvision?: boolean;
  accessToken?: string | null;
  onRefresh: () => Promise<void> | void;
}

export function normalizeOccupancyState(row: UnitOccupancyRow): NormalizedOccupancy {
  if (!row.profile_id || row.occupancy_state === 'belum_ada_akun') {
    return 'belum_ada_akun';
  }
  const hasName = Boolean(row.occupant_name?.trim());
  if (row.is_resident_profile_complete && hasName) {
    return 'terisi';
  }
  return 'kosong';
}

function residentTypeLabel(type: string | null | undefined): string {
  return type === 'penyewa' ? 'Penyewa' : 'Pemilik';
}

function formatPhoneDisplay(phone: string | null | undefined): string {
  const clean = (phone ?? '').trim();
  if (!clean) return 'Belum diisi';
  return clean.startsWith('+') ? clean : `+${clean}`;
}

export function UnitOccupancyPanel({
  units,
  occupantHistory,
  tickets,
  canProvision = false,
  accessToken = null,
  onRefresh,
}: UnitOccupancyPanelProps) {
  const { notify } = useToast();

  const [filter, setFilter] = useState<OccupancyFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUnitCode, setSelectedUnitCode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [busyUnitCode, setBusyUnitCode] = useState<string | null>(null);
  const [showBatchForm, setShowBatchForm] = useState(false);
  const [batchCount, setBatchCount] = useState<number>(2);
  const [batchPassword, setBatchPassword] = useState('homeey123');
  const [batchBusy, setBatchBusy] = useState(false);
  const [recentCreated, setRecentCreated] = useState<ProvisionedAccountInfo[]>([]);

  useEffect(() => {
    if (!selectedUnitCode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedUnitCode(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedUnitCode]);

  const counts = useMemo(() => {
    let kosong = 0;
    let terisi = 0;
    let belumAdaAkun = 0;
    for (const u of units) {
      const st = normalizeOccupancyState(u);
      if (st === 'kosong') kosong += 1;
      else if (st === 'terisi') terisi += 1;
      else belumAdaAkun += 1;
    }
    return { total: units.length, kosong, terisi, belumAdaAkun };
  }, [units]);

  const ticketCountByUnit = useMemo(() => {
    const map = new Map<string, { total: number; open: number }>();
    for (const t of tickets) {
      const prev = map.get(t.unit_code) ?? { total: 0, open: 0 };
      prev.total += 1;
      if (!t.confirmed_at) prev.open += 1;
      map.set(t.unit_code, prev);
    }
    return map;
  }, [tickets]);

  const historyByUnit = useMemo(() => {
    const map = new Map<string, UnitOccupantHistory[]>();
    for (const item of occupantHistory) {
      const list = map.get(item.unit_code) ?? [];
      list.push(item);
      map.set(item.unit_code, list);
    }
    map.forEach((list) => {
      list.sort(
        (a, b) =>
          new Date(b.started_at).getTime() - new Date(a.started_at).getTime()
      );
    });
    return map;
  }, [occupantHistory]);

  const unitsWithoutAccount = useMemo(
    () =>
      units
        .filter((u) => normalizeOccupancyState(u) === 'belum_ada_akun')
        .sort((a, b) => a.unit_code.localeCompare(b.unit_code)),
    [units]
  );

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = units.filter((u) => {
      const state = normalizeOccupancyState(u);
      if (filter !== 'all' && state !== filter) return false;
      if (!q) return true;
      const hay = [
        `blok ${u.unit_code}`,
        u.unit_code,
        u.account_username ?? '',
        u.occupant_name ?? '',
        u.resident_email ?? '',
        u.phone_wa ?? '',
        state === 'kosong'
          ? 'kosong belum diisi'
          : state === 'terisi'
          ? `terisi ${residentTypeLabel(u.resident_type)}`
          : 'belum ada akun',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    // Tampilkan rumah yang sudah punya akun (kosong & terisi) di urutan atas agar mudah dipantau
    const rank: Record<NormalizedOccupancy, number> = {
      kosong: 0,
      terisi: 1,
      belum_ada_akun: 2,
    };

    return [...list].sort((a, b) => {
      const ra = rank[normalizeOccupancyState(a)];
      const rb = rank[normalizeOccupancyState(b)];
      if (ra !== rb) return ra - rb;
      return a.unit_code.localeCompare(b.unit_code);
    });
  }, [units, filter, searchQuery]);

  const selectedUnit = useMemo(
    () => units.find((u) => u.unit_code === selectedUnitCode) ?? null,
    [units, selectedUnitCode]
  );

  const selectedHistory = useMemo(() => {
    if (!selectedUnitCode) return [];
    return historyByUnit.get(selectedUnitCode) ?? [];
  }, [historyByUnit, selectedUnitCode]);

  const handleCopyText = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      notify(`${label} disalin ke papan klip.`, 'ok');
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      notify('Gagal menyalin otomatis. Salin kode secara manual.', 'warning');
    }
  };

  const provisionUnits = async (unitCodes: string[], password?: string) => {
    if (unitCodes.length === 0) return;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const res = await fetch('/api/master/provision-house-accounts', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        unit_codes: unitCodes,
        default_password: password?.trim() || 'homeey123',
      }),
    });

    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      created?: ProvisionedAccountInfo[];
      skipped?: Array<{ unit_code: string; reason: string }>;
    };

    if (!res.ok || !body.ok) {
      notify(body.error ?? 'Gagal membuat akun rumah permanen.', 'danger');
      return;
    }

    const createdList = body.created ?? [];
    if (createdList.length > 0) {
      setRecentCreated((prev) => [...createdList, ...prev].slice(0, 12));
      notify(
        `Berhasil membuat ${createdList.length} akun rumah permanen siap pakai.`,
        'ok'
      );
      await onRefresh();
    } else {
      notify('Semua rumah yang dipilih sudah memiliki akun permanen.', 'info');
    }
  };

  const handleProvisionSingle = async (unitCode: string) => {
    setBusyUnitCode(unitCode);
    try {
      await provisionUnits([unitCode], batchPassword);
    } finally {
      setBusyUnitCode(null);
    }
  };

  const handleProvisionBatch = async () => {
    const targetCodes = unitsWithoutAccount
      .slice(0, Math.max(1, Math.min(batchCount, unitsWithoutAccount.length)))
      .map((u) => u.unit_code);
    if (targetCodes.length === 0) {
      notify('Seluruh unit di kawasan sudah memiliki akun rumah permanen.', 'info');
      return;
    }
    if (batchPassword.trim().length < 6) {
      notify('Kata sandi awal minimal 6 karakter.', 'warning');
      return;
    }

    setBatchBusy(true);
    try {
      await provisionUnits(targetCodes, batchPassword);
      setShowBatchForm(false);
    } finally {
      setBatchBusy(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredUnits.length === 0) {
      notify('Belum ada data hunian untuk diekspor.', 'warning');
      return;
    }

    const headers = [
      'Blok Rumah',
      'Kode Akun Rumah',
      'Status Hunian',
      'Nama Penghuni Aktif',
      'Status Penghuni',
      'Nomor WhatsApp',
      'Email Penghuni',
      'Menghuni Sejak',
      'Garansi Berakhir',
      'Jumlah Riwayat Penghuni',
      'Jumlah Laporan Perawatan',
    ];

    const rows = filteredUnits.map((u) => {
      const state = normalizeOccupancyState(u);
      const statusText =
        state === 'terisi'
          ? 'Sudah dihuni'
          : state === 'kosong'
          ? 'Rumah kosong (detail belum diisi)'
          : 'Belum ada akun';
      const histCount = historyByUnit.get(u.unit_code)?.length ?? 0;
      const ticketStats = ticketCountByUnit.get(u.unit_code);

      return [
        `Blok ${u.unit_code}`,
        u.account_username ?? '-',
        statusText,
        u.occupant_name?.trim() || '-',
        state === 'terisi' ? residentTypeLabel(u.resident_type) : '-',
        u.phone_wa ? formatPhoneDisplay(u.phone_wa) : '-',
        u.resident_email ?? '-',
        u.moved_in_at ? formatDateOnly(u.moved_in_at) : '-',
        formatDateOnly(u.warranty_end_date),
        histCount,
        ticketStats?.total ?? 0,
      ];
    });

    downloadCsvFile(
      `homeey-hunian-rumah-${getCsvDateStamp()}.csv`,
      headers,
      rows
    );
    notify(
      `Berhasil mengunduh ${filteredUnits.length} data hunian rumah ke file CSV.`,
      'ok'
    );
  };

  return (
    <div className="space-y-6">
      {/* 4 KPI Ringkasan Hunian */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="surface-card p-6">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-muted">Rumah kosong</span>
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--warn-bg)',
                color: 'var(--warn-fg)',
              }}
            >
              <KeyRound className="h-[18px] w-[18px]" />
            </span>
          </div>
          <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
            {counts.kosong}
          </div>
          <div className="mt-2 text-[12.5px] text-muted">
            Akun siap diisi penghuni baru
          </div>
        </div>

        <div className="surface-card p-6">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-muted">Sudah dihuni</span>
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--primary-soft)',
                color: 'var(--primary)',
              }}
            >
              <UserCheck className="h-[18px] w-[18px]" />
            </span>
          </div>
          <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
            {counts.terisi}
          </div>
          <div className="mt-2 text-[12.5px] text-muted">
            Detail penghuni aktif terisi lengkap
          </div>
        </div>

        <div className="surface-card p-6">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-muted">Belum ada akun</span>
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--info-bg)',
                color: 'var(--info-fg)',
              }}
            >
              <Home className="h-[18px] w-[18px]" />
            </span>
          </div>
          <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
            {counts.belumAdaAkun}
          </div>
          <div className="mt-2 text-[12.5px] text-muted">
            Siap dibuatkan akun permanen kapan saja
          </div>
        </div>

        <div className="surface-card p-6">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-muted">Total unit kawasan</span>
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--primary-soft)',
                color: 'var(--primary)',
              }}
            >
              <Building2 className="h-[18px] w-[18px]" />
            </span>
          </div>
          <div className="mt-3 text-[30px] font-bold leading-none text-ink tabular-nums">
            {counts.total}
          </div>
          <div className="mt-2 text-[12.5px] text-muted">
            1 rumah memiliki 1 akun permanen
          </div>
        </div>
      </div>

      {/* Info kredensial akun rumah yang baru saja dibuat Master */}
      {recentCreated.length > 0 && (
        <section
          className="rounded-[18px] p-5"
          style={{ backgroundColor: 'var(--ok-bg)', color: 'var(--ok-fg)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-bold">
                Akun rumah permanen siap diberikan ke penghuni
              </h3>
              <p className="mt-1 text-[13px] opacity-90">
                Penghuni cukup masuk di aplikasi Mobile memakai kode akun dan kata sandi awal di bawah, lalu melengkapi data dirinya.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRecentCreated([])}
              aria-label="Tutup informasi akun baru"
              className="flex h-8 w-8 items-center justify-center rounded-lg transition-opacity hover:opacity-75"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-2.5">
            {recentCreated.map((item) => (
              <div
                key={item.unit_code}
                className="flex items-center gap-2.5 rounded-xl bg-surface px-3.5 py-2 text-[12.5px] text-ink"
              >
                <span className="font-bold">Blok {item.unit_code}</span>
                <span className="font-mono text-primary">{item.username}</span>
                <span className="text-muted">Sandi {item.initial_password}</span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      `cred-${item.unit_code}`,
                      `Blok ${item.unit_code} | Kode akun ${item.username} | Sandi awal ${item.initial_password}`,
                      `Info masuk Blok ${item.unit_code}`
                    )
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-canvas text-ink transition-colors hover:bg-surface-high"
                  title="Salin info masuk"
                >
                  {copiedKey === `cred-${item.unit_code}` ? (
                    <Check className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Header filter & pencarian */}
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-[18px] font-semibold text-ink">
              Daftar Hunian &amp; Akun Rumah
            </h2>
            <p className="mt-1 text-[13.5px] text-muted">
              Rumah yang masih kosong terlihat dari akun permanennya yang belum berisi data penghuni. Seluruh riwayat perbaikan dan penghuni tetap tersimpan utuh saat rumah berganti pemilik.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onRefresh()}
              className="btn-secondary inline-flex min-h-[40px] items-center gap-2 px-3.5 text-[13px]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Segarkan</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredUnits.length === 0}
              className="btn-secondary inline-flex min-h-[40px] items-center gap-2 px-4 text-[13px]"
            >
              <Download className="h-4 w-4" />
              <span>Ekspor CSV</span>
            </button>

            {canProvision && unitsWithoutAccount.length > 0 && (
              <button
                type="button"
                onClick={() => setShowBatchForm((v) => !v)}
                className="btn-primary inline-flex min-h-[40px] items-center gap-2 px-4 text-[13px]"
              >
                <Plus className="h-4 w-4" />
                <span>Buat akun rumah</span>
              </button>
            )}
          </div>
        </div>

        {/* Form inline buat akun massal (Master Admin) */}
        {canProvision && showBatchForm && unitsWithoutAccount.length > 0 && (
          <div className="tonal-block mt-5 p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-4">
                <div>
                  <label
                    htmlFor="batch-unit-count"
                    className="mb-1.5 block text-[12.5px] font-semibold text-ink"
                  >
                    Jumlah rumah berikutnya
                  </label>
                  <select
                    id="batch-unit-count"
                    value={batchCount}
                    onChange={(e) => setBatchCount(Number(e.target.value))}
                    className="field-control min-h-[40px] min-w-[180px] bg-surface px-3 text-[13px] font-semibold"
                  >
                    {[1, 2, 5, 10, unitsWithoutAccount.length]
                      .filter((v, i, arr) => v <= unitsWithoutAccount.length && arr.indexOf(v) === i)
                      .map((n) => (
                        <option key={n} value={n}>
                          {n === unitsWithoutAccount.length
                            ? `Semua sisa (${n} rumah)`
                            : `${n} rumah berikutnya`}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="batch-unit-pass"
                    className="mb-1.5 block text-[12.5px] font-semibold text-ink"
                  >
                    Kata sandi awal
                  </label>
                  <input
                    id="batch-unit-pass"
                    type="text"
                    value={batchPassword}
                    onChange={(e) => setBatchPassword(e.target.value)}
                    placeholder="homeey123"
                    className="field-control min-h-[40px] w-[170px] bg-surface px-3 text-[13px]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={batchBusy}
                  onClick={() => setShowBatchForm(false)}
                  className="btn-secondary min-h-[40px] px-4 text-[13px]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={batchBusy}
                  onClick={handleProvisionBatch}
                  className="btn-primary min-h-[40px] px-4 text-[13px]"
                >
                  {batchBusy ? 'Membuat akun...' : 'Buat sekarang'}
                </button>
              </div>
            </div>
            <p className="mt-2.5 text-[12px] text-muted">
              Akan membuat akun permanen kosong untuk{' '}
              <span className="font-semibold text-ink">
                {unitsWithoutAccount
                  .slice(0, Math.min(batchCount, unitsWithoutAccount.length))
                  .slice(0, 6)
                  .map((u) => `Blok ${u.unit_code}`)
                  .join(', ')}
                {Math.min(batchCount, unitsWithoutAccount.length) > 6 ? ', dan seterusnya' : ''}
              </span>{' '}
              tanpa mengubah rumah yang sudah berjalan.
            </p>
          </div>
        )}

        {/* Filter pills + Pencarian */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-full p-1"
            style={{ backgroundColor: 'var(--canvas)' }}
          >
            {(
              [
                ['all', `Semua (${counts.total})`],
                ['kosong', `Rumah kosong (${counts.kosong})`],
                ['terisi', `Sudah dihuni (${counts.terisi})`],
                ['belum_ada_akun', `Belum ada akun (${counts.belumAdaAkun})`],
              ] as Array<[OccupancyFilter, string]>
            ).map(([id, label]) => {
              const active = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className="min-h-[34px] rounded-full px-3.5 text-[12.5px] font-semibold tabular-nums transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--surface)',
                          color: 'var(--primary)',
                          boxShadow: '0 1px 4px rgba(17, 24, 39, 0.08)',
                        }
                      : { color: 'var(--muted)' }
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari blok, kode akun, nama penghuni..."
              className="field-control w-full pl-10 pr-4 text-[13.5px]"
            />
          </div>
        </div>
      </section>

      {/* Tabel Unit Hunian */}
      <section className="surface-card p-5 sm:p-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-separate border-spacing-y-1.5 text-left text-[13.5px]">
            <thead>
              <tr className="text-[12px] font-semibold text-muted">
                <th className="rounded-l-xl bg-canvas px-4 py-3">Rumah &amp; Kode Akun</th>
                <th className="bg-canvas px-4 py-3">Status Hunian</th>
                <th className="bg-canvas px-4 py-3">Penghuni Aktif</th>
                <th className="bg-canvas px-4 py-3">Kontak &amp; Garansi</th>
                <th className="rounded-r-xl bg-canvas px-4 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {filteredUnits.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-muted">
                    Tidak ada rumah yang cocok dengan filter atau pencarian Anda.
                  </td>
                </tr>
              ) : (
                filteredUnits.map((unit) => {
                  const state = normalizeOccupancyState(unit);
                  const histCount = historyByUnit.get(unit.unit_code)?.length ?? 0;
                  const ticketStat = ticketCountByUnit.get(unit.unit_code);
                  const isProvisioning = busyUnitCode === unit.unit_code;

                  return (
                    <tr
                      key={unit.unit_id}
                      className="align-top transition-colors hover:bg-surface-subtle"
                    >
                      <td className="whitespace-nowrap rounded-l-xl px-4 py-3.5">
                        <div className="font-semibold text-ink tabular-nums">
                          Blok {unit.unit_code}
                        </div>
                        {unit.account_username ? (
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className="font-mono text-[12px] text-primary">
                              {unit.account_username}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(
                                  `user-${unit.unit_code}`,
                                  unit.account_username!,
                                  `Kode akun Blok ${unit.unit_code}`
                                )
                              }
                              title="Salin kode akun rumah"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-canvas hover:text-ink"
                            >
                              {copiedKey === `user-${unit.unit_code}` ? (
                                <Check className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <div className="mt-0.5 text-[12px] text-muted">
                            Belum dibuat akun
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        {state === 'terisi' && (
                          <div>
                            <StatusChip tone="ok">Sudah dihuni</StatusChip>
                            <div className="mt-1 text-[12px] text-muted">
                              {residentTypeLabel(unit.resident_type)}
                            </div>
                          </div>
                        )}
                        {state === 'kosong' && (
                          <div>
                            <StatusChip tone="warning">Rumah kosong</StatusChip>
                            <div className="mt-1 text-[12px] text-muted">
                              Detail penghuni masih kosong
                            </div>
                          </div>
                        )}
                        {state === 'belum_ada_akun' && (
                          <div>
                            <StatusChip tone="info">Belum ada akun</StatusChip>
                            <div className="mt-1 text-[12px] text-muted">
                              Akun permanen belum dibuat
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {state === 'terisi' ? (
                          <div>
                            <div className="font-semibold text-ink">
                              {unit.occupant_name}
                            </div>
                            <div className="mt-0.5 text-[12px] text-muted tabular-nums">
                              {unit.moved_in_at
                                ? `Menghuni sejak ${formatDateOnly(unit.moved_in_at)}`
                                : 'Penghuni aktif'}
                              {histCount > 1 ? ` · ${histCount} riwayat penghuni` : ''}
                            </div>
                          </div>
                        ) : state === 'kosong' ? (
                          <div>
                            <div className="font-medium text-ink">
                              Belum diisi penghuni
                            </div>
                            <div className="mt-0.5 text-[12px] text-muted">
                              Siap diisi saat serah terima kunci lewat aplikasi Mobile
                            </div>
                          </div>
                        ) : (
                          <div className="text-[13px] text-muted">
                            Belum tersedia
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-[12.5px] text-muted tabular-nums">
                        {state === 'terisi' ? (
                          <div className="space-y-0.5">
                            <div className="font-medium text-ink">
                              {formatPhoneDisplay(unit.phone_wa)}
                            </div>
                            {unit.resident_email && (
                              <div className="max-w-[200px] truncate">
                                {unit.resident_email}
                              </div>
                            )}
                            <div>Garansi s.d. {formatDateOnly(unit.warranty_end_date)}</div>
                          </div>
                        ) : (
                          <div>
                            <div>Garansi s.d. {formatDateOnly(unit.warranty_end_date)}</div>
                            {ticketStat && ticketStat.total > 0 && (
                              <div className="mt-0.5 text-primary font-medium">
                                {ticketStat.total} catatan perbaikan tersimpan
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap rounded-r-xl px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {state !== 'belum_ada_akun' && (
                            <button
                              type="button"
                              onClick={() => setSelectedUnitCode(unit.unit_code)}
                              className="btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3.5 text-[12.5px]"
                            >
                              <History className="h-3.5 w-3.5" />
                              <span>
                                Riwayat{histCount > 0 ? ` (${histCount})` : ''}
                              </span>
                            </button>
                          )}

                          {state === 'belum_ada_akun' && canProvision && (
                            <button
                              type="button"
                              disabled={isProvisioning}
                              onClick={() => handleProvisionSingle(unit.unit_code)}
                              className="btn-primary inline-flex min-h-[38px] items-center gap-1.5 px-3.5 text-[12.5px]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>{isProvisioning ? 'Membuat...' : 'Buat akun'}</span>
                            </button>
                          )}

                          {state === 'belum_ada_akun' && !canProvision && (
                            <span className="text-[12px] text-muted">
                              Dibuat oleh Master
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Riwayat Penghuni Rumah */}
      {selectedUnit && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="occupant-history-title"
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/45 p-4"
          onClick={() => setSelectedUnitCode(null)}
        >
          <div
            className="surface-card max-h-[86dvh] w-full max-w-xl overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="occupant-history-title"
                  className="text-[18px] font-bold text-ink"
                >
                  Riwayat Penghuni Blok {selectedUnit.unit_code}
                </h3>
                <p className="mt-1 text-[13px] text-muted">
                  Jejak penghuni rumah dari awal hingga sekarang dalam satu akun permanen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUnitCode(null)}
                aria-label="Tutup riwayat penghuni"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-canvas text-muted transition-colors hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Ringkasan permanen rumah */}
            <div className="tonal-block mt-5 grid gap-3 p-4 sm:grid-cols-3">
              <div>
                <div className="text-[11.5px] font-medium text-muted">
                  Kode akun rumah
                </div>
                <div className="mt-0.5 font-mono text-[13.5px] font-semibold text-primary">
                  {selectedUnit.account_username ?? '-'}
                </div>
              </div>
              <div>
                <div className="text-[11.5px] font-medium text-muted">
                  Riwayat perbaikan
                </div>
                <div className="mt-0.5 text-[13.5px] font-semibold text-ink tabular-nums">
                  {ticketCountByUnit.get(selectedUnit.unit_code)?.total ?? 0} laporan tersimpan
                </div>
              </div>
              <div>
                <div className="text-[11.5px] font-medium text-muted">
                  Masa garansi
                </div>
                <div className="mt-0.5 text-[13.5px] font-semibold text-ink tabular-nums">
                  s.d. {formatDateOnly(selectedUnit.warranty_end_date)}
                </div>
              </div>
            </div>

            <div
              className="mt-4 flex items-start gap-2.5 rounded-xl px-4 py-3 text-[12.5px]"
              style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
            >
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Seluruh Rapor Rumah, foto perbaikan teknisi, dan garansi Blok{' '}
                {selectedUnit.unit_code} tetap melekat pada akun rumah ini meski berganti penghuni.
              </span>
            </div>

            <div className="mt-5 space-y-3">
              {selectedHistory.length === 0 ? (
                <div className="tonal-block px-5 py-8 text-center">
                  <KeyRound className="mx-auto h-7 w-7 text-muted" />
                  <div className="mt-2.5 text-[14px] font-semibold text-ink">
                    Belum ada penghuni yang tercatat
                  </div>
                  <p className="mt-1 text-[13px] text-muted">
                    Akun rumah Blok {selectedUnit.unit_code} masih kosong. Riwayat akan tercatat otomatis saat penghuni pertama melengkapi datanya di aplikasi Mobile.
                  </p>
                </div>
              ) : (
                selectedHistory.map((item) => {
                  const isCurrent = item.ended_at === null;
                  const periodLabel = isCurrent
                    ? `Sejak ${formatDateOnly(item.started_at)}`
                    : `${formatDateOnly(item.started_at)} sampai ${formatDateOnly(item.ended_at)}`;

                  return (
                    <div key={item.id} className="tonal-block p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          <span
                            className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: isCurrent
                                ? 'var(--primary)'
                                : 'var(--muted)',
                            }}
                          />
                          <div>
                            <div className="text-[14.5px] font-semibold text-ink">
                              {item.occupant_name}
                            </div>
                            <div className="mt-0.5 text-[12.5px] text-muted tabular-nums">
                              {residentTypeLabel(item.resident_type)} · {periodLabel}
                            </div>
                          </div>
                        </div>
                        <StatusChip tone={isCurrent ? 'ok' : 'info'}>
                          {isCurrent ? 'Penghuni aktif' : 'Sebelumnya'}
                        </StatusChip>
                      </div>

                      {item.handover_note?.trim() && (
                        <div className="mt-2.5 pl-5 text-[12.5px] text-ink/85">
                          {item.handover_note}
                        </div>
                      )}

                      {(item.contact_phone || item.contact_email) && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-4 pl-5 text-[12px] text-muted tabular-nums">
                          {item.contact_phone && (
                            <span className="inline-flex items-center gap-1.5">
                              <Phone className="h-3.5 w-3.5" />
                              {formatPhoneDisplay(item.contact_phone)}
                            </span>
                          )}
                          {item.contact_email && (
                            <span className="inline-flex items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5" />
                              {item.contact_email}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

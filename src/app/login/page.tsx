'use client';

import { AlertCircle, Eye, EyeOff, Lock, Smartphone } from 'lucide-react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { BrandLogo } from '@/components/BrandLogo';
import { useImpersonation } from '@/components/ImpersonationProvider';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import {
  DEMO_WEB_ACCOUNTS,
  isWebRole,
  normalizeUsernameToEmail,
  ROLE_HOME_ROUTE,
  ROLE_LABELS,
} from '@/lib/constants';
import { createClient, getSupabaseEnvStatus } from '@/lib/supabase/client';
import type { Profile } from '@/lib/types';

interface LockoutRpcResult {
  locked: boolean;
  retry_after_seconds: number;
}

const SHORT_DEMO_LABELS: Record<string, string> = {
  master: 'Admin',
  pengelola: 'Pengelola',
  developer: 'Pengembang',
};

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clearImpersonation } = useImpersonation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mobileHint, setMobileHint] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);

  const envStatus = getSupabaseEnvStatus();

  useEffect(() => {
    const reason = searchParams.get('reason');
    if (reason === 'inactive') {
      setErrorMsg('Akun ini dinonaktifkan. Hubungi administrator.');
    } else if (reason === 'mobile_only') {
      setMobileHint('Akun Anda khusus untuk aplikasi Mobile Homeey.');
    }
  }, [searchParams]);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockSeconds]);

  useEffect(() => {
    if (!envStatus.configured) return;
    const lastId = window.sessionStorage.getItem('homeey-last-login-id');
    if (!lastId) return;
    const supabase = createClient();
    supabase
      .rpc('check_or_record_login', {
        p_identifier: lastId,
        p_mode: 'check',
      })
      .then(({ data }) => {
        const res = data as LockoutRpcResult | null;
        if (res?.locked && res.retry_after_seconds > 0) {
          setUsername((prev) => prev || lastId);
          setLockSeconds(Math.ceil(res.retry_after_seconds));
          setErrorMsg(
            `Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil(
              res.retry_after_seconds
            )} detik.`
          );
        }
      });
  }, [envStatus.configured]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMobileHint(null);

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMsg('Nama pengguna dan kata sandi wajib diisi.');
      return;
    }

    if (!envStatus.configured) {
      setErrorMsg('Portal belum terhubung ke server.');
      return;
    }

    const { identifier, email } = normalizeUsernameToEmail(trimmedUser);
    try {
      window.sessionStorage.setItem('homeey-last-login-id', identifier);
    } catch {
      // ignore
    }

    setSubmitting(true);
    const supabase = createClient();

    try {
      const { data: checkData, error: checkErr } = await supabase.rpc(
        'check_or_record_login',
        {
          p_identifier: identifier,
          p_mode: 'check',
        }
      );

      if (!checkErr && checkData) {
        const lock = checkData as LockoutRpcResult;
        if (lock.locked) {
          const secs = Math.max(1, Math.ceil(lock.retry_after_seconds || 30));
          setLockSeconds(secs);
          setErrorMsg(`Terlalu banyak percobaan. Coba lagi dalam ${secs} detik.`);
          setSubmitting(false);
          return;
        }
      }

      const { data: authData, error: signInErr } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (signInErr || !authData.user) {
        const { data: failData } = await supabase.rpc('check_or_record_login', {
          p_identifier: identifier,
          p_mode: 'fail',
        });
        const failRes = failData as LockoutRpcResult | null;
        if (failRes?.locked) {
          const secs = Math.max(1, Math.ceil(failRes.retry_after_seconds || 30));
          setLockSeconds(secs);
          setErrorMsg(`Terlalu banyak percobaan. Coba lagi dalam ${secs} detik.`);
        } else {
          setErrorMsg('Nama pengguna atau kata sandi salah.');
        }
        setSubmitting(false);
        return;
      }

      await supabase.rpc('check_or_record_login', {
        p_identifier: identifier,
        p_mode: 'success',
      });

      const { data: profileData, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      if (profErr || !profileData) {
        await supabase.auth.signOut();
        setErrorMsg('Profil akun tidak ditemukan.');
        setSubmitting(false);
        return;
      }

      const profile = profileData as Profile;

      if (!profile.is_active) {
        await supabase.from('audit_logs').insert({
          estate_id: profile.estate_id,
          actor_id: profile.id,
          actor_label: `${profile.full_name} (${profile.role})`,
          action: 'Login ditolak karena akun dinonaktifkan',
        });
        await supabase.auth.signOut();
        setErrorMsg('Akun ini dinonaktifkan. Hubungi administrator.');
        setSubmitting(false);
        return;
      }

      if (!isWebRole(profile.role)) {
        await supabase.from('audit_logs').insert({
          estate_id: profile.estate_id,
          actor_id: profile.id,
          actor_label: `${profile.full_name} (${profile.role})`,
          action: `Login di Website ditolak karena peran ${profile.role} khusus aplikasi Mobile`,
        });
        await supabase.auth.signOut();
        setMobileHint(
          `Halo ${profile.full_name} (${ROLE_LABELS[profile.role]}). Akun ini khusus untuk aplikasi Mobile Homeey.`
        );
        setSubmitting(false);
        return;
      }

      await supabase.from('audit_logs').insert({
        estate_id: profile.estate_id,
        actor_id: profile.id,
        actor_label: `${profile.full_name} (${profile.role})`,
        action: 'Masuk ke Portal Website',
      });

      clearImpersonation();
      window.sessionStorage.removeItem('homeey-last-login-id');
      router.replace(ROLE_HOME_ROUTE[profile.role]);
    } catch {
      setErrorMsg('Tidak dapat terhubung ke server. Coba lagi sebentar lagi.');
      setSubmitting(false);
    }
  };

  const handleQuickFill = (demoUser: string, demoPass: string) => {
    setUsername(demoUser);
    setPassword(demoPass);
    setErrorMsg(null);
    setMobileHint(null);
  };

  const isLocked = lockSeconds > 0;

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-[#0B1714]">
      {/* Full-Bleed Luxury Elite Housing Estate Backdrop */}
      <Image
        src="/images/homeey-estate-hero.jpg"
        alt="Kawasan hunian modern Taman Lestari"
        fill
        priority
        sizes="100vw"
        className="pointer-events-none object-cover object-center"
      />

      {/* Atmospheric Dark Scrim for High-Contrast White Editorial Copy */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(115deg, rgba(7, 20, 17, 0.84) 0%, rgba(7, 20, 17, 0.42) 52%, rgba(7, 20, 17, 0.32) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(0deg, rgba(7, 20, 17, 0.86) 0%, rgba(7, 20, 17, 0) 48%)',
        }}
      />

      {/* Foreground Two-Column Split Matching Reference Composition */}
      <div className="relative z-10 grid min-h-[100dvh] w-full gap-6 p-4 sm:p-5 lg:grid-cols-[1.12fr_0.88fr] lg:p-6">
        {/* Left Visual Hero Panel over the Elite Estate Photo */}
        <section className="hidden flex-col justify-between p-6 text-white lg:flex xl:p-9">
          <div className="flex items-center justify-between">
            <BrandLogo inverted subtitle="Taman Lestari" />
          </div>

          <div className="max-w-[500px] pb-4">
            <h2 className="text-[36px] font-semibold leading-[1.12] tracking-[-0.02em] text-white xl:text-[42px]">
              Rawat Hunian Lebih Tenang,
              <br />
              Kelola Kawasan Lebih Cepat
            </h2>
            <p className="mt-4 max-w-[420px] text-[15px] leading-[1.6] text-white/80">
              Pantau laporan warga, jadwal perbaikan, status hunian, dan keamanan kawasan Taman
              Lestari dalam satu ruang kerja.
            </p>
          </div>
        </section>

        {/* Right Floating Rounded Login Card */}
        <section className="flex items-stretch justify-center lg:justify-end">
          <div
            className="flex w-full max-w-[520px] flex-col justify-between rounded-[20px] bg-surface p-8 sm:p-10 lg:max-w-none lg:p-12"
            style={{ boxShadow: '0 20px 56px -20px rgba(0, 0, 0, 0.32)' }}
          >
            {/* Card Top Bar */}
            <div className="flex items-center justify-between gap-3">
              <div className="lg:hidden">
                <BrandLogo compact />
              </div>
              <div className="ml-auto">
                <ThemeSwitcher />
              </div>
            </div>

            {/* Clean Centered Form */}
            <div className="mx-auto my-auto w-full max-w-[384px] py-8">
              <h1 className="text-[24px] font-semibold leading-[1.2] text-ink">
                Masuk ke Portal Homeey
              </h1>
              <p className="mt-2 text-[14px] text-muted">
                Pengelolaan perawatan dan keamanan Taman Lestari
              </p>

              {!envStatus.configured && (
                <div
                  className="mt-5 flex items-start gap-2.5 rounded-[10px] p-3.5 text-[13px] font-medium"
                  style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-fg)' }}
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.65} />
                  <span>Portal belum terhubung ke server</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-[10px] p-3.5 text-[13px] font-medium"
                  style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger-fg)' }}
                >
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.65} />
                  <span className="tabular-nums">
                    {isLocked
                      ? `Terlalu banyak percobaan. Coba lagi dalam ${lockSeconds} detik.`
                      : errorMsg}
                  </span>
                </div>
              )}

              {mobileHint && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-2.5 rounded-[10px] p-3.5 text-[13px] font-medium"
                  style={{ backgroundColor: 'var(--info-bg)', color: 'var(--info-fg)' }}
                >
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.65} />
                  <span>{mobileHint}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="homeey-username"
                    className="mb-2 block text-[13px] font-medium text-ink"
                  >
                    Nama pengguna atau email
                  </label>
                  <input
                    id="homeey-username"
                    type="text"
                    autoComplete="username"
                    placeholder="pengelola atau master"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={submitting}
                    className="field-control h-11 w-full px-3.5 text-[14px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="homeey-password"
                    className="mb-2 block text-[13px] font-medium text-ink"
                  >
                    Kata sandi
                  </label>
                  <div className="relative">
                    <input
                      id="homeey-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={submitting}
                      className="field-control h-11 w-full pl-3.5 pr-11 text-[14px]"
                    />
                    <button
                      type="button"
                      aria-label={
                        showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                      }
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:text-ink"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.65} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.65} />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || isLocked}
                  className="btn-primary mt-2 flex h-11 w-full items-center justify-center px-6 text-[14px]"
                >
                  <span className="tabular-nums">
                    {submitting
                      ? 'Memeriksa...'
                      : isLocked
                      ? `Tunggu ${lockSeconds} detik`
                      : 'Masuk'}
                  </span>
                </button>
              </form>

              {/* Compact Quick-Fill Bar */}
              <div className="mt-6">
                <div className="flex items-center gap-3 text-[12px] text-muted">
                  <span className="h-px flex-1 bg-surface-high" />
                  <span>Isi cepat akun contoh</span>
                  <span className="h-px flex-1 bg-surface-high" />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  {DEMO_WEB_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.username}
                      type="button"
                      onClick={() => handleQuickFill(acc.username, acc.password)}
                      className="btn-secondary h-10 px-3 text-[13px]"
                    >
                      {SHORT_DEMO_LABELS[acc.username] ?? acc.username}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Minimal Bottom Signature */}
            <div className="flex items-center justify-between text-[12px] text-muted">
              <span>Homeey</span>
              <span>Taman Lestari</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-canvas p-6">
          <div className="skeleton h-12 w-56" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}

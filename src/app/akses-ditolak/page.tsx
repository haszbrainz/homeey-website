'use client';

import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';

function AccessDeniedContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const attempted = searchParams.get('from');

  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas px-5 py-6 sm:px-8">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <BrandLogo />
        <ThemeSwitcher />
      </div>

      <div className="mx-auto my-auto w-full max-w-md py-12">
        <div className="surface-card p-8 text-center">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger-fg)' }}
          >
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-[22px] font-bold tracking-[-0.02em] text-ink">
            Halaman tidak tersedia untuk akun Anda
          </h1>
          <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted">
            Peran akun Anda tidak memiliki akses ke halaman{' '}
            {attempted ? (
              <code className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[13px] font-semibold text-ink">
                {attempted}
              </code>
            ) : (
              'tersebut'
            )}
            . Aktivitas ini dicatat untuk menjaga keamanan kawasan.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => router.replace('/')}
              className="btn-primary inline-flex items-center gap-2 px-5 text-[14px]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali ke beranda saya</span>
            </button>
            <button
              type="button"
              onClick={() => router.replace('/login')}
              className="btn-secondary px-5 text-[14px]"
            >
              Ganti akun
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AksesDitolakPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-canvas">
          <div className="skeleton h-10 w-44" />
        </div>
      }
    >
      <AccessDeniedContent />
    </Suspense>
  );
}

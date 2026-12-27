'use client';

import { DashboardSkeleton } from '@/components/PortalSkeleton';
import { PengelolaPortal } from '@/components/portals/PengelolaPortal';
import { usePortalAuth } from '@/lib/use-portal-auth';

export default function PengelolaPage() {
  const { loading, profile, accessToken } = usePortalAuth(['pengelola', 'master']);

  if (loading || !profile) {
    return (
      <div className="min-h-[100dvh] bg-canvas p-6 sm:p-10">
        <div className="mx-auto max-w-[1200px]">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  return <PengelolaPortal profile={profile} accessToken={accessToken} />;
}

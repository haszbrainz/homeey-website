'use client';

import { DashboardSkeleton } from '@/components/PortalSkeleton';
import { MasterPortal } from '@/components/portals/MasterPortal';
import { usePortalAuth } from '@/lib/use-portal-auth';

export default function MasterPage() {
  const { loading, profile, accessToken } = usePortalAuth(['master']);

  if (loading || !profile) {
    return (
      <div className="min-h-[100dvh] bg-canvas p-6 sm:p-10">
        <div className="mx-auto max-w-[1200px]">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  return <MasterPortal profile={profile} accessToken={accessToken} />;
}

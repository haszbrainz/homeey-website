'use client';

import { DashboardSkeleton } from '@/components/PortalSkeleton';
import { MobileActorPreview } from '@/components/portals/MobileActorPreview';
import { usePortalAuth } from '@/lib/use-portal-auth';

export default function ImpersonatePage() {
  const { loading, profile } = usePortalAuth(['master']);

  if (loading || !profile) {
    return (
      <div className="min-h-[100dvh] bg-canvas p-6 sm:p-10">
        <div className="mx-auto max-w-[1200px]">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  return <MobileActorPreview profile={profile} />;
}

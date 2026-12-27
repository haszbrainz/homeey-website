'use client';

import { DashboardSkeleton } from '@/components/PortalSkeleton';
import { DeveloperPortal } from '@/components/portals/DeveloperPortal';
import { usePortalAuth } from '@/lib/use-portal-auth';

export default function DeveloperPage() {
  const { loading, profile } = usePortalAuth(['developer', 'master']);

  if (loading || !profile) {
    return (
      <div className="min-h-[100dvh] bg-canvas p-6 sm:p-10">
        <div className="mx-auto max-w-[1200px]">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  return <DeveloperPortal profile={profile} />;
}

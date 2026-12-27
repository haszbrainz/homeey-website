'use client';

import { createClient } from '@/lib/supabase/client';
import type { ImpersonationState, Profile } from '@/lib/types';

export function buildActorLabel(
  profile: Profile,
  impersonation?: ImpersonationState | null
): string {
  if (impersonation) {
    return `${impersonation.masterName} (master, sebagai ${impersonation.target.full_name})`;
  }
  return `${profile.full_name} (${profile.role})`;
}

export async function recordClientAudit(params: {
  profile: Profile;
  action: string;
  impersonation?: ImpersonationState | null;
  metadata?: Record<string, unknown>;
}) {
  const supabase = createClient();
  const actorLabel = buildActorLabel(params.profile, params.impersonation);
  const metadata: Record<string, unknown> = {
    ...(params.metadata ?? {}),
    ...(params.impersonation
      ? {
          impersonated_by: params.impersonation.impersonatedBy,
          target_user_id: params.impersonation.target.id,
          target_username: params.impersonation.target.username,
          target_role: params.impersonation.target.role,
        }
      : {}),
  };

  await supabase.from('audit_logs').insert({
    estate_id: params.profile.estate_id,
    actor_id: params.profile.id,
    actor_label: actorLabel,
    action: params.action,
    metadata,
  });
}

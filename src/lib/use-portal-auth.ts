'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Profile, WebRole } from '@/lib/types';

interface PortalAuthState {
  loading: boolean;
  profile: Profile | null;
  accessToken: string | null;
}

export function usePortalAuth(allowedRoles: WebRole[]): PortalAuthState {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<PortalAuthState>({
    loading: true,
    profile: null,
    accessToken: null,
  });

  const allowedKey = allowedRoles.join(',');

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function verify() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        if (active) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }

      const { data: profileData, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (!active) return;

      if (error || !profileData) {
        await supabase.auth.signOut();
        router.replace('/login');
        return;
      }

      const profile = profileData as Profile;

      if (!profile.is_active) {
        await supabase.from('audit_logs').insert({
          estate_id: profile.estate_id,
          actor_id: profile.id,
          actor_label: `${profile.full_name} (${profile.role})`,
          action: `Sesi dihentikan pada ${pathname}: akun nonaktif`,
        });
        await supabase.auth.signOut();
        router.replace('/login?reason=inactive');
        return;
      }

      const allowedList = allowedKey.split(',') as WebRole[];
      if (!allowedList.includes(profile.role as WebRole)) {
        await supabase.from('audit_logs').insert({
          estate_id: profile.estate_id,
          actor_id: profile.id,
          actor_label: `${profile.full_name} (${profile.role})`,
          action: `Akses ditolak ke rute ${pathname}`,
        });
        router.replace(`/akses-ditolak?from=${encodeURIComponent(pathname)}`);
        return;
      }

      setState({
        loading: false,
        profile,
        accessToken: session.access_token,
      });
    }

    verify();

    return () => {
      active = false;
    };
  }, [allowedKey, pathname, router]);

  return state;
}

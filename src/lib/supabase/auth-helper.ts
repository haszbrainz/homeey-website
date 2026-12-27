import type { NextRequest } from 'next/server';
import type { Profile } from '@/lib/types';
import { createAdminSupabaseClient } from './admin';
import { createServerSupabaseClient } from './server';

export interface AuthenticatedCaller {
  userId: string;
  profile: Profile;
}

/**
 * Authenticates an API request from EITHER:
 * 1) `Authorization: Bearer <supabase_access_token>` (Flutter Mobile & Web explicit token)
 * 2) Supabase SSR session cookie (same-origin Next.js browser request)
 */
export async function authenticateApiRequest(
  request: NextRequest
): Promise<AuthenticatedCaller | null> {
  const admin = createAdminSupabaseClient();
  const authHeader = request.headers.get('authorization');

  let userId: string | null = null;

  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const { data, error } = await admin.auth.getUser(token);
      if (!error && data.user) {
        userId = data.user.id;
      }
    }
  }

  if (!userId) {
    try {
      const serverClient = await createServerSupabaseClient();
      const { data, error } = await serverClient.auth.getUser();
      if (!error && data.user) {
        userId = data.user.id;
      }
    } catch {
      return null;
    }
  }

  if (!userId) return null;

  const { data: profile, error: profError } = await admin
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (profError || !profile) return null;

  return {
    userId,
    profile: profile as Profile,
  };
}

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonWithCors, optionsCorsResponse } from '@/lib/cors';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { authenticateApiRequest } from '@/lib/supabase/auth-helper';

const toggleAccountSchema = z.object({
  target_user_id: z.string().uuid('target_user_id harus berupa UUID valid.'),
  is_active: z.boolean(),
});

export async function OPTIONS() {
  return optionsCorsResponse();
}

export async function POST(request: NextRequest) {
  try {
    const caller = await authenticateApiRequest(request);
    if (!caller) {
      return jsonWithCors({ ok: false, error: 'Unauthorized' }, 401);
    }

    const admin = createAdminSupabaseClient();

    if (caller.profile.role !== 'master' || !caller.profile.is_active) {
      await admin.from('audit_logs').insert({
        estate_id: caller.profile.estate_id,
        actor_id: caller.profile.id,
        actor_label: `${caller.profile.full_name} (${caller.profile.role})`,
        action: 'Akses ditolak: mencoba memanggil API toggle-account Master',
      });
      return jsonWithCors(
        { ok: false, error: 'Akses ditolak. Hanya Master Admin yang diizinkan.' },
        403
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = toggleAccountSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonWithCors(
        {
          ok: false,
          error: 'Payload tidak valid.',
          details: parsed.error.flatten().fieldErrors,
        },
        400
      );
    }

    const { target_user_id, is_active } = parsed.data;

    if (target_user_id === caller.userId) {
      return jsonWithCors(
        { ok: false, error: 'Master Admin tidak dapat menonaktifkan akunnya sendiri.' },
        400
      );
    }

    const { data: targetProfile, error: findErr } = await admin
      .from('profiles')
      .select('id, username, full_name, role, estate_id')
      .eq('id', target_user_id)
      .single();

    if (findErr || !targetProfile) {
      return jsonWithCors({ ok: false, error: 'Akun target tidak ditemukan.' }, 404);
    }

    if (targetProfile.role === 'master') {
      return jsonWithCors(
        { ok: false, error: 'Status akun Master tidak dapat diubah dari endpoint ini.' },
        400
      );
    }

    const { error: updateErr } = await admin
      .from('profiles')
      .update({ is_active, updated_at: new Date().toISOString() })
      .eq('id', target_user_id);

    if (updateErr) {
      return jsonWithCors({ ok: false, error: updateErr.message }, 500);
    }

    await admin.from('audit_logs').insert({
      estate_id: targetProfile.estate_id,
      actor_id: caller.profile.id,
      actor_label: `${caller.profile.full_name} (${caller.profile.role})`,
      action: is_active
        ? `Master mengaktifkan akun ${targetProfile.username} (${targetProfile.full_name})`
        : `Master menonaktifkan akun ${targetProfile.username} (${targetProfile.full_name})`,
      metadata: {
        target_user_id,
        target_username: targetProfile.username,
        is_active,
      },
    });

    return jsonWithCors({
      ok: true,
      target_user_id,
      is_active,
    });
  } catch (error) {
    console.error('[POST /api/master/toggle-account]', error);
    return jsonWithCors(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Gagal mengubah status akun.',
      },
      500
    );
  }
}

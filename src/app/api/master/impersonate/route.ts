import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonWithCors, optionsCorsResponse } from '@/lib/cors';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { authenticateApiRequest } from '@/lib/supabase/auth-helper';

const impersonateSchema = z.object({
  target_username: z.string().trim().min(1, 'target_username wajib diisi.'),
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
        action: 'Akses ditolak: mencoba memanggil API impersonate Master',
      });
      return jsonWithCors(
        { ok: false, error: 'Akses ditolak. Hanya Master Admin yang diizinkan.' },
        403
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = impersonateSchema.safeParse(rawBody);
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

    const targetUsername = parsed.data.target_username.toLowerCase();

    const { data: target, error: findErr } = await admin
      .from('profiles')
      .select('id, estate_id, username, full_name, role, unit_code, is_active')
      .eq('username', targetUsername)
      .single();

    if (findErr || !target) {
      return jsonWithCors({ ok: false, error: 'Akun target tidak ditemukan.' }, 404);
    }

    if (target.role === 'master') {
      return jsonWithCors(
        { ok: false, error: 'Tidak perlu impersonasi terhadap akun Master.' },
        400
      );
    }

    if (!target.is_active) {
      return jsonWithCors(
        {
          ok: false,
          error: 'Akun target sedang nonaktif. Aktifkan akun terlebih dahulu sebelum membuka area.',
        },
        400
      );
    }

    const displayName =
      target.full_name.trim() ||
      (target.unit_code ? `Akun Blok ${target.unit_code}` : target.username);

    await admin.from('audit_logs').insert({
      estate_id: target.estate_id,
      actor_id: caller.profile.id,
      actor_label: `${caller.profile.full_name} (master, sebagai ${displayName})`,
      action: `Master membuka area sebagai ${target.username} (${target.role})`,
      metadata: {
        impersonated_by: caller.profile.id,
        target_user_id: target.id,
        target_username: target.username,
        target_role: target.role,
      },
    });

    return jsonWithCors({
      ok: true,
      impersonated_by: caller.profile.id,
      master_name: caller.profile.full_name,
      target: {
        id: target.id,
        estate_id: target.estate_id,
        username: target.username,
        full_name: displayName,
        role: target.role,
        unit_code: target.unit_code,
      },
    });
  } catch (error) {
    console.error('[POST /api/master/impersonate]', error);
    return jsonWithCors(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Gagal memulai mode impersonasi.',
      },
      500
    );
  }
}

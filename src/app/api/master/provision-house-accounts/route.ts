import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonWithCors, optionsCorsResponse } from '@/lib/cors';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { authenticateApiRequest } from '@/lib/supabase/auth-helper';

const provisionSchema = z.object({
  unit_codes: z
    .array(
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z]-\d{2}$/, 'Format kode blok tidak valid (contoh A-01).')
    )
    .min(1, 'Pilih minimal 1 rumah.')
    .max(48, 'Maksimal 48 rumah dalam satu permintaan.'),
  default_password: z
    .string()
    .trim()
    .min(6, 'Kata sandi awal minimal 6 karakter.')
    .max(64)
    .optional(),
});

function buildHouseUsername(unitCode: string): string {
  return `rumah_${unitCode.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
}

export async function OPTIONS() {
  return optionsCorsResponse();
}

export async function POST(request: NextRequest) {
  try {
    const caller = await authenticateApiRequest(request);
    if (!caller) {
      return jsonWithCors({ ok: false, error: 'Sesi masuk tidak valid.' }, 401);
    }

    const admin = createAdminSupabaseClient();

    if (caller.profile.role !== 'master' || !caller.profile.is_active) {
      await admin.from('audit_logs').insert({
        estate_id: caller.profile.estate_id,
        actor_id: caller.profile.id,
        actor_label: `${caller.profile.full_name} (${caller.profile.role})`,
        action: 'Akses ditolak saat mencoba membuat akun rumah permanen',
      });
      return jsonWithCors(
        {
          ok: false,
          error: 'Hanya Master Admin yang dapat membuat akun rumah permanen.',
        },
        403
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = provisionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonWithCors(
        {
          ok: false,
          error: 'Data rumah tidak valid.',
          details: parsed.error.flatten().fieldErrors,
        },
        400
      );
    }

    const requestedCodes = Array.from(new Set(parsed.data.unit_codes));
    const initialPassword = parsed.data.default_password || 'homeey123';
    const estateId = caller.profile.estate_id;

    // Verifikasi kode unit ada di kawasan ini
    const { data: validUnits, error: unitsErr } = await admin
      .from('units')
      .select('unit_code')
      .eq('estate_id', estateId)
      .in('unit_code', requestedCodes);

    if (unitsErr) {
      throw new Error(`Gagal memeriksa daftar rumah: ${unitsErr.message}`);
    }

    const validSet = new Set((validUnits ?? []).map((u) => u.unit_code as string));

    // Ambil akun penghuni yang sudah terdaftar agar tidak menimpa akun berjalan (mis. arif B-12, dewi A-03)
    const { data: existingResidents, error: resErr } = await admin
      .from('profiles')
      .select('unit_code, username')
      .eq('estate_id', estateId)
      .eq('role', 'penghuni')
      .not('unit_code', 'is', null);

    if (resErr) {
      throw new Error(`Gagal membaca akun rumah yang ada: ${resErr.message}`);
    }

    const occupiedUnitMap = new Map<string, string>();
    for (const row of existingResidents ?? []) {
      if (row.unit_code) {
        occupiedUnitMap.set(row.unit_code as string, row.username as string);
      }
    }

    // Daftar user Auth yang sudah ada untuk antisipasi email yang pernah dibuat
    const { data: authList, error: authListErr } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 500,
    });
    if (authListErr) {
      throw new Error(`Gagal memeriksa daftar akun masuk: ${authListErr.message}`);
    }

    const emailToAuthId = new Map<string, string>();
    for (const user of authList.users) {
      if (user.email) {
        emailToAuthId.set(user.email.toLowerCase(), user.id);
      }
    }

    const created: Array<{
      unit_code: string;
      username: string;
      email: string;
      initial_password: string;
    }> = [];
    const skipped: Array<{ unit_code: string; reason: string }> = [];

    for (const unitCode of requestedCodes) {
      if (!validSet.has(unitCode)) {
        skipped.push({ unit_code: unitCode, reason: 'Kode rumah tidak ditemukan di kawasan.' });
        continue;
      }

      const existingUsername = occupiedUnitMap.get(unitCode);
      if (existingUsername) {
        skipped.push({
          unit_code: unitCode,
          reason: `Sudah memiliki akun permanen (${existingUsername}).`,
        });
        continue;
      }

      const username = buildHouseUsername(unitCode);
      const email = `${username}@homeey.app`;

      let uid = emailToAuthId.get(email.toLowerCase());
      if (!uid) {
        const { data: newUser, error: createErr } = await admin.auth.admin.createUser({
          email,
          password: initialPassword,
          email_confirm: true,
          user_metadata: {
            username,
            full_name: '',
            role: 'penghuni',
            unit_code: unitCode,
          },
        });
        if (createErr || !newUser.user) {
          throw new Error(`Gagal membuat akun rumah ${unitCode}: ${createErr?.message}`);
        }
        uid = newUser.user.id;
      } else {
        await admin.auth.admin.updateUserById(uid, {
          password: initialPassword,
          email_confirm: true,
        });
      }

      const { error: profErr } = await admin.from('profiles').upsert(
        {
          id: uid,
          estate_id: estateId,
          username,
          full_name: '',
          role: 'penghuni',
          unit_code: unitCode,
          phone_wa: null,
          resident_email: null,
          resident_type: 'pemilik',
          is_resident_profile_complete: false,
          moved_in_at: null,
          is_active: true,
          consent_sensor: false,
          consent_developer_tech: true,
          consent_wa: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (profErr) {
        throw new Error(`Gagal menyimpan profil rumah ${unitCode}: ${profErr.message}`);
      }

      created.push({
        unit_code: unitCode,
        username,
        email,
        initial_password: initialPassword,
      });
    }

    if (created.length > 0) {
      const codesSummary = created.map((c) => `Blok ${c.unit_code}`).join(', ');
      await admin.from('audit_logs').insert({
        estate_id: estateId,
        actor_id: caller.profile.id,
        actor_label: `${caller.profile.full_name} (master)`,
        action: `Membuat ${created.length} akun rumah permanen (${codesSummary})`,
        metadata: {
          created_units: created.map((c) => c.unit_code),
        },
      });
    }

    return jsonWithCors({
      ok: true,
      created,
      skipped,
    });
  } catch (error) {
    console.error('[POST /api/master/provision-house-accounts]', error);
    return jsonWithCors(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat membuat akun rumah permanen.',
      },
      500
    );
  }
}

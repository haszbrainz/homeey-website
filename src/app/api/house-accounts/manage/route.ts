import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonWithCors, optionsCorsResponse } from '@/lib/cors';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { authenticateApiRequest } from '@/lib/supabase/auth-helper';

const PROTECTED_DEMO_USERNAMES = new Set(['arif', 'dewi']);

const manageHouseAccountSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('set_initial_password'),
    unit_code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]-\d{2}$/, 'Format blok rumah tidak valid (contoh A-01).'),
    custom_password: z
      .string()
      .trim()
      .min(6, 'Kata sandi minimal 6 karakter.')
      .max(64, 'Kata sandi maksimal 64 karakter.')
      .optional()
      .or(z.literal('')),
  }),
  z.object({
    action: z.literal('vacate_and_reset'),
    unit_code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]-\d{2}$/, 'Format blok rumah tidak valid (contoh A-01).'),
    reason: z.string().trim().max(160).optional(),
    custom_password: z
      .string()
      .trim()
      .min(6, 'Kata sandi minimal 6 karakter.')
      .max(64, 'Kata sandi maksimal 64 karakter.')
      .optional()
      .or(z.literal('')),
  }),
]);

function generateReadableTempPassword(unitCode: string): string {
  const cleanUnit = unitCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const randomNum = crypto.randomInt(1000, 10000);
  return `Homeey-${cleanUnit}-${randomNum}`;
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

    if (
      !caller.profile.is_active ||
      (caller.profile.role !== 'master' && caller.profile.role !== 'pengelola')
    ) {
      await admin.from('audit_logs').insert({
        estate_id: caller.profile.estate_id,
        actor_id: caller.profile.id,
        actor_label: `${caller.profile.full_name} (${caller.profile.role})`,
        action: 'Akses ditolak saat mencoba mengelola akun rumah',
      });
      return jsonWithCors(
        {
          ok: false,
          error: 'Hanya Admin Utama atau Pengelola yang dapat mengelola akses akun rumah.',
        },
        403
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = manageHouseAccountSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonWithCors(
        {
          ok: false,
          error: 'Permintaan tidak valid. Periksa blok rumah atau panjang sandi (minimal 6 karakter).',
          details: parsed.error.flatten().fieldErrors,
        },
        400
      );
    }

    const payload = parsed.data;
    const { unit_code } = payload;

    // Cari akun penghuni permanen untuk unit terkait
    let query = admin
      .from('profiles')
      .select(
        'id, estate_id, username, full_name, role, unit_code, phone_wa, resident_email, resident_type, is_resident_profile_complete, moved_in_at, created_at, is_active'
      )
      .eq('role', 'penghuni')
      .eq('unit_code', unit_code);

    if (caller.profile.role === 'pengelola') {
      query = query.eq('estate_id', caller.profile.estate_id);
    }

    const { data: target, error: findErr } = await query.maybeSingle();

    if (findErr || !target) {
      return jsonWithCors(
        {
          ok: false,
          error: `Akun rumah permanen untuk Blok ${unit_code} belum ditemukan.`,
        },
        404
      );
    }

    const customPass = payload.custom_password?.trim();
    const temporaryPassword =
      customPass && customPass.length >= 6
        ? customPass
        : generateReadableTempPassword(unit_code);
    const nowIso = new Date().toISOString();
    const actorLabel = `${caller.profile.full_name} (${caller.profile.role})`;

    if (payload.action === 'set_initial_password') {
      const isOccupied =
        Boolean(target.is_resident_profile_complete) &&
        Boolean((target.full_name ?? '').trim());

      if (isOccupied) {
        return jsonWithCors(
          {
            ok: false,
            error: `Blok ${unit_code} saat ini sudah dihuni. Gunakan tindakan kosongkan akun rumah jika terjadi serah terima ke penghuni baru.`,
          },
          400
        );
      }

      const { error: authErr } = await admin.auth.admin.updateUserById(target.id, {
        password: temporaryPassword,
        email_confirm: true,
      });

      if (authErr) {
        throw new Error(`Gagal memperbarui sandi awal: ${authErr.message}`);
      }

      await admin
        .from('profiles')
        .update({ updated_at: nowIso })
        .eq('id', target.id);

      await admin.from('audit_logs').insert({
        estate_id: target.estate_id,
        actor_id: caller.profile.id,
        actor_label: actorLabel,
        action: `Mengatur sandi awal sementara untuk akun rumah Blok ${unit_code} (${target.username})`,
        metadata: {
          unit_code,
          target_username: target.username,
          custom_password_used: Boolean(customPass),
        },
      });

      return jsonWithCors({
        ok: true,
        action: 'set_initial_password',
        unit_code,
        username: target.username,
        email: `${target.username}@homeey.app`,
        temporary_password: temporaryPassword,
      });
    }

    // Action: vacate_and_reset
    if (PROTECTED_DEMO_USERNAMES.has(String(target.username).toLowerCase())) {
      return jsonWithCors(
        {
          ok: false,
          error: `Akun simulasi ${target.username} (Blok ${unit_code}) dipertahankan utuh untuk demo. Silakan uji alur kosongkan akun pada unit lain seperti Blok A-01 atau A-02.`,
        },
        400
      );
    }

    const previousName = (target.full_name ?? '').trim();
    const handoverReason = payload.reason?.trim() || 'Pindah tangan / jual beli rumah';

    // 1. Arsipkan penghuni lama di unit_occupant_history (ended_at = now)
    const { data: openHistoryRows } = await admin
      .from('unit_occupant_history')
      .select('id, handover_note')
      .eq('estate_id', target.estate_id)
      .eq('unit_code', unit_code)
      .is('ended_at', null);

    if (openHistoryRows && openHistoryRows.length > 0) {
      for (const row of openHistoryRows) {
        const existingNote = (row.handover_note ?? '').trim();
        const combinedNote = existingNote
          ? `${existingNote} (${handoverReason})`
          : handoverReason;
        await admin
          .from('unit_occupant_history')
          .update({
            ended_at: nowIso,
            handover_note: combinedNote,
          })
          .eq('id', row.id);
      }
    } else if (previousName) {
      await admin.from('unit_occupant_history').insert({
        estate_id: target.estate_id,
        profile_id: target.id,
        unit_code,
        occupant_name: previousName,
        resident_type: target.resident_type || 'pemilik',
        contact_email: target.resident_email ?? null,
        contact_phone: target.phone_wa ?? null,
        started_at: target.moved_in_at ?? target.created_at ?? nowIso,
        ended_at: nowIso,
        handover_note: handoverReason,
      });
    }

    // 2. Kosongkan detail penghuni di profiles (riwayat perbaikan & Rapor Rumah tetap utuh!)
    const { error: vacateErr } = await admin
      .from('profiles')
      .update({
        full_name: '',
        resident_email: null,
        phone_wa: null,
        resident_type: 'pemilik',
        is_resident_profile_complete: false,
        moved_in_at: null,
        updated_at: nowIso,
      })
      .eq('id', target.id);

    if (vacateErr) {
      throw new Error(`Gagal mengosongkan profil penghuni: ${vacateErr.message}`);
    }

    // 3. Buat sandi sementara baru lewat Supabase Admin API
    const { error: passErr } = await admin.auth.admin.updateUserById(target.id, {
      password: temporaryPassword,
      email_confirm: true,
    });

    if (passErr) {
      throw new Error(`Profil dikosongkan, namun gagal mengatur sandi baru: ${passErr.message}`);
    }

    // 4. Catat ke audit log (tanpa menyimpan sandi dalam log)
    await admin.from('audit_logs').insert({
      estate_id: target.estate_id,
      actor_id: caller.profile.id,
      actor_label: actorLabel,
      action: `Mengosongkan akun rumah Blok ${unit_code}${
        previousName ? ` dari ${previousName}` : ''
      } dan membuat sandi sementara baru (${handoverReason})`,
      metadata: {
        unit_code,
        target_username: target.username,
        archived_occupant: previousName || null,
        reason: handoverReason,
      },
    });

    return jsonWithCors({
      ok: true,
      action: 'vacate_and_reset',
      unit_code,
      username: target.username,
      email: `${target.username}@homeey.app`,
      temporary_password: temporaryPassword,
      archived_occupant: previousName || null,
    });
  } catch (error) {
    console.error('[POST /api/house-accounts/manage]', error);
    return jsonWithCors(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat mengelola akun rumah.',
      },
      500
    );
  }
}

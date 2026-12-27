import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonWithCors, optionsCorsResponse } from '@/lib/cors';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { authenticateApiRequest } from '@/lib/supabase/auth-helper';
import type { Estate, Profile, Ticket, WaEventType } from '@/lib/types';
import { dispatchWhatsappMessage, getActiveWaProvider } from '@/lib/whatsapp';
import {
  buildHouseRecapMessage,
  buildResidentTicketMessage,
  buildSosMessage,
  buildStaffTicketMessage,
  buildTicketRecapMessage,
  humanizeFallbackRecap,
} from '@/lib/whatsapp-messages';

const notifySchema = z
  .object({
    event: z.enum([
      'ticket_created',
      'ticket_assigned',
      'ticket_started',
      'ticket_finished',
      'ticket_reopened',
      'ticket_confirmed',
      'sos_alert',
      'house_recap',
      'ticket_recap',
    ]),
    entity_id: z.string().uuid('entity_id harus berupa UUID yang valid.').optional(),
    message: z.string().trim().min(5).max(2000).optional(),
  })
  .superRefine((data, ctx) => {
    const isRecap = data.event === 'house_recap' || data.event === 'ticket_recap';
    if (isRecap) {
      if (!data.message && !data.entity_id && data.event === 'ticket_recap') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['message'],
          message: 'Sertakan message atau entity_id untuk rekap laporan.',
        });
      }
    } else if (!data.entity_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['entity_id'],
        message: 'entity_id wajib berupa UUID yang valid untuk event ini.',
      });
    }
  });

interface RecipientPlan {
  phone: string;
  role: string;
  message: string;
  skipForConsent?: boolean;
}

export async function OPTIONS() {
  return optionsCorsResponse();
}

export async function POST(request: NextRequest) {
  try {
    const caller = await authenticateApiRequest(request);
    if (!caller) {
      return jsonWithCors({ ok: false, error: 'Unauthorized: token JWT tidak valid.' }, 401);
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = notifySchema.safeParse(rawBody);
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

    const { event, entity_id, message } = parsed.data;
    const admin = createAdminSupabaseClient();
    const provider = getActiveWaProvider();
    const plans: RecipientPlan[] = [];
    let estateId: string | null = caller.profile.estate_id;

    if (event === 'house_recap' || event === 'ticket_recap') {
      // Query ulang profil pemanggil by id agar selalu membaca phone_wa & consent_wa terbaru tanpa cache
      const { data: freshProfileData } = await admin
        .from('profiles')
        .select('id, estate_id, full_name, role, unit_code, phone_wa, consent_wa')
        .eq('id', caller.profile.id)
        .single();

      const freshProfile = (freshProfileData ?? caller.profile) as Pick<
        Profile,
        'id' | 'estate_id' | 'full_name' | 'role' | 'unit_code' | 'phone_wa' | 'consent_wa'
      >;
      estateId = freshProfile.estate_id;
      const targetPhone = (freshProfile.phone_wa ?? '').trim();

      if (!targetPhone) {
        return jsonWithCors({
          ok: true,
          skipped: true,
          provider,
          status: 'skipped_no_recipient',
          log_id: null,
        });
      }

      const { data: estateData } = await admin
        .from('estates')
        .select('name')
        .eq('id', freshProfile.estate_id)
        .maybeSingle();
      const estateName = estateData?.name ?? 'Taman Lestari';

      let naturalRecap = '';

      const safeResidentName =
        freshProfile.full_name.trim() ||
        (freshProfile.unit_code ? `Penghuni Blok ${freshProfile.unit_code}` : 'Bapak/Ibu');

      if (event === 'house_recap' && freshProfile.unit_code) {
        const [{ data: unitRow }, { data: unitTickets }] = await Promise.all([
          admin
            .from('units')
            .select('warranty_end_date')
            .eq('estate_id', freshProfile.estate_id)
            .eq('unit_code', freshProfile.unit_code)
            .maybeSingle(),
          admin
            .from('tickets')
            .select('*')
            .eq('estate_id', freshProfile.estate_id)
            .eq('unit_code', freshProfile.unit_code)
            .order('created_at', { ascending: false }),
        ]);

        naturalRecap = buildHouseRecapMessage({
          residentName: safeResidentName,
          estateName,
          unitCode: freshProfile.unit_code,
          warrantyEndDate: unitRow?.warranty_end_date,
          tickets: (unitTickets ?? []) as Ticket[],
        });
      } else if (event === 'ticket_recap' && entity_id) {
        const { data: ticketRow } = await admin
          .from('tickets')
          .select('*')
          .eq('id', entity_id)
          .maybeSingle();

        if (ticketRow) {
          naturalRecap = buildTicketRecapMessage({
            residentName: safeResidentName,
            estateName,
            ticket: ticketRow as Ticket,
          });
        }
      }

      if (!naturalRecap) {
        naturalRecap = humanizeFallbackRecap(
          message ?? 'Informasi terbaru rumah Anda sudah tersedia di aplikasi Homeey.',
          safeResidentName
        );
      }

      plans.push({
        phone: targetPhone,
        role: freshProfile.role,
        message: naturalRecap,
        skipForConsent: freshProfile.consent_wa === false,
      });
    } else if (event === 'sos_alert') {
      const { data: report, error: reportError } = await admin
        .from('safety_reports')
        .select('*')
        .eq('id', entity_id!)
        .single();

      if (reportError || !report) {
        return jsonWithCors({ ok: false, error: 'Laporan keselamatan tidak ditemukan.' }, 404);
      }

      estateId = report.estate_id;
      const { data: estate } = await admin
        .from('estates')
        .select('*')
        .eq('id', report.estate_id)
        .single();

      const estateRow = estate as Estate | null;
      const sosMsg = buildSosMessage({
        reportType: report.report_type,
        targetLocation: report.target_location,
        description: report.description,
      });

      if (estateRow?.security_phone) {
        plans.push({
          phone: estateRow.security_phone,
          role: 'keamanan',
          message: sosMsg,
        });
      }
      if (estateRow?.manager_phone) {
        plans.push({
          phone: estateRow.manager_phone,
          role: 'pengelola',
          message: sosMsg,
        });
      }
    } else {
      const { data: ticketData, error: ticketError } = await admin
        .from('tickets')
        .select('*')
        .eq('id', entity_id!)
        .single();

      if (ticketError || !ticketData) {
        return jsonWithCors({ ok: false, error: 'Laporan tidak ditemukan.' }, 404);
      }

      const ticket = ticketData as Ticket;
      estateId = ticket.estate_id;

      const [{ data: estateData }, { data: reporterData }, { data: techData }] =
        await Promise.all([
          admin.from('estates').select('*').eq('id', ticket.estate_id).single(),
          ticket.reporter_id
            ? admin.from('profiles').select('*').eq('id', ticket.reporter_id).maybeSingle()
            : admin
                .from('profiles')
                .select('*')
                .eq('estate_id', ticket.estate_id)
                .eq('unit_code', ticket.unit_code)
                .eq('role', 'penghuni')
                .maybeSingle(),
          ticket.technician_id
            ? admin.from('profiles').select('*').eq('id', ticket.technician_id).maybeSingle()
            : Promise.resolve({ data: null }),
        ]);

      const estate = estateData as Estate | null;
      const estateName = estate?.name ?? 'Taman Lestari';
      const reporter = reporterData as Profile | null;
      const technician = techData as Profile | null;
      const residentName =
        reporter?.full_name?.trim() || `Penghuni Blok ${ticket.unit_code}`;
      const techName = ticket.technician_name || technician?.full_name || 'teknisi kami';

      const buildResidentPlan = (msg: string) => {
        if (!reporter?.phone_wa) return;
        plans.push({
          phone: reporter.phone_wa,
          role: 'penghuni',
          message: msg,
          skipForConsent: reporter.consent_wa === false,
        });
      };

      const eventTyped = event as Exclude<
        WaEventType,
        'sos_alert' | 'house_recap' | 'ticket_recap'
      >;

      switch (eventTyped) {
        case 'ticket_created': {
          buildResidentPlan(
            buildResidentTicketMessage({
              event: 'ticket_created',
              residentName,
              estateName,
              ticket,
            })
          );
          if (estate?.manager_phone) {
            plans.push({
              phone: estate.manager_phone,
              role: 'pengelola',
              message: buildStaffTicketMessage({
                event: 'ticket_created',
                recipientRole: 'pengelola',
                residentName: reporter?.full_name?.trim() || undefined,
                ticket,
              }),
            });
          }
          break;
        }
        case 'ticket_assigned': {
          buildResidentPlan(
            buildResidentTicketMessage({
              event: 'ticket_assigned',
              residentName,
              estateName,
              ticket,
              technicianName: techName,
            })
          );
          if (technician?.phone_wa) {
            plans.push({
              phone: technician.phone_wa,
              role: 'teknisi',
              message: buildStaffTicketMessage({
                event: 'ticket_assigned',
                recipientRole: 'teknisi',
                recipientName: technician.full_name,
                ticket,
              }),
            });
          }
          break;
        }
        case 'ticket_started': {
          buildResidentPlan(
            buildResidentTicketMessage({
              event: 'ticket_started',
              residentName,
              estateName,
              ticket,
              technicianName: techName,
            })
          );
          break;
        }
        case 'ticket_finished': {
          buildResidentPlan(
            buildResidentTicketMessage({
              event: 'ticket_finished',
              residentName,
              estateName,
              ticket,
              technicianName: techName,
            })
          );
          break;
        }
        case 'ticket_reopened': {
          if (technician?.phone_wa) {
            plans.push({
              phone: technician.phone_wa,
              role: 'teknisi',
              message: buildStaffTicketMessage({
                event: 'ticket_reopened',
                recipientRole: 'teknisi',
                recipientName: technician.full_name,
                ticket,
              }),
            });
          }
          if (estate?.manager_phone) {
            plans.push({
              phone: estate.manager_phone,
              role: 'pengelola',
              message: buildStaffTicketMessage({
                event: 'ticket_reopened',
                recipientRole: 'pengelola',
                ticket,
                technicianName: techName,
              }),
            });
          }
          break;
        }
        case 'ticket_confirmed': {
          buildResidentPlan(
            buildResidentTicketMessage({
              event: 'ticket_confirmed',
              residentName,
              estateName,
              ticket,
            })
          );
          break;
        }
      }
    }

    if (plans.length === 0) {
      return jsonWithCors({
        ok: true,
        skipped: true,
        provider,
        status: 'skipped_no_recipient',
        log_id: null,
      });
    }

    const logResults: Array<{
      id: string | null;
      status: string;
      role: string;
      phone: string;
    }> = [];

    for (const plan of plans) {
      if (plan.skipForConsent) {
        const { data: inserted } = await admin
          .from('whatsapp_logs')
          .insert({
            estate_id: estateId,
            event_type: event,
            recipient_phone: plan.phone,
            recipient_role: plan.role,
            provider,
            message_body: plan.message,
            status: 'skipped_consent',
            provider_response: { reason: 'Pengguna mematikan kabar WhatsApp' },
          })
          .select('id')
          .single();

        logResults.push({
          id: inserted?.id ?? null,
          status: 'skipped_consent',
          role: plan.role,
          phone: plan.phone,
        });
        continue;
      }

      const dispatch = await dispatchWhatsappMessage({
        phone: plan.phone,
        message: plan.message,
      });

      const { data: inserted } = await admin
        .from('whatsapp_logs')
        .insert({
          estate_id: estateId,
          event_type: event,
          recipient_phone: plan.phone,
          recipient_role: plan.role,
          provider: dispatch.provider,
          message_body: plan.message,
          status: dispatch.status,
          provider_response: dispatch.providerResponse,
        })
        .select('id')
        .single();

      logResults.push({
        id: inserted?.id ?? null,
        status: dispatch.status,
        role: plan.role,
        phone: plan.phone,
      });
    }

    const primary = logResults[0];
    return jsonWithCors({
      ok: true,
      skipped: primary?.status === 'skipped_consent',
      provider,
      status: primary?.status ?? 'mocked',
      log_id: primary?.id ?? null,
      dispatches: logResults,
    });
  } catch (error) {
    console.error('[POST /api/whatsapp/notify]', error);
    return jsonWithCors(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat memproses notifikasi WhatsApp.',
      },
      500
    );
  }
}

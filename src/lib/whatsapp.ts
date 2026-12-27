import type { WaProvider } from './types';

export interface WaDispatchResult {
  provider: WaProvider;
  status: 'sent' | 'mocked' | 'failed';
  providerResponse: Record<string, unknown>;
}

export function getActiveWaProvider(): WaProvider {
  const raw = (process.env.WA_PROVIDER ?? 'mock').trim().toLowerCase();
  if (raw === 'meta_cloud' || raw === 'fonnte' || raw === 'waha' || raw === 'mock') {
    return raw;
  }
  return 'mock';
}

export function sanitizeWaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

export async function dispatchWhatsappMessage(params: {
  phone: string;
  message: string;
}): Promise<WaDispatchResult> {
  const provider = getActiveWaProvider();
  const normalizedPhone = sanitizeWaPhone(params.phone);

  if (provider === 'mock') {
    return {
      provider: 'mock',
      status: 'mocked',
      providerResponse: {
        mocked: true,
        target: normalizedPhone,
        simulated_at: new Date().toISOString(),
      },
    };
  }

  try {
    if (provider === 'meta_cloud') {
      const phoneNumberId = process.env.META_WA_PHONE_NUMBER_ID;
      const accessToken = process.env.META_WA_ACCESS_TOKEN;
      const apiVersion = process.env.META_WA_API_VERSION || 'v21.0';

      if (!phoneNumberId || !accessToken) {
        return {
          provider,
          status: 'failed',
          providerResponse: {
            error: 'META_WA_PHONE_NUMBER_ID atau META_WA_ACCESS_TOKEN belum dikonfigurasi.',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: normalizedPhone,
          type: 'text',
          text: { body: params.message },
        }),
        signal: AbortSignal.timeout(5000),
      });

      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;

      if (response.ok) {
        return { provider, status: 'sent', providerResponse: body };
      }

      // Fallback ke template hello_world jika di luar jendela layanan 24 jam Meta Cloud API
      const errObj = body.error as Record<string, unknown> | undefined;
      if (errObj?.code === 131047) {
        const fallbackRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizedPhone,
            type: 'template',
            template: {
              name: 'hello_world',
              language: { code: 'en_US' },
            },
          }),
          signal: AbortSignal.timeout(5000),
        });
        const fallbackBody = (await fallbackRes.json().catch(() => ({}))) as Record<
          string,
          unknown
        >;
        return {
          provider,
          status: fallbackRes.ok ? 'sent' : 'failed',
          providerResponse: { fallback_template: true, response: fallbackBody },
        };
      }

      return {
        provider,
        status: 'failed',
        providerResponse: { http_status: response.status, body },
      };
    }

    if (provider === 'fonnte') {
      const token = (process.env.FONNTE_TOKEN ?? '').trim();
      if (!token) {
        return {
          provider,
          status: 'failed',
          providerResponse: { error: 'FONNTE_TOKEN belum dikonfigurasi.' },
        };
      }

      const form = new URLSearchParams();
      form.set('target', normalizedPhone);
      form.set('message', params.message);
      form.set('countryCode', '62');

      const response = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: token,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
        signal: AbortSignal.timeout(7000),
      });

      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      const isSuccess = response.ok && body.status === true;
      return {
        provider,
        status: isSuccess ? 'sent' : 'failed',
        providerResponse: { http_status: response.status, body },
      };
    }

    if (provider === 'waha') {
      const baseUrl = (process.env.WAHA_BASE_URL || 'http://localhost:3001').replace(/\/$/, '');
      const apiKey = process.env.WAHA_API_KEY;
      const session = process.env.WAHA_SESSION || 'default';

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (apiKey) {
        headers['X-Api-Key'] = apiKey;
      }

      const response = await fetch(`${baseUrl}/api/sendText`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          chatId: `${normalizedPhone}@c.us`,
          text: params.message,
          session,
        }),
        signal: AbortSignal.timeout(5000),
      });

      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      return {
        provider,
        status: response.ok ? 'sent' : 'failed',
        providerResponse: { http_status: response.status, body },
      };
    }

    return {
      provider: 'mock',
      status: 'mocked',
      providerResponse: { mocked: true },
    };
  } catch (error) {
    return {
      provider,
      status: 'failed',
      providerResponse: {
        error: error instanceof Error ? error.message : 'Network error saat mengirim WhatsApp.',
      },
    };
  }
}

import { normalizePhone } from './storeData.ts';

export interface SendSmsInput {
  to: string;
  message: string;
  idempotencyKey?: string;
}

export interface SendSmsResult {
  sent: boolean;
  provider: 'kavenegar' | 'smsir' | 'webhook' | 'sandbox-preview';
  messageId?: string;
  previewBody: string;
  errorMessage?: string;
}

function getSmsConfig() {
  const apiKey = (process.env.SMS_API_KEY || '').trim();
  const providerRaw = (process.env.SMS_PROVIDER || '').trim().toLowerCase();
  const sender = (process.env.SMS_SENDER || '').trim();
  const webhookUrl = (process.env.SMS_WEBHOOK_URL || '').trim();

  const provider: 'kavenegar' | 'smsir' | 'webhook' | 'sandbox-preview' =
    providerRaw === 'kavenegar' && apiKey
      ? 'kavenegar'
      : providerRaw === 'smsir' && apiKey
      ? 'smsir'
      : webhookUrl
      ? 'webhook'
      : 'sandbox-preview';

  return {
    apiKey,
    provider,
    sender,
    webhookUrl,
    configured: provider !== 'sandbox-preview',
  };
}

export function getSmsProviderStatus() {
  const cfg = getSmsConfig();
  return {
    smsConfigured: cfg.configured,
    provider: cfg.provider,
    sender: cfg.sender || null,
  };
}

export async function sendSmsMessage(input: SendSmsInput): Promise<SendSmsResult> {
  const phone = normalizePhone(input.to);
  const message = String(input.message || '').trim();
  const cfg = getSmsConfig();

  if (!/^09\d{9}$/.test(phone)) {
    return {
      sent: false,
      provider: cfg.provider,
      previewBody: message,
      errorMessage: 'شماره موبایل برای ارسال پیامک معتبر نیست.',
    };
  }

  if (!cfg.configured) {
    return {
      sent: false,
      provider: 'sandbox-preview',
      previewBody: message,
      errorMessage: 'SMS_API_KEY در تنظیمات سرور ثبت نشده است (پیش‌نمایش آزمایشی).',
    };
  }

  try {
    if (cfg.provider === 'kavenegar') {
      const form = new URLSearchParams({
        receptor: phone,
        message,
        ...(cfg.sender ? { sender: cfg.sender } : {}),
      });
      const res = await fetch(
        `https://api.kavenegar.com/v1/${encodeURIComponent(cfg.apiKey)}/sms/send.json`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        entries?: Array<{ messageid?: number | string }>;
        return?: { message?: string };
      };
      if (res.ok && Array.isArray(data.entries) && data.entries[0]) {
        return {
          sent: true,
          provider: 'kavenegar',
          messageId: String(data.entries[0].messageid || ''),
          previewBody: message,
        };
      }
      return {
        sent: false,
        provider: 'kavenegar',
        previewBody: message,
        errorMessage: data?.return?.message || `Kavenegar HTTP ${res.status}`,
      };
    }

    if (cfg.provider === 'smsir') {
      const res = await fetch('https://api.sms.ir/v1/send/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': cfg.apiKey,
        },
        body: JSON.stringify({
          lineNumber: cfg.sender ? Number(cfg.sender) : undefined,
          messageText: message,
          mobiles: [phone],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: number;
        message?: string;
        data?: { packId?: string };
      };
      if (res.ok && data.status === 1) {
        return {
          sent: true,
          provider: 'smsir',
          messageId: data.data?.packId ? String(data.data.packId) : undefined,
          previewBody: message,
        };
      }
      return {
        sent: false,
        provider: 'smsir',
        previewBody: message,
        errorMessage: data?.message || `SMS.ir HTTP ${res.status}`,
      };
    }

    if (cfg.provider === 'webhook' && cfg.webhookUrl) {
      const res = await fetch(cfg.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
        },
        body: JSON.stringify({
          to: phone,
          message,
          sender: cfg.sender || undefined,
          idempotencyKey: input.idempotencyKey,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; messageId?: string; error?: string };
      if (res.ok) {
        return {
          sent: true,
          provider: 'webhook',
          messageId: data.id || data.messageId,
          previewBody: message,
        };
      }
      return {
        sent: false,
        provider: 'webhook',
        previewBody: message,
        errorMessage: data?.error || `SMS Webhook HTTP ${res.status}`,
      };
    }
  } catch (err) {
    return {
      sent: false,
      provider: cfg.provider,
      previewBody: message,
      errorMessage: err instanceof Error ? err.message : 'خطا در اتصال به سرویس پیامک',
    };
  }

  return {
    sent: false,
    provider: 'sandbox-preview',
    previewBody: message,
    errorMessage: 'پیکربندی سرویس پیامک ناقص است.',
  };
}

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const RESEND_API_URL = 'https://api.resend.com/emails';
const RESEND_TIMEOUT_MS = 10_000;
const DEFAULT_FROM_EMAIL = 'NTS Hoteles <onboarding@resend.dev>';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

interface ResendErrorPayload {
  message?: unknown;
}

/**
 * Envío de correos transaccionales mediante la API HTTP de Resend.
 * Se usa `fetch` nativo para no añadir dependencias.
 */
@Injectable()
export class MailService {
  constructor(private readonly configService: ConfigService) {}

  async sendEmail(message: EmailMessage): Promise<void> {
    const apiKey = this.configService.get<string>('RESEND_API_KEY')?.trim();
    if (!apiKey) {
      throw new Error('RESEND_API_KEY no está configurada');
    }

    const from =
      this.configService
        .get<string>('RESEND_FROM_EMAIL', DEFAULT_FROM_EMAIL)
        ?.trim() || DEFAULT_FROM_EMAIL;

    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    });

    if (!response.ok) {
      let detail = '';
      try {
        const payload = (await response.json()) as ResendErrorPayload;
        if (typeof payload.message === 'string') {
          detail = payload.message;
        }
      } catch {
        // La respuesta de error no era JSON; se conserva solo el código HTTP.
      }
      throw new Error(
        `Resend respondió ${response.status}${detail ? `: ${detail}` : ''}`,
      );
    }
  }
}

import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MailService } from './mail.service.js';

const message = {
  to: 'user@nts.local',
  subject: 'Código de recuperación',
  html: '<p>12345</p>',
  text: '12345',
};

describe('MailService', () => {
  let service: MailService;
  let configValues: Record<string, string | undefined>;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    configValues = {
      RESEND_API_KEY: 're_test_key',
      RESEND_FROM_EMAIL: 'NTS <no-reply@example.com>',
    };
    const configService = {
      get: (key: string, defaultValue?: string) =>
        configValues[key] ?? defaultValue,
    };
    service = new MailService(configService as unknown as ConfigService);

    fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 'email-id' }),
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('envía el correo a través de la API de Resend', async () => {
    await service.sendEmail(message);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer re_test_key',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(init.body as string)).toEqual({
      from: 'NTS <no-reply@example.com>',
      to: ['user@nts.local'],
      subject: 'Código de recuperación',
      html: '<p>12345</p>',
      text: '12345',
    });
  });

  it('lanza error si falta RESEND_API_KEY y no llama a la API', async () => {
    configValues.RESEND_API_KEY = undefined;

    await expect(service.sendEmail(message)).rejects.toThrow(
      'RESEND_API_KEY no está configurada',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lanza error con el detalle cuando Resend responde con error', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ message: 'Domain not verified' }),
    });

    await expect(service.sendEmail(message)).rejects.toThrow(
      'Resend respondió 403: Domain not verified',
    );
  });
});

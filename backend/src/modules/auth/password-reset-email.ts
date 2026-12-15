export interface PasswordResetEmailContent {
  subject: string;
  html: string;
  text: string;
}

/** Plantilla del correo con el código de verificación de 5 dígitos. */
export function buildPasswordResetEmail(
  code: string,
  expiresInMinutes: number,
): PasswordResetEmailContent {
  const subject = 'Código para restablecer tu contraseña';
  const text = [
    'Recibimos una solicitud para restablecer la contraseña de tu cuenta.',
    '',
    `Tu código de verificación es: ${code}`,
    '',
    `El código vence en ${expiresInMinutes} minutos y solo puede usarse una vez.`,
    'Si no solicitaste este cambio, ignora este correo; tu contraseña no cambiará.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background-color:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <div style="max-width:480px;margin:0 auto;background-color:#ffffff;border-radius:8px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;color:#111827;">Restablece tu contraseña</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">
        Recibimos una solicitud para restablecer la contraseña de tu cuenta. Usa este código de verificación:
      </p>
      <p style="margin:0 0 16px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:8px;color:#111827;">${code}</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">
        El código vence en ${expiresInMinutes} minutos y solo puede usarse una vez.
      </p>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#6b7280;">
        Si no solicitaste este cambio, ignora este correo; tu contraseña no cambiará.
      </p>
    </div>
  </body>
</html>`;

  return { subject, html, text };
}

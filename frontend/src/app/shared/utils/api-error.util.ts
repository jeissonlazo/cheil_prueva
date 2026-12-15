import { HttpErrorResponse } from '@angular/common/http';

interface ApiErrorBody {
  message?: string | string[];
  error?: string;
}

/** Extrae un mensaje comprensible de un error HTTP (formato NestJS). */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }

  if (error.status === 0) {
    return 'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.';
  }

  if (error.status === 401) {
    return 'Credenciales inválidas. Revisa tu correo electrónico y tu contraseña.';
  }

  if (error.status === 429) {
    return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.';
  }

  const body = error.error as ApiErrorBody | null;
  if (body) {
    if (typeof body.message === 'string' && body.message.trim()) {
      return body.message;
    }
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message.join(' ');
    }
  }

  return fallback;
}

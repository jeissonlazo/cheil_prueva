import { Prisma } from '../../generated/prisma/client.js';

/** Texto opcional: recorta y convierte cadenas vacías en null. */
export function normalizeNullableText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Error P2002 de Prisma (violación de una restricción única). */
export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

// Genera src/environments/environment.generated.ts a partir de frontend/.env
// Uso: npm run env:generate  (se ejecuta también antes de start/build/watch)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(projectRoot, '.env');
const outPath = resolve(projectRoot, 'src', 'environments', 'environment.generated.ts');

function parseEnv(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

// En Vercel/Render las variables llegan por process.env. Las variables de
// proceso sobrescriben al .env local para compilar con la API pública.
const fileEnv = existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')) : {};
const env = { ...fileEnv, ...process.env };

const config = {
  production: env.NODE_ENV === 'production' || env.APP_PRODUCTION === 'true',
  apiUrl: env.API_URL ?? 'http://localhost:3000/api/v1',
  apiHealthUrl: env.API_HEALTH_URL ?? 'http://localhost:3000/api/health',
  imageUploadMaxSizeMb: Number(env.IMAGE_UPLOAD_MAX_SIZE_MB ?? 5),
  imageUploadAcceptedTypes: (env.IMAGE_UPLOAD_ACCEPTED_TYPES ?? 'image/jpeg,image/png,image/webp')
    .split(',')
    .map((type) => type.trim())
    .filter(Boolean),
  cloudinaryCloudName: env.CLOUDINARY_CLOUD_NAME ?? '',
  cloudinaryUploadPreset: env.CLOUDINARY_UPLOAD_PRESET ?? '',
};

const banner =
  '// Archivo generado automáticamente por scripts/generate-env.mjs.\n' +
  '// NO editar a mano: modifica frontend/.env y ejecuta `npm run env:generate`.\n';

const body = `export const generatedEnvironment = ${JSON.stringify(config, null, 2)} as const;\n`;

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, banner + body, 'utf8');
console.log(`[env] Configuración generada en ${outPath}`);
console.log(`[env] Origen: ${existsSync(envPath) ? envPath : '(sin .env, usando valores por defecto)'}`);

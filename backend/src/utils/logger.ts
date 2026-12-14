const redactKeys = [
  'password',
  'token',
  'jwt',
  'authorization',
  'groq_api_key',
  'groq_planning_api_key',
  'apiKey',
  'secret',
];

function sanitizeMeta(meta: unknown): unknown {
  if (!meta || typeof meta !== 'object') return meta;
  if (Array.isArray(meta)) return meta.map(sanitizeMeta);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta as Record<string, unknown>)) {
    if (redactKeys.some((rk) => k.toLowerCase().includes(rk))) {
      out[k] = '[REDACTED]';
    } else if (typeof v === 'object' && v !== null) {
      out[k] = sanitizeMeta(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export const logger = {
  info(message: string, meta?: unknown) {
    if (process.env.NODE_ENV === 'test') return;
    console.log(
      `[INFO] ${new Date().toISOString()} ${message}`,
      meta ? JSON.stringify(sanitizeMeta(meta)) : ''
    );
  },
  warn(message: string, meta?: unknown) {
    if (process.env.NODE_ENV === 'test') return;
    console.warn(
      `[WARN] ${new Date().toISOString()} ${message}`,
      meta ? JSON.stringify(sanitizeMeta(meta)) : ''
    );
  },
  error(message: string, meta?: unknown) {
    if (process.env.NODE_ENV === 'test') return;
    console.error(
      `[ERROR] ${new Date().toISOString()} ${message}`,
      meta ? JSON.stringify(sanitizeMeta(meta)) : ''
    );
  },
};

import { z } from 'zod';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  ALLOWED_ORIGIN?: string;
  RATE_LIMIT_KV?: KVNamespace;
}

const MAX_BODY_BYTES = 8192;
const RATE_LIMIT_MAX = 3;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const GENERIC_ERROR = 'No se pudo procesar tu solicitud, intenta de nuevo.';
const SUCCESS_MESSAGE = 'Mensaje recibido. Te responderemos en menos de 24 horas.';

// Isolate-level fallback store when RATE_LIMIT_KV is not bound
const memoryRateStore = new Map<string, number[]>();

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

function jsonResponse(body: Record<string, unknown>, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...SECURITY_HEADERS, ...extraHeaders }
  });
}

function sanitizeSingleLine(input: string): string {
  return input
    .replace(/[\x00-\x1F\x7F\r\n]+/g, ' ')
    .replace(/[<>]/g, '')
    .trim();
}

function sanitizeMessage(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[<>]/g, '')
    .trim();
}

const ContactSchema = z
  .object({
    nombre: z
      .string()
      .transform(sanitizeSingleLine)
      .pipe(z.string().min(2).max(80)),
    correo: z
      .string()
      .transform((v) => sanitizeSingleLine(v).toLowerCase())
      .pipe(
        z
          .string()
          .min(5)
          .max(120)
          .regex(/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/)
      ),
    servicio: z.enum(['software', 'ia', 'cloud', 'demo']),
    mensaje: z
      .string()
      .transform(sanitizeMessage)
      .pipe(z.string().min(10).max(1500)),
    privacidadAceptada: z.literal(true),
    turnstileToken: z.string().min(10).max(2048),
    website: z.string().max(200).optional()
  })
  .strict();

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function checkRateLimit(ipHash: string, kv?: KVNamespace): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const key = `rl:contact:${ipHash}`;

  if (kv) {
    const raw = await kv.get(key);
    const timestamps: number[] = raw ? JSON.parse(raw) : [];
    const recent = timestamps.filter((ts) => ts > windowStart);

    if (recent.length >= RATE_LIMIT_MAX) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
      return { allowed: false, retryAfterSec };
    }

    recent.push(now);
    await kv.put(key, JSON.stringify(recent), {
      expirationTtl: Math.ceil(RATE_LIMIT_WINDOW_MS / 1000)
    });
    return { allowed: true, retryAfterSec: 0 };
  }

  // In-memory isolate fallback
  const existing = memoryRateStore.get(key) ?? [];
  const recent = existing.filter((ts) => ts > windowStart);

  if (recent.length >= RATE_LIMIT_MAX) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  memoryRateStore.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}

async function verifyTurnstile(token: string, secret: string, remoteIp: string): Promise<boolean> {
  try {
    const payload = new URLSearchParams({
      secret,
      response: token,
      remoteip: remoteIp
    });

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: payload.toString()
    });

    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    // 1. Strict Origin check (prevent cross-site abuse; never use '*')
    const origin = request.headers.get('Origin');
    const expectedOrigin = env.ALLOWED_ORIGIN || new URL(request.url).origin;
    if (origin && origin !== expectedOrigin) {
      return jsonResponse({ ok: false, error: GENERIC_ERROR }, 403);
    }

    // 2. Enforce JSON Content-Type
    const contentType = request.headers.get('Content-Type') ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return jsonResponse({ ok: false, error: GENERIC_ERROR }, 415);
    }

    // 3. Reject oversized payloads before reading body
    const contentLength = Number(request.headers.get('Content-Length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: GENERIC_ERROR }, 413);
    }

    // 4. Rate limiting by IP (max 3 requests / 15 min)
    const clientIp = request.headers.get('CF-Connecting-IP') ?? '0.0.0.0';
    const ipHash = await sha256Hex(clientIp);
    const rate = await checkRateLimit(ipHash, env.RATE_LIMIT_KV);

    if (!rate.allowed) {
      return jsonResponse(
        { ok: false, error: 'Has excedido el límite de envíos. Intenta de nuevo más tarde.' },
        429,
        { 'Retry-After': String(rate.retryAfterSec) }
      );
    }

    // 5. Read & verify actual byte size
    const rawText = await request.text();
    if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: GENERIC_ERROR }, 413);
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawText);
    } catch {
      return jsonResponse({ ok: false, error: GENERIC_ERROR }, 400);
    }

    // 6. Honeypot trap: silent 200 OK for bots without touching DB or Turnstile
    if (
      rawJson &&
      typeof rawJson === 'object' &&
      'website' in rawJson &&
      typeof (rawJson as Record<string, unknown>).website === 'string' &&
      ((rawJson as Record<string, unknown>).website as string).trim().length > 0
    ) {
      return jsonResponse({ ok: true, message: SUCCESS_MESSAGE }, 200);
    }

    // 7. Strict Zod schema validation & sanitization
    const parsed = ContactSchema.safeParse(rawJson);
    if (!parsed.success) {
      return jsonResponse(
        { ok: false, error: 'Verifica los datos ingresados e intenta de nuevo.' },
        400
      );
    }

    const { nombre, correo, servicio, mensaje, privacidadAceptada, turnstileToken } = parsed.data;

    // 8. Verify server environment secrets exist
    if (!env.TURNSTILE_SECRET_KEY || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return jsonResponse({ ok: false, error: GENERIC_ERROR }, 500);
    }

    // 9. Mandatory Cloudflare Turnstile verification
    const humanVerified = await verifyTurnstile(turnstileToken, env.TURNSTILE_SECRET_KEY, clientIp);
    if (!humanVerified) {
      return jsonResponse(
        { ok: false, error: 'Validación de seguridad fallida. Recarga e intenta de nuevo.' },
        403
      );
    }

    // 10. Server-side insert into Supabase using service_role (never exposed to client)
    const dbRes = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/contact_leads`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        nombre,
        correo,
        servicio,
        mensaje,
        privacidad_aceptada: privacidadAceptada,
        ip_hash: ipHash
      })
    });

    if (!dbRes.ok) {
      return jsonResponse({ ok: false, error: GENERIC_ERROR }, 500);
    }

    return jsonResponse({ ok: true, message: SUCCESS_MESSAGE }, 200);
  } catch {
    return jsonResponse({ ok: false, error: GENERIC_ERROR }, 500);
  }
};

export const onRequest: PagesFunction<Env> = async ({ request }) => {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: GENERIC_ERROR }, 405, { Allow: 'POST' });
  }
  return jsonResponse({ ok: false, error: GENERIC_ERROR }, 400);
};

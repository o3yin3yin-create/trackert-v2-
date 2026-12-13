import crypto from 'crypto';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { rateLimit, getClientIp } from '@/lib/rateLimit';
import { siteUrl } from '@/lib/siteUrl';

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strict CORS locked ONLY to bokra's own site domain(s) (never '*').
 * Automatically honors RENDER_EXTERNAL_URL / NEXT_PUBLIC_APP_URL / APP_URL.
 */
function getAllowedSiteOrigins() {
  const origins = new Set([
    siteUrl(),
    'https://bokra.onrender.com',
    'https://bokra101.vercel.app',
  ]);
  if (process.env.RENDER_EXTERNAL_URL) {
    origins.add(String(process.env.RENDER_EXTERNAL_URL).replace(/\/+$/, ''));
  }
  return origins;
}

export function getStrictSiteCorsHeaders(req) {
  const allowedOrigins = getAllowedSiteOrigins();
  const primaryOrigin =
    (process.env.RENDER_EXTERNAL_URL && String(process.env.RENDER_EXTERNAL_URL).replace(/\/+$/, '')) ||
    siteUrl();
  const reqOrigin =
    typeof req?.headers?.get === 'function' ? (req.headers.get('origin') || '').trim() : '';

  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Api-Key',
    Vary: 'Origin',
  };

  if (!reqOrigin) {
    headers['Access-Control-Allow-Origin'] = primaryOrigin;
  } else if (allowedOrigins.has(reqOrigin)) {
    headers['Access-Control-Allow-Origin'] = reqOrigin;
  }

  return headers;
}

export function handleStrictCorsOptions(req) {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...getStrictSiteCorsHeaders(req),
      'Access-Control-Max-Age': '86400',
    },
  });
}

export function jsonResponse(req, body, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: getStrictSiteCorsHeaders(req),
  });
}

/**
 * Constant-time API key verification against process.env.BOKRA_READ_KEY / BOKRA_WRITE_KEY.
 */
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function authorizeExternalApi(req, scope = 'read') {
  const ip = getClientIp(req);
  const allowed = await rateLimit(`ext-api:${ip}`, 60, 60_000);
  if (!allowed) {
    return { errorResponse: jsonResponse(req, { error: 'Too many requests' }, 429) };
  }

  const expectedKey =
    scope === 'write' ? process.env.BOKRA_WRITE_KEY : process.env.BOKRA_READ_KEY;
  if (!expectedKey || !expectedKey.trim()) {
    return { errorResponse: jsonResponse(req, { error: 'Unauthorized' }, 401) };
  }

  let providedKey = '';
  // Prefer header (avoids URL query logging) with fallback to ?key=
  if (typeof req?.headers?.get === 'function') {
    const xApiKey = (req.headers.get('x-api-key') || '').trim();
    const authHeader = (req.headers.get('authorization') || '').trim();
    if (xApiKey) {
      providedKey = xApiKey;
    } else if (authHeader.toLowerCase().startsWith('bearer ')) {
      providedKey = authHeader.slice(7).trim();
    }
  }
  if (!providedKey) {
    try {
      const url = new URL(req.url);
      providedKey = url.searchParams.get('key') || '';
    } catch {
      providedKey = '';
    }
  }

  if (!providedKey || !safeEqual(providedKey, expectedKey.trim())) {
    return { errorResponse: jsonResponse(req, { error: 'Unauthorized' }, 401) };
  }

  return { ok: true };
}

/**
 * Validate a real calendar date string YYYY-MM-DD.
 */
export function isValidYmd(str) {
  if (typeof str !== 'string' || !DATE_RE.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function formatTodayInTimeZone(timeZone) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function shiftYmd(ymd, deltaDays) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

/**
 * Resolve the pinned bokra User via process.env.BOKRA_API_USER_ID.
 * Fails closed (returns null) if BOKRA_API_USER_ID is not configured so it can never return another user's data.
 */
export async function resolveApiTargetUser() {
  const pinnedId = process.env.BOKRA_API_USER_ID?.trim();
  if (!pinnedId) return null;

  return prisma.user.findFirst({
    where: { OR: [{ id: pinnedId }, { username: pinnedId }] },
    select: {
      id: true,
      name: true,
      timezone: true,
      grantedCards: true,
    },
  });
}

/**
 * Deterministic ID for legacy tasks stored without an explicit `id` field.
 */
export function getTaskId(logDate, rawTask) {
  if (rawTask && typeof rawTask.id === 'string' && rawTask.id.trim()) {
    return rawTask.id.trim();
  }
  const text = typeof rawTask?.text === 'string' ? rawTask.text.trim() : '';
  const hash = crypto
    .createHash('sha1')
    .update(`${logDate}::${text}`)
    .digest('hex')
    .slice(0, 12);
  return `tsk_${hash}`;
}

export function generateTaskId() {
  return `tsk_${crypto.randomBytes(8).toString('hex')}`;
}

export function toPublicTask(logDate, rawTask, fallbackUpdatedAt) {
  const id = getTaskId(logDate, rawTask);
  const title = typeof rawTask?.text === 'string' ? rawTask.text.trim() : '';
  const done = Boolean(rawTask?.completed);
  const due = isValidYmd(rawTask?.due) ? rawTask.due : logDate;

  let createdAt = '';
  if (typeof rawTask?.createdAt === 'string' && !Number.isNaN(Date.parse(rawTask.createdAt))) {
    createdAt = new Date(rawTask.createdAt).toISOString();
  } else if (typeof rawTask?.createdAt === 'number' && Number.isFinite(rawTask.createdAt)) {
    createdAt = new Date(rawTask.createdAt).toISOString();
  } else if (typeof rawTask?.updatedAt === 'number' && Number.isFinite(rawTask.updatedAt)) {
    createdAt = new Date(rawTask.updatedAt).toISOString();
  } else if (fallbackUpdatedAt) {
    createdAt = new Date(fallbackUpdatedAt).toISOString();
  } else {
    createdAt = new Date().toISOString();
  }

  return { id, title, done, due, createdAt };
}

export function isLiveTask(rawTask) {
  if (!rawTask || typeof rawTask !== 'object') return false;
  if (rawTask.deleted) return false;
  if (typeof rawTask.text !== 'string' || !rawTask.text.trim()) return false;
  if (typeof rawTask.name === 'string' && rawTask.name.includes('✈')) return false;
  return true;
}

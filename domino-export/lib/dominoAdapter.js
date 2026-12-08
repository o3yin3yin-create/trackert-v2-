// Drop-in adapter for standalone Dominoes API routes.
// Works out-of-the-box for Bot + 4-Digit Room Code + Single QR (no DB/Redis/Auth required).
// Optional: wire your own auth / friends / push inside the hooks below if you also want Friend Invites.

const rlBuckets = globalThis.__dominoExportRateLimits || new Map();
globalThis.__dominoExportRateLimits = rlBuckets;

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}

export function getClientIp(req) {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'local';
}

export async function rateLimit(key, limit = 120, windowMs = 60_000) {
  const now = Date.now();
  const entry = rlBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rlBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

export function normUsername(u) {
  return String(u || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

/**
 * Optional auth hook: return `{ id, username, name, avatar }` for a signed-in user,
 * or `null` to use guest identity (4-Digit Room Code works automatically for guests).
 */
export async function requireMe(_req) {
  return null;
}

/**
 * Optional friends lookup hook (only needed if you use `action: 'create'` friend invites).
 * Return an array of verified friend user objects: `[{ id, username, name, avatar }]`.
 */
export async function resolveFriendTargets(_me, _usernames) {
  return [];
}

/**
 * Optional push/notification hook when inviting a friend to a room.
 */
export async function notifyInvitedFriend(_me, _targetUser, _room, _modeTag) {
  // Plug in your own Web Push / DB notification here if needed.
}

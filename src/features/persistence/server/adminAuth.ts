import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Site-owner authentication for destructive maintenance (deleting tournament
 * history). There are no user accounts yet, and a room's admin changes with
 * every room, so the site owner proves themselves with a secret set in the
 * environment: ADMIN_TOKEN. Without it, admin actions are simply unavailable.
 */

/** Shortest token we accept, so a weak/placeholder value can't unlock deletes. */
export const MIN_ADMIN_TOKEN_LENGTH = 12;

export function isAdminConfigured(): boolean {
  const token = process.env.ADMIN_TOKEN;
  return Boolean(token && token.length >= MIN_ADMIN_TOKEN_LENGTH);
}

/** Constant-time comparison of a provided token against ADMIN_TOKEN. */
export function checkAdminToken(provided: string | null | undefined): boolean {
  if (!isAdminConfigured() || !provided) return false;
  // Hash both sides so the comparison is fixed-length and timing-safe.
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(process.env.ADMIN_TOKEN!).digest();
  return timingSafeEqual(a, b);
}

/** Read the token from an `Authorization: Bearer <token>` header. */
export function tokenFromRequest(req: Request): string | null {
  const header = req.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

/**
 * Gate a route handler: returns an error Response when the caller isn't the
 * site admin, or null when the request may proceed.
 */
export function requireAdmin(req: Request): Response | null {
  if (!isAdminConfigured()) {
    return Response.json(
      { error: 'Actions admin désactivées : configure ADMIN_TOKEN sur le serveur.' },
      { status: 503 },
    );
  }
  if (!checkAdminToken(tokenFromRequest(req))) {
    return Response.json({ error: 'Clé admin invalide.' }, { status: 401 });
  }
  return null;
}

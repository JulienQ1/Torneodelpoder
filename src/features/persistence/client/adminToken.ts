'use client';

/**
 * The site-owner key (ADMIN_TOKEN), remembered in this browser once unlocked
 * on /history. Rooms send it on connect so the owner gets the admin view of
 * votes in any room. Reads/writes never throw (storage may be blocked).
 */
const TOKEN_KEY = 'torneo.adminToken';

export function loadAdminToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveAdminToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable — admin mode just won't persist */
  }
}

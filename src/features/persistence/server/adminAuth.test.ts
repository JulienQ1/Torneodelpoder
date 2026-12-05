import { afterEach, describe, expect, it } from 'vitest';
import { checkAdminToken, isAdminConfigured, requireAdmin, tokenFromRequest } from './adminAuth';

const original = process.env.ADMIN_TOKEN;
afterEach(() => {
  process.env.ADMIN_TOKEN = original;
});

const req = (auth?: string) =>
  new Request('http://x/api/history', { headers: auth ? { authorization: auth } : {} });

describe('adminAuth', () => {
  it('is disabled without a token, or with one that is too short', () => {
    delete process.env.ADMIN_TOKEN;
    expect(isAdminConfigured()).toBe(false);
    process.env.ADMIN_TOKEN = 'short';
    expect(isAdminConfigured()).toBe(false);
    expect(checkAdminToken('short')).toBe(false);
  });

  it('accepts only the exact token', () => {
    process.env.ADMIN_TOKEN = 'a-long-enough-secret';
    expect(checkAdminToken('a-long-enough-secret')).toBe(true);
    expect(checkAdminToken('a-long-enough-secreT')).toBe(false);
    expect(checkAdminToken('')).toBe(false);
    expect(checkAdminToken(null)).toBe(false);
  });

  it('reads a Bearer token from the request', () => {
    expect(tokenFromRequest(req('Bearer abc'))).toBe('abc');
    expect(tokenFromRequest(req('Basic abc'))).toBeNull();
    expect(tokenFromRequest(req())).toBeNull();
  });

  it('gates requests: 503 when unconfigured, 401 when wrong, null when allowed', () => {
    delete process.env.ADMIN_TOKEN;
    expect(requireAdmin(req('Bearer whatever'))?.status).toBe(503);
    process.env.ADMIN_TOKEN = 'a-long-enough-secret';
    expect(requireAdmin(req('Bearer nope'))?.status).toBe(401);
    expect(requireAdmin(req())?.status).toBe(401);
    expect(requireAdmin(req('Bearer a-long-enough-secret'))).toBeNull();
  });
});

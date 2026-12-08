import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('./lib/api-key', () => ({ lookupApiKey: vi.fn().mockResolvedValue(null) }));
vi.mock('./lib/session', () => ({
  SESSION_COOKIE: 'session',
  verifySession: vi.fn().mockReturnValue(null),
}));

import { proxy } from './proxy';

describe('proxy: /admin sin sesión', () => {
  beforeEach(() => {
    delete process.env.APP_URL;
  });

  it('redirige al login del origen público, no al del contenedor', async () => {
    const req = new NextRequest('http://localhost:8080/admin/links', {
      headers: { host: 'ameiz.in' },
    });
    const res = await proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://ameiz.in/login?next=%2Fadmin%2Flinks');
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('./lib/api-key', () => ({ lookupApiKey: vi.fn().mockResolvedValue(null) }));
vi.mock('./lib/session', () => ({
  SESSION_COOKIE: 'session',
  verifySession: vi.fn().mockReturnValue(null),
}));

import { proxy } from './proxy';

describe('proxy: /admin sin sesión', () => {
  beforeEach(() => {
    vi.stubEnv('APP_URL', '');
    vi.stubEnv('NODE_ENV', 'production');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('en desarrollo se queda en local', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const req = new NextRequest('http://localhost:3000/admin', { headers: { host: 'localhost:3000' } });
    const res = await proxy(req);

    expect(res.headers.get('location')).toBe('http://localhost:3000/login?next=%2Fadmin');
  });

  it('un Host con puerto inválido no lanza', async () => {
    const req = new NextRequest('http://localhost:8080/admin', { headers: { host: 'x:99999' } });
    const res = await proxy(req);

    expect(res.headers.get('location')).toBe('https://ameiz.in/login?next=%2Fadmin');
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

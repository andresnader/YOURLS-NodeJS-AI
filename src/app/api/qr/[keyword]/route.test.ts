import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const urlFindUnique = vi.fn();

vi.mock('@/lib/prisma', () => ({
  default: { url: { findUnique: (...a: unknown[]) => urlFindUnique(...a) } },
}));

import { GET } from './route';

/** Lo que codifica el QR: el parámetro `data` del redirect al proveedor. */
async function destinoDelQr(request: Request, keyword = 'abc') {
  const res = await GET(request, { params: Promise.resolve({ keyword }) });
  const location = res.headers.get('location');
  expect(location).toBeTruthy();
  return new URL(location!).searchParams.get('data');
}

describe('GET /api/qr/[keyword]', () => {
  const originales = {
    app: process.env.APP_URL,
    publico: process.env.NEXT_PUBLIC_APP_URL,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NODE_ENV', 'production');
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    urlFindUnique.mockResolvedValue({ keyword: 'abc' });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    for (const [k, v] of [['APP_URL', originales.app], ['NEXT_PUBLIC_APP_URL', originales.publico]] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('codifica el origen público, no el del contenedor', async () => {
    const req = new Request('https://localhost:8080/api/qr/abc', { headers: { host: 'ameiz.in' } });
    expect(await destinoDelQr(req)).toBe('https://ameiz.in/abc');
  });

  it('sin cabeceras útiles cae a https://ameiz.in', async () => {
    const req = new Request('https://localhost:8080/api/qr/abc');
    expect(await destinoDelQr(req)).toBe('https://ameiz.in/abc');
  });

  it('NEXT_PUBLIC_APP_URL sigue mandando cuando está definida', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://otro.example/';
    process.env.APP_URL = 'https://ameiz.in';
    const req = new Request('https://localhost:8080/api/qr/abc', { headers: { host: 'ameiz.in' } });
    expect(await destinoDelQr(req)).toBe('https://otro.example/abc');
  });

  it('en desarrollo el QR apunta a local, no a producción', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const req = new Request('http://localhost:3000/api/qr/abc', { headers: { host: 'localhost:3000' } });
    expect(await destinoDelQr(req)).toBe('http://localhost:3000/abc');
  });

  it('respeta el tamaño pedido', async () => {
    const req = new Request('https://localhost:8080/api/qr/abc?size=500', { headers: { host: 'ameiz.in' } });
    const res = await GET(req, { params: Promise.resolve({ keyword: 'abc' }) });
    expect(new URL(res.headers.get('location')!).searchParams.get('size')).toBe('500x500');
  });

  it('keyword inexistente responde 404', async () => {
    urlFindUnique.mockResolvedValue(null);
    const req = new Request('https://localhost:8080/api/qr/zz', { headers: { host: 'ameiz.in' } });
    const res = await GET(req, { params: Promise.resolve({ keyword: 'zz' }) });
    expect(res.status).toBe(404);
  });
});

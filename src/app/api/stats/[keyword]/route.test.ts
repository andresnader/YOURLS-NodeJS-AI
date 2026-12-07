import { describe, it, expect, vi, beforeEach } from 'vitest';

const getSession = vi.fn();
vi.mock('@/lib/session', () => ({ getSession: () => getSession() }));

const getKeywordStats = vi.fn();
vi.mock('@/lib/stats', () => ({ getKeywordStats: (k: string) => getKeywordStats(k) }));

const urlFindUnique = vi.fn();
vi.mock('@/lib/prisma', () => ({
  default: { url: { findUnique: (...a: unknown[]) => urlFindUnique(...a) } },
}));

function contexto(keyword: string) {
  return { params: Promise.resolve({ keyword }) };
}

describe('GET /api/stats/[keyword] (alias heredado)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('devuelve 403 si la palabra es de otro usuario', async () => {
    getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
    urlFindUnique.mockResolvedValue({ userId: 'u-2' });
    const { GET } = await import('./route');

    const res = await GET(new Request('https://ameiz.in'), contexto('x7k2'));

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Forbidden' });
    expect(getKeywordStats).not.toHaveBeenCalled();
  });

  it('el dueño recibe la forma de siempre', async () => {
    getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
    urlFindUnique.mockResolvedValue({ userId: 'u-1' });
    getKeywordStats.mockResolvedValue({ keyword: 'x7k2', totalClicks: 4 });
    const { GET } = await import('./route');

    const res = await GET(new Request('https://ameiz.in'), contexto('x7k2'));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      data: { keyword: 'x7k2', totalClicks: 4, clicks: 4 },
    });
  });

  it('un ADMIN lee cualquier palabra', async () => {
    getSession.mockResolvedValue({ id: 'u-9', username: 'root', role: 'ADMIN' });
    urlFindUnique.mockResolvedValue({ userId: 'u-2' });
    getKeywordStats.mockResolvedValue({ keyword: 'x7k2', totalClicks: 1 });
    const { GET } = await import('./route');

    const res = await GET(new Request('https://ameiz.in'), contexto('x7k2'));

    expect(res.status).toBe(200);
    expect(getKeywordStats).toHaveBeenCalledWith('x7k2');
  });

  it('devuelve 404 si la palabra no existe, sin calcular estadísticas', async () => {
    getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
    urlFindUnique.mockResolvedValue(null);
    const { GET } = await import('./route');

    const res = await GET(new Request('https://ameiz.in'), contexto('nada'));

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'URL not found' });
    expect(getKeywordStats).not.toHaveBeenCalled();
  });

  it('sin sesión responde 401 sin consultar nada', async () => {
    getSession.mockResolvedValue(null);
    const { GET } = await import('./route');

    const res = await GET(new Request('https://ameiz.in'), contexto('x7k2'));

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
    expect(urlFindUnique).not.toHaveBeenCalled();
    expect(getKeywordStats).not.toHaveBeenCalled();
  });
});

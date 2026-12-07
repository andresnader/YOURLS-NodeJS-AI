import { describe, it, expect, vi, beforeEach } from 'vitest';

const getSession = vi.fn();
vi.mock('@/lib/session', () => ({ getSession: () => getSession() }));

const urlCount = vi.fn();
const urlAggregate = vi.fn();
const urlFindMany = vi.fn();
const logCount = vi.fn();
vi.mock('@/lib/prisma', () => ({
  default: {
    url: {
      count: (...a: unknown[]) => urlCount(...a),
      aggregate: (...a: unknown[]) => urlAggregate(...a),
      findMany: (...a: unknown[]) => urlFindMany(...a),
    },
    log: { count: (...a: unknown[]) => logCount(...a) },
  },
}));

const TOP = [{ keyword: 'x7k2', url: 'https://example.com', title: null, clicks: 9 }];

describe('GET /api/stats (resumen del panel)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    urlCount.mockResolvedValue(3);
    urlAggregate.mockResolvedValue({ _sum: { clicks: 12 } });
    urlFindMany.mockResolvedValue(TOP);
    logCount.mockResolvedValue(2);
  });

  it('sin sesión responde 401 sin consultar nada', async () => {
    getSession.mockResolvedValue(null);
    const { GET } = await import('./route');

    const res = await GET();

    expect(res.status).toBe(401);
    expect(urlCount).not.toHaveBeenCalled();
    expect(urlFindMany).not.toHaveBeenCalled();
  });

  it('un USER solo ve totales, clics de hoy y top de sus propios enlaces', async () => {
    getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
    const { GET } = await import('./route');

    const res = await GET();

    expect(res.status).toBe(200);
    expect(urlCount.mock.calls[0][0].where).toEqual({ userId: 'u-1' });
    expect(urlCount.mock.calls[1][0].where).toMatchObject({ userId: 'u-1' });
    expect(urlAggregate.mock.calls[0][0].where).toEqual({ userId: 'u-1' });
    expect(urlFindMany.mock.calls[0][0].where).toEqual({ userId: 'u-1' });
    expect(logCount.mock.calls[0][0].where).toMatchObject({ urlRel: { userId: 'u-1' } });
  });

  it('un ADMIN ve el global, sin filtro de dueño', async () => {
    getSession.mockResolvedValue({ id: 'u-9', username: 'root', role: 'ADMIN' });
    const { GET } = await import('./route');

    await GET();

    expect(urlCount.mock.calls[0][0].where).toEqual({});
    expect(urlAggregate.mock.calls[0][0].where).toEqual({});
    expect(urlFindMany.mock.calls[0][0].where).toEqual({});
    expect(logCount.mock.calls[0][0].where).not.toHaveProperty('urlRel');
  });

  it('conserva la forma de la respuesta', async () => {
    getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
    const { GET } = await import('./route');

    const res = await GET();

    expect(await res.json()).toEqual({
      totalLinks: 3,
      totalClicks: 12,
      linksToday: 3,
      clicksToday: 2,
      topLinks: TOP,
    });
  });
});

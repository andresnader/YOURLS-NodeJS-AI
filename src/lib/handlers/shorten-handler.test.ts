import { describe, it, expect, vi, beforeEach } from 'vitest';

const getSession = vi.fn();
vi.mock('@/lib/session', () => ({ getSession: () => getSession() }));

const shortenUrl = vi.fn();
vi.mock('@/lib/shorten', () => ({
  shortenUrl: (...a: unknown[]) => shortenUrl(...a),
}));

vi.mock('@/lib/prisma', () => ({ default: {} }));

function pedido(cuerpo: unknown, cabeceras: Record<string, string> = {}) {
  return new Request('https://ameiz.in/api/v1/shorten', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...cabeceras },
    body: JSON.stringify(cuerpo),
  });
}

describe('shortenPost', () => {
  beforeEach(() => vi.clearAllMocks());

  it('responde 401 si la x-api-key no es válida, sin crear el enlace', async () => {
    getSession.mockResolvedValue(null);
    shortenUrl.mockResolvedValue({ ok: true, data: { keyword: 'abc123' } });
    const { shortenPost } = await import('./shorten-handler');

    const res = await shortenPost(
      pedido({ url: 'https://example.com' }, { 'x-api-key': 'yn_invalida' }),
    );

    expect(res.status).toBe(401);
    expect(res.headers.get('content-type')).toContain('application/problem+json');
    expect(shortenUrl).not.toHaveBeenCalled();
  });

  it('sin x-api-key ni sesión sigue creando el enlace anónimo como hoy', async () => {
    getSession.mockResolvedValue(null);
    shortenUrl.mockResolvedValue({ ok: true, data: { keyword: 'abc123' } });
    const { shortenPost } = await import('./shorten-handler');

    const res = await shortenPost(pedido({ url: 'https://example.com' }));

    expect(res.status).toBe(200);
    expect(shortenUrl).toHaveBeenCalledWith(expect.anything(), null, expect.any(String));
  });
});

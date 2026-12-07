import { describe, it, expect, vi, beforeEach } from 'vitest';

const getSession = vi.fn();
vi.mock('@/lib/session', () => ({ getSession: () => getSession() }));

const shortenUrl = vi.fn();
vi.mock('@/lib/shorten', () => ({
  shortenUrl: (...a: unknown[]) => shortenUrl(...a),
}));

const findMany = vi.fn();
const count = vi.fn();
const deleteMany = vi.fn();
vi.mock('@/lib/prisma', () => ({
  default: {
    url: {
      findMany: (...a: unknown[]) => findMany(...a),
      count: (...a: unknown[]) => count(...a),
      deleteMany: (...a: unknown[]) => deleteMany(...a),
    },
  },
}));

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

  it('responde 401 si la llave Bearer no es válida, sin crear el enlace', async () => {
    getSession.mockResolvedValue(null);
    shortenUrl.mockResolvedValue({ ok: true, data: { keyword: 'abc123' } });
    const { shortenPost } = await import('./shorten-handler');

    const res = await shortenPost(
      pedido({ url: 'https://example.com' }, { authorization: 'Bearer yn_invalida' }),
    );

    expect(res.status).toBe(401);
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

describe('shortenGetList y shortenDelete sin sesión', () => {
  beforeEach(() => vi.clearAllMocks());

  it('listar con sesión nula responde 401 y no consulta la base', async () => {
    getSession.mockResolvedValue(null);
    const { shortenGetList } = await import('./shorten-handler');

    const res = await shortenGetList(new Request('https://ameiz.in/api/v1/shorten'));

    expect(res.status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
    expect(count).not.toHaveBeenCalled();
  });

  it('borrar con sesión nula responde 401 y no borra nada', async () => {
    getSession.mockResolvedValue(null);
    const { shortenDelete } = await import('./shorten-handler');

    const res = await shortenDelete(
      new Request('https://ameiz.in/api/v1/shorten', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ keywords: ['abc'] }),
      }),
    );

    expect(res.status).toBe(401);
    expect(deleteMany).not.toHaveBeenCalled();
  });

  it('listar con sesión USER filtra por su id', async () => {
    getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    const { shortenGetList } = await import('./shorten-handler');

    const res = await shortenGetList(new Request('https://ameiz.in/api/v1/shorten'));

    expect(res.status).toBe(200);
    expect(findMany.mock.calls[0][0].where).toMatchObject({ userId: 'u-1' });
  });
});

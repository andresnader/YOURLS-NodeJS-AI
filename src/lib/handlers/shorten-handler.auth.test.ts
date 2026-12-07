/**
 * Pruebas de extremo a extremo de la autorización: aquí NO se simula
 * getSession; se simula solo la lectura de cabeceras de Next y la búsqueda de
 * la llave, para comprobar que la misma petición que el proxy deja pasar queda
 * atada a su usuario.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

let cabeceras = new Headers();
vi.mock('next/headers', () => ({
  headers: async () => cabeceras,
  cookies: async () => ({ get: () => undefined }),
}));

const lookupApiKey = vi.fn();
vi.mock('@/lib/api-key', () => ({ lookupApiKey: (k: string) => lookupApiKey(k) }));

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

vi.mock('@/lib/shorten', () => ({ shortenUrl: vi.fn() }));

const USUARIO = { id: 'k-1', userId: 'u-1', username: 'ana', role: 'USER' as const };
const ADMIN = { id: 'k-2', userId: 'u-9', username: 'root', role: 'ADMIN' as const };

function listar() {
  return new Request('https://ameiz.in/api/v1/shorten');
}
function borrar(keywords: string[]) {
  return new Request('https://ameiz.in/api/v1/shorten', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ keywords }),
  });
}

describe.each([
  ['Authorization: Bearer', (k: string) => ({ authorization: `Bearer ${k}` })],
  ['x-api-key', (k: string) => ({ 'x-api-key': k })],
])('listar y borrar con una llave por %s', (_nombre, cabecera) => {
  beforeEach(() => {
    vi.clearAllMocks();
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    deleteMany.mockResolvedValue({ count: 1 });
  });

  it('listar queda atado al usuario de la llave', async () => {
    cabeceras = new Headers(cabecera('yn_usuario'));
    lookupApiKey.mockResolvedValue(USUARIO);
    const { shortenGetList } = await import('./shorten-handler');

    const res = await shortenGetList(listar());

    expect(res.status).toBe(200);
    expect(findMany.mock.calls[0][0].where).toMatchObject({ userId: 'u-1' });
    expect(count.mock.calls[0][0].where).toMatchObject({ userId: 'u-1' });
  });

  it('borrar queda atado al usuario de la llave', async () => {
    cabeceras = new Headers(cabecera('yn_usuario'));
    lookupApiKey.mockResolvedValue(USUARIO);
    const { shortenDelete } = await import('./shorten-handler');

    const res = await shortenDelete(borrar(['abc', 'def']));

    expect(res.status).toBe(200);
    expect(deleteMany.mock.calls[0][0].where).toEqual({
      keyword: { in: ['abc', 'def'] },
      userId: 'u-1',
    });
  });

  it('un ADMIN lista y borra sin filtro de dueño', async () => {
    cabeceras = new Headers(cabecera('yn_admin'));
    lookupApiKey.mockResolvedValue(ADMIN);
    const { shortenGetList, shortenDelete } = await import('./shorten-handler');

    await shortenGetList(listar());
    await shortenDelete(borrar(['abc']));

    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('userId');
    expect(deleteMany.mock.calls[0][0].where).toEqual({ keyword: { in: ['abc'] } });
  });

  it('una llave inválida recibe 401 y no toca la base', async () => {
    cabeceras = new Headers(cabecera('yn_mala'));
    lookupApiKey.mockResolvedValue(null);
    const { shortenGetList, shortenDelete } = await import('./shorten-handler');

    const lista = await shortenGetList(listar());
    const baja = await shortenDelete(borrar(['abc']));

    expect(lista.status).toBe(401);
    expect(baja.status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
    expect(deleteMany).not.toHaveBeenCalled();
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';

let cabeceras = new Headers();
let galletas: Record<string, string> = {};
vi.mock('next/headers', () => ({
  headers: async () => cabeceras,
  cookies: async () => ({
    get: (nombre: string) => (nombre in galletas ? { value: galletas[nombre] } : undefined),
  }),
}));

const lookupApiKey = vi.fn();
vi.mock('@/lib/api-key', () => ({ lookupApiKey: (k: string) => lookupApiKey(k) }));

const AUTH_USER = { id: 'k-1', userId: 'u-1', username: 'ana', role: 'USER' as const };

describe('getSession con llaves de API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cabeceras = new Headers();
    galletas = {};
  });

  it('resuelve una llave en x-api-key a su usuario', async () => {
    cabeceras = new Headers({ 'x-api-key': 'yn_valida' });
    lookupApiKey.mockResolvedValue(AUTH_USER);
    const { getSession } = await import('./session');

    const session = await getSession();

    expect(lookupApiKey).toHaveBeenCalledWith('yn_valida');
    expect(session).toMatchObject({ id: 'u-1', username: 'ana', role: 'USER', isApiKey: true });
  });

  it('resuelve una llave en Authorization: Bearer al mismo usuario', async () => {
    cabeceras = new Headers({ authorization: 'Bearer yn_valida' });
    lookupApiKey.mockResolvedValue(AUTH_USER);
    const { getSession } = await import('./session');

    const session = await getSession();

    expect(lookupApiKey).toHaveBeenCalledWith('yn_valida');
    expect(session).toMatchObject({ id: 'u-1', role: 'USER', isApiKey: true });
  });

  it('una llave Bearer inválida no da sesión', async () => {
    cabeceras = new Headers({ authorization: 'Bearer yn_mala' });
    lookupApiKey.mockResolvedValue(null);
    const { getSession } = await import('./session');

    await expect(getSession()).resolves.toBeNull();
  });

  it('una llave x-api-key inválida no da sesión', async () => {
    cabeceras = new Headers({ 'x-api-key': 'yn_mala' });
    lookupApiKey.mockResolvedValue(null);
    const { getSession } = await import('./session');

    await expect(getSession()).resolves.toBeNull();
  });

  it('sin llave ni cookie no hay sesión y no se consulta la base', async () => {
    const { getSession } = await import('./session');

    await expect(getSession()).resolves.toBeNull();
    expect(lookupApiKey).not.toHaveBeenCalled();
  });
});

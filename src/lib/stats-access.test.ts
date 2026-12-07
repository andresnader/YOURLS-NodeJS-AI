import { describe, it, expect, vi, beforeEach } from 'vitest';

const getSession = vi.fn();
vi.mock('@/lib/session', () => ({ getSession: () => getSession() }));

const urlFindUnique = vi.fn();
vi.mock('@/lib/prisma', () => ({
  default: { url: { findUnique: (...a: unknown[]) => urlFindUnique(...a) } },
}));

describe('canViewLinkStats', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sin sesión no se pueden ver las estadísticas', async () => {
    getSession.mockResolvedValue(null);
    const { canViewLinkStats } = await import('./stats-access');

    await expect(canViewLinkStats('x7k2')).resolves.toBe(false);
    expect(urlFindUnique).not.toHaveBeenCalled();
  });

  it('el dueño las ve', async () => {
    getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
    urlFindUnique.mockResolvedValue({ keyword: 'x7k2', userId: 'u-1' });
    const { canViewLinkStats } = await import('./stats-access');

    await expect(canViewLinkStats('x7k2')).resolves.toBe(true);
  });

  it('un USER no ve las de un enlace ajeno', async () => {
    getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
    urlFindUnique.mockResolvedValue({ keyword: 'x7k2', userId: 'u-2' });
    const { canViewLinkStats } = await import('./stats-access');

    await expect(canViewLinkStats('x7k2')).resolves.toBe(false);
  });

  it('un ADMIN ve las de cualquier enlace', async () => {
    getSession.mockResolvedValue({ id: 'u-9', username: 'root', role: 'ADMIN' });
    urlFindUnique.mockResolvedValue({ keyword: 'x7k2', userId: 'u-2' });
    const { canViewLinkStats } = await import('./stats-access');

    await expect(canViewLinkStats('x7k2')).resolves.toBe(true);
  });

  it('un enlace inexistente no se puede ver', async () => {
    getSession.mockResolvedValue({ id: 'u-9', username: 'root', role: 'ADMIN' });
    urlFindUnique.mockResolvedValue(null);
    const { canViewLinkStats } = await import('./stats-access');

    await expect(canViewLinkStats('nada')).resolves.toBe(false);
  });
});

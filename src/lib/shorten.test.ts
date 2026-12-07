import { describe, it, expect, vi, beforeEach } from 'vitest';

const urlFindUnique = vi.fn();
const urlCreate = vi.fn();
vi.mock('@/lib/prisma', () => ({
  default: {
    url: {
      findUnique: (...a: unknown[]) => urlFindUnique(...a),
      create: (...a: unknown[]) => urlCreate(...a),
    },
  },
}));

vi.mock('@/lib/metadata', () => ({
  fetchMetadata: vi.fn().mockResolvedValue({ title: null, favicon: null }),
}));

vi.mock('@/lib/blacklist', () => ({ isBlacklisted: () => false }));

describe('shortenUrl', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    urlFindUnique.mockResolvedValue(null);
    urlCreate.mockRejectedValue(
      Object.assign(new Error('Unique constraint'), { code: 'P2002' }),
    );
  });

  it('convierte el choque de la restricción única en conflict', async () => {
    const { shortenUrl } = await import('./shorten');

    const r = await shortenUrl(
      { url: 'https://example.com', customKeyword: 'k3y9q2m7x1' },
      null,
      '127.0.0.1',
    );

    expect(r).toEqual({ ok: false, error: { type: 'conflict', keyword: 'k3y9q2m7x1' } });
  });

  it('cualquier otro error de create se sigue lanzando', async () => {
    urlCreate.mockRejectedValueOnce(new Error('se cayó la base'));
    const { shortenUrl } = await import('./shorten');

    await expect(
      shortenUrl({ url: 'https://example.com', customKeyword: 'otra' }, null, '127.0.0.1'),
    ).rejects.toThrow('se cayó la base');
  });
});

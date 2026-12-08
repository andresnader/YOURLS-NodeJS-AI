import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const urlFindUnique = vi.fn();
const urlUpdate = vi.fn();

vi.mock('@/lib/prisma', () => ({
  default: {
    url: {
      findUnique: (...a: unknown[]) => urlFindUnique(...a),
      update: (...a: unknown[]) => urlUpdate(...a),
    },
  },
}));

// Un registro que NUNCA resuelve. Si la ruta lo espera, la prueba expira.
const registrarClic = vi.fn(() => new Promise<void>(() => {}));
vi.mock('@/lib/click-tracking', () => ({ registrarClic }));

function peticion(keyword: string) {
  return {
    request: new Request(`https://ameiz.in/${keyword}`, {
      headers: { 'user-agent': 'Mozilla/5.0', 'x-forwarded-for': '186.3.45.10' },
    }),
    context: { params: Promise.resolve({ keyword }) },
  };
}

describe('GET /[keyword]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    urlUpdate.mockResolvedValue({});
  });

  it('responde el redirect sin esperar el registro del clic', async () => {
    urlFindUnique.mockResolvedValue({
      keyword: 'x7k2', url: 'https://spc.ameiz.in/q/tok', redirectType: 307, password: null,
    });

    const { request, context } = peticion('x7k2');
    const res = await GET_con_timeout(request, context);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://spc.ameiz.in/q/tok');
    expect(registrarClic).toHaveBeenCalledOnce();
  });

  it('incrementa el contador de clics', async () => {
    urlFindUnique.mockResolvedValue({
      keyword: 'x7k2', url: 'https://spc.ameiz.in/q/tok', redirectType: 307, password: null,
    });

    const { request, context } = peticion('x7k2');
    await GET_con_timeout(request, context);

    expect(urlUpdate).toHaveBeenCalledWith({
      where: { keyword: 'x7k2' },
      data: { clicks: { increment: 1 } },
    });
  });

  it('usa 301 solo cuando el link lo pide explícitamente', async () => {
    urlFindUnique.mockResolvedValue({
      keyword: 'viejo', url: 'https://ejemplo.com', redirectType: 301, password: null,
    });

    const { request, context } = peticion('viejo');
    const res = await GET_con_timeout(request, context);

    expect(res.status).toBe(301);
  });
});

describe('GET /[keyword] detrás del proxy de Railway', () => {
  // `next start` en el contenedor ve request.url como https://localhost:8080/...;
  // el origen real llega en las cabeceras.
  function detrasDelProxy(keyword: string, extra: Record<string, string> = {}) {
    return {
      request: new Request(`http://localhost:8080/${keyword}`, {
        headers: { host: 'ameiz.in', 'user-agent': 'Mozilla/5.0', ...extra },
      }),
      context: { params: Promise.resolve({ keyword }) },
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('APP_URL', '');
    vi.stubEnv('NODE_ENV', 'production');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('un link 301 sigue respondiendo 301 a su URL guardada', async () => {
    urlFindUnique.mockResolvedValue({
      keyword: 'viejo', url: 'https://ejemplo.com/destino', redirectType: 301, password: null,
    });
    urlUpdate.mockResolvedValue({});

    const { request, context } = detrasDelProxy('viejo');
    const res = await GET_con_timeout(request, context);

    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://ejemplo.com/destino');
  });

  it('en desarrollo la portada y /protected se quedan en local', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    urlFindUnique.mockResolvedValueOnce(null);
    const local = (kw: string) => ({
      request: new Request(`http://localhost:3000/${kw}`, { headers: { host: 'localhost:3000' } }),
      context: { params: Promise.resolve({ keyword: kw }) },
    });

    let r = local('zz');
    expect((await GET_con_timeout(r.request, r.context)).headers.get('location')).toBe('http://localhost:3000/');

    urlFindUnique.mockResolvedValueOnce({ keyword: 'kw', url: 'https://x.com', redirectType: 307, password: 'h' });
    r = local('kw');
    expect((await GET_con_timeout(r.request, r.context)).headers.get('location')).toBe(
      'http://localhost:3000/protected/kw',
    );
  });

  it('una keyword inexistente redirige a la portada pública, no a localhost', async () => {
    urlFindUnique.mockResolvedValue(null);

    const { request, context } = detrasDelProxy('zz');
    const res = await GET_con_timeout(request, context);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://ameiz.in/');
  });

  it('un link con contraseña redirige a /protected/<kw> en el origen público', async () => {
    urlFindUnique.mockResolvedValue({
      keyword: 'secreto', url: 'https://ejemplo.com', redirectType: 307, password: 'hash',
    });

    const { request, context } = detrasDelProxy('secreto');
    const res = await GET_con_timeout(request, context);

    expect(res.headers.get('location')).toBe('https://ameiz.in/protected/secreto');
  });

  it('el catch también redirige al origen público', async () => {
    urlFindUnique.mockRejectedValue(new Error('base caída'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { request, context } = detrasDelProxy('zz');
    const res = await GET_con_timeout(request, context);
    log.mockRestore();

    expect(res.headers.get('location')).toBe('https://ameiz.in/');
  });

  it('APP_URL manda sobre las cabeceras', async () => {
    vi.stubEnv('APP_URL', 'https://corto.example');
    urlFindUnique.mockResolvedValue(null);

    const { request, context } = detrasDelProxy('zz');
    const res = await GET_con_timeout(request, context);

    expect(res.headers.get('location')).toBe('https://corto.example/');
  });
});

type ContextoRuta = { params: Promise<{ keyword: string }> };

/** Falla la prueba si la ruta tarda más de 1s: significaría que espera el registro. */
async function GET_con_timeout(request: Request, context: ContextoRuta) {
  const { GET } = await import('./route');
  return Promise.race([
    GET(request, context),
    new Promise<never>((_, rechazar) =>
      setTimeout(() => rechazar(new Error('la ruta esperó el registro del clic')), 1000),
    ),
  ]);
}

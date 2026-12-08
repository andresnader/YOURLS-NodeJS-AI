import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { origenPublico } from './origen-publico';

function peticion(headers: Record<string, string> = {}, url = 'https://localhost:8080/zz') {
  return new Request(url, { headers });
}

beforeEach(() => {
  vi.stubEnv('APP_URL', '');
  vi.stubEnv('RAILWAY_PUBLIC_DOMAIN', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('origenPublico: APP_URL', () => {
  it('gana sobre las cabeceras y devuelve solo el origen, sin barra final', () => {
    vi.stubEnv('APP_URL', 'https://ameiz.in/ruta/ignorada/');
    expect(origenPublico(peticion({ host: 'otro.com' }))).toBe('https://ameiz.in');
  });

  it('acepta http con puerto', () => {
    vi.stubEnv('APP_URL', 'http://localhost:3000');
    expect(origenPublico(peticion())).toBe('http://localhost:3000');
  });

  it('se ignora si es basura', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('APP_URL', 'esto no es una url');
    expect(origenPublico(peticion({ host: 'ameiz.in' }))).toBe('https://ameiz.in');
  });

  it('se ignora si el protocolo no es http o https', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('APP_URL', 'javascript:alert(1)');
    expect(origenPublico(peticion({ host: 'ameiz.in' }))).toBe('https://ameiz.in');
    vi.stubEnv('APP_URL', 'ftp://ameiz.in');
    expect(origenPublico(peticion({ host: 'ameiz.in' }))).toBe('https://ameiz.in');
  });
});

describe('origenPublico: producción (lista de hosts permitidos)', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
  });

  it('acepta ameiz.in por host y siempre en https', () => {
    expect(origenPublico(peticion({ host: 'ameiz.in' }))).toBe('https://ameiz.in');
  });

  it('ignora x-forwarded-proto: siempre https', () => {
    expect(
      origenPublico(peticion({ host: 'ameiz.in', 'x-forwarded-proto': 'http' })),
    ).toBe('https://ameiz.in');
    expect(
      origenPublico(peticion({ host: 'ameiz.in', 'x-forwarded-proto': 'javascript' })),
    ).toBe('https://ameiz.in');
  });

  it('x-forwarded-host gana sobre host', () => {
    expect(
      origenPublico(peticion({ 'x-forwarded-host': 'ameiz.in', host: 'localhost:8080' })),
    ).toBe('https://ameiz.in');
  });

  it('toma el primer valor de una lista separada por comas', () => {
    expect(origenPublico(peticion({ 'x-forwarded-host': 'ameiz.in, proxy.interno' }))).toBe('https://ameiz.in');
    expect(origenPublico(peticion({ host: 'ameiz.in, evil.com' }))).toBe('https://ameiz.in');
    expect(origenPublico(peticion({ host: 'evil.com, ameiz.in' }))).toBe('https://ameiz.in');
  });

  it('normaliza mayúsculas y un punto final', () => {
    expect(origenPublico(peticion({ host: 'AMEIZ.IN' }))).toBe('https://ameiz.in');
    expect(origenPublico(peticion({ host: 'ameiz.in.' }))).toBe('https://ameiz.in');
  });

  it('acepta RAILWAY_PUBLIC_DOMAIN cuando está definida', () => {
    vi.stubEnv('RAILWAY_PUBLIC_DOMAIN', 'yourls-prod.up.railway.app');
    expect(origenPublico(peticion({ host: 'yourls-prod.up.railway.app' }))).toBe(
      'https://yourls-prod.up.railway.app',
    );
  });

  it('un host fuera de la lista cae a https://ameiz.in', () => {
    expect(origenPublico(peticion({ host: 'evil.com' }))).toBe('https://ameiz.in');
    expect(origenPublico(peticion({ host: 'sub.ameiz.in' }))).toBe('https://ameiz.in');
    expect(origenPublico(peticion({ host: 'ameiz.in.evil.com' }))).toBe('https://ameiz.in');
  });

  it('ameiz.in con puerto no cumple "sin puerto"', () => {
    expect(origenPublico(peticion({ host: 'ameiz.in:8443' }))).toBe('https://ameiz.in');
  });

  it.each([
    'evil.com/x',
    'evil.com@ameiz.in',
    'ameiz.in@evil.com',
    'user:pass@ameiz.in',
    'ameiz.in/ruta',
    'ameiz.in?x=1',
    'ameiz.in#x',
    'a b.com',
    '',
  ])('un host hostil %j no se acepta', (host) => {
    expect(origenPublico(peticion(host ? { host } : {}))).toBe('https://ameiz.in');
  });

  it('userinfo en x-forwarded-host no se acepta aunque host sea válido, ni se filtra', () => {
    expect(
      origenPublico(peticion({ 'x-forwarded-host': 'evil@ameiz.in', host: 'ameiz.in' })),
    ).toBe('https://ameiz.in');
    expect(
      origenPublico(peticion({ 'x-forwarded-host': 'evil@ameiz.in' })),
    ).toBe('https://ameiz.in');
  });

  it.each(['localhost.', 'localhost', 'localhost:3000', '127.1', '127.0.0.1:3000', '0', '0.0.0.0', '[::1]:8080', 'x.railway.internal:8080'])(
    'el host interno %s cae a https://ameiz.in',
    (host) => {
      expect(origenPublico(peticion({ host }))).toBe('https://ameiz.in');
    },
  );

  it.each(['x:99999', 'a:65536', 'ameiz.in:99999'])('el puerto inválido %s no lanza y cae al respaldo', (host) => {
    expect(() => origenPublico(peticion({ host }))).not.toThrow();
    expect(origenPublico(peticion({ host }))).toBe('https://ameiz.in');
  });

  it('sin cabeceras devuelve https://ameiz.in', () => {
    expect(origenPublico(peticion())).toBe('https://ameiz.in');
  });

  it('con APP_URL basura y cabeceras basura no lanza', () => {
    vi.stubEnv('APP_URL', '::::');
    expect(() => origenPublico(peticion({ host: 'x:99999' }))).not.toThrow();
  });
});

describe('origenPublico: desarrollo (no producción)', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development');
  });

  it('localhost con puerto se queda en local, con el protocolo de la petición', () => {
    expect(origenPublico(peticion({ host: 'localhost:3000' }, 'http://localhost:3000/x'))).toBe(
      'http://localhost:3000',
    );
  });

  it('127.0.0.1 también', () => {
    expect(origenPublico(peticion({ host: '127.0.0.1:3000' }, 'http://127.0.0.1:3000/x'))).toBe(
      'http://127.0.0.1:3000',
    );
  });

  it('x-forwarded-proto http o https manda sobre el protocolo de la URL', () => {
    expect(
      origenPublico(peticion({ host: 'localhost:3000', 'x-forwarded-proto': 'https' }, 'http://localhost:3000/x')),
    ).toBe('https://localhost:3000');
    expect(
      origenPublico(peticion({ host: 'localhost:3000', 'x-forwarded-proto': 'javascript' }, 'http://localhost:3000/x')),
    ).toBe('http://localhost:3000');
  });

  it('ameiz.in sigue siendo https', () => {
    expect(origenPublico(peticion({ host: 'ameiz.in' }, 'http://localhost:3000/x'))).toBe('https://ameiz.in');
  });

  it('un host desconocido cae al origen de la propia petición, nunca a producción', () => {
    expect(origenPublico(peticion({ host: 'evil.com' }, 'http://localhost:3000/x'))).toBe('http://localhost:3000');
    expect(origenPublico(peticion({}, 'http://localhost:3000/x'))).toBe('http://localhost:3000');
  });

  it('un puerto inválido no lanza', () => {
    expect(() => origenPublico(peticion({ host: 'localhost:99999' }, 'http://localhost:3000/x'))).not.toThrow();
  });

  it('APP_URL sigue mandando en desarrollo', () => {
    vi.stubEnv('APP_URL', 'https://ameiz.in');
    expect(origenPublico(peticion({ host: 'localhost:3000' }, 'http://localhost:3000/x'))).toBe('https://ameiz.in');
  });
});

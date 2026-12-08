import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { origenPublico } from './origen-publico';

function peticion(headers: Record<string, string> = {}) {
  return new Request('https://localhost:8080/zz', { headers });
}

const APP_URL_ORIGINAL = process.env.APP_URL;

afterEach(() => {
  if (APP_URL_ORIGINAL === undefined) delete process.env.APP_URL;
  else process.env.APP_URL = APP_URL_ORIGINAL;
});

describe('origenPublico', () => {
  describe('APP_URL', () => {
    it('gana sobre las cabeceras y devuelve solo el origen, sin barra final', () => {
      process.env.APP_URL = 'https://ameiz.in/ruta/ignorada/';
      expect(origenPublico(peticion({ host: 'otro.com' }))).toBe('https://ameiz.in');
    });

    it('acepta http con puerto', () => {
      process.env.APP_URL = 'http://localhost:3000';
      expect(origenPublico(peticion())).toBe('http://localhost:3000');
    });

    it('se ignora si es basura', () => {
      process.env.APP_URL = 'esto no es una url';
      expect(origenPublico(peticion({ host: 'ameiz.in' }))).toBe('https://ameiz.in');
    });

    it('se ignora si el protocolo no es http o https', () => {
      process.env.APP_URL = 'javascript:alert(1)';
      expect(origenPublico(peticion({ host: 'ameiz.in' }))).toBe('https://ameiz.in');
      process.env.APP_URL = 'ftp://ameiz.in';
      expect(origenPublico(peticion({ host: 'ameiz.in' }))).toBe('https://ameiz.in');
    });
  });

  describe('cabeceras', () => {
    beforeEach(() => {
      delete process.env.APP_URL;
    });

    it('usa host y https por defecto', () => {
      expect(origenPublico(peticion({ host: 'ameiz.in' }))).toBe('https://ameiz.in');
    });

    it('x-forwarded-host gana sobre host', () => {
      expect(
        origenPublico(peticion({ 'x-forwarded-host': 'ameiz.in', host: 'localhost:8080' })),
      ).toBe('https://ameiz.in');
    });

    it('toma el primer valor de una lista separada por comas', () => {
      expect(
        origenPublico(peticion({ 'x-forwarded-host': 'ameiz.in, proxy.interno' })),
      ).toBe('https://ameiz.in');
    });

    it('respeta x-forwarded-proto http o https', () => {
      expect(
        origenPublico(peticion({ host: 'ameiz.in', 'x-forwarded-proto': 'http' })),
      ).toBe('http://ameiz.in');
      expect(
        origenPublico(peticion({ host: 'ameiz.in', 'x-forwarded-proto': 'https' })),
      ).toBe('https://ameiz.in');
    });

    it('x-forwarded-proto: javascript cae a https', () => {
      expect(
        origenPublico(peticion({ host: 'ameiz.in', 'x-forwarded-proto': 'javascript' })),
      ).toBe('https://ameiz.in');
    });

    it('conserva el puerto', () => {
      expect(origenPublico(peticion({ host: 'ameiz.in:8443' }))).toBe('https://ameiz.in:8443');
    });

    it('un host hostil que no cumple el patrón se descarta', () => {
      expect(origenPublico(peticion({ host: 'evil.com/x' }))).toBe('https://ameiz.in');
      expect(origenPublico(peticion({ host: 'evil.com@x.com' }))).toBe('https://ameiz.in');
      expect(origenPublico(peticion({ host: 'a b.com' }))).toBe('https://ameiz.in');
    });

    it('un x-forwarded-host inválido cae al host válido', () => {
      // Se prueba cada cabecera por orden; la hostil se salta.
      expect(
        origenPublico(peticion({ 'x-forwarded-host': 'evil.com/x', host: 'ameiz.in' })),
      ).toBe('https://ameiz.in');
    });

    it.each(['localhost', 'localhost:8080', '127.0.0.1:3000', '0.0.0.0:8080', 'LOCALHOST'])(
      'el host interno %s se descarta',
      (host) => {
        expect(origenPublico(peticion({ host }))).toBe('https://ameiz.in');
      },
    );

    it('[::1] no pasa el patrón y se descarta', () => {
      expect(origenPublico(peticion({ host: '[::1]:8080' }))).toBe('https://ameiz.in');
    });
  });

  describe('respaldo', () => {
    beforeEach(() => {
      delete process.env.APP_URL;
    });

    it('sin APP_URL ni cabeceras válidas devuelve https://ameiz.in', () => {
      expect(origenPublico(peticion())).toBe('https://ameiz.in');
    });
  });
});

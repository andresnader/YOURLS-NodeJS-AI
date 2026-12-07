import { describe, it, expect } from 'vitest';
import { extractApiKey } from './api-key-header';

describe('extractApiKey', () => {
  it('lee x-api-key', () => {
    expect(extractApiKey(new Headers({ 'x-api-key': ' yn_a ' }))).toBe('yn_a');
  });

  it('lee Authorization: Bearer sin distinguir mayúsculas del esquema', () => {
    expect(extractApiKey(new Headers({ authorization: 'Bearer yn_b' }))).toBe('yn_b');
    expect(extractApiKey(new Headers({ authorization: 'bearer yn_b' }))).toBe('yn_b');
  });

  it('x-api-key tiene prioridad sobre Bearer', () => {
    const h = new Headers({ 'x-api-key': 'yn_a', authorization: 'Bearer yn_b' });
    expect(extractApiKey(h)).toBe('yn_a');
  });

  it('devuelve null sin llave o con otro esquema', () => {
    expect(extractApiKey(new Headers())).toBeNull();
    expect(extractApiKey(new Headers({ authorization: 'Basic abc' }))).toBeNull();
  });
});

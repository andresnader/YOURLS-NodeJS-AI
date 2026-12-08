import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const lookupApiKey = vi.fn();
vi.mock('@/lib/api-key', () => ({
  lookupApiKey: (...a: unknown[]) => lookupApiKey(...a),
}));

const callMcpTool = vi.fn();
vi.mock('@/lib/mcp', () => ({
  listMcpTools: () => [],
  callMcpTool: (...a: unknown[]) => callMcpTool(...a),
}));

import { POST } from './route';

function llamada(headers: Record<string, string>) {
  return new Request('http://localhost:8080/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': 'k', ...headers },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: { name: 'shorten_url', arguments: {} },
    }),
  });
}

describe('POST /api/mcp: origen de los enlaces cortos', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('APP_URL', '');
    vi.stubEnv('NODE_ENV', 'production');
    lookupApiKey.mockResolvedValue({ userId: 'u1', username: 'u', role: 'USER' });
    callMcpTool.mockResolvedValue({ content: [] });
  });

  it('usa el host público', async () => {
    await POST(llamada({ host: 'ameiz.in' }));
    expect(callMcpTool.mock.calls[0][2].baseUrl).toBe('https://ameiz.in');
  });

  it('un host interno cae al origen por defecto, no a localhost', async () => {
    await POST(llamada({ host: 'localhost:8080' }));
    expect(callMcpTool.mock.calls[0][2].baseUrl).toBe('https://ameiz.in');
  });

  it('x-forwarded-proto: javascript no se cuela en el origen', async () => {
    await POST(llamada({ host: 'ameiz.in', 'x-forwarded-proto': 'javascript' }));
    expect(callMcpTool.mock.calls[0][2].baseUrl).toBe('https://ameiz.in');
  });
});

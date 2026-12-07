/**
 * Único lugar donde se lee la llave de API de una petición, para que el proxy,
 * getSession y el endpoint MCP no puedan discrepar: si el proxy deja pasar una
 * petición por una llave, getSession debe resolver esa misma llave a su usuario.
 * Sin dependencias, para poder usarse también desde el runtime del proxy.
 */
export function extractApiKey(headers: { get(name: string): string | null }): string | null {
  const direct = headers.get('x-api-key');
  if (direct) return direct.trim();
  const auth = headers.get('authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return null;
}

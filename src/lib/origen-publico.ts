/**
 * Origen público (esquema + host, sin barra final) con el que se arman URLs
 * absolutas: redirecciones, QR, enlaces cortos devueltos por la API.
 *
 * Detrás del proxy de Railway la app corre con `next start` en el puerto 8080 y
 * `request.url` trae el origen del propio contenedor (https://localhost:8080),
 * no https://ameiz.in. Por eso nunca se usa `request.url` como base.
 *
 * Orden: APP_URL (variable de servidor, no NEXT_PUBLIC_*) → cabecera
 * x-forwarded-host / host, validada → https://ameiz.in.
 */

const ORIGEN_POR_DEFECTO = 'https://ameiz.in';
const HOST_VALIDO = /^[a-z0-9.-]+(:\d+)?$/i;
const HOSTS_INTERNOS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]']);

function desdeAppUrl(): string | null {
  const bruto = process.env.APP_URL?.trim();
  if (!bruto) return null;
  try {
    const url = new URL(bruto);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Primer valor de la cabecera si pasa el patrón y no es un host interno. */
function hostPublico(valor: string | null): string | null {
  const candidato = valor?.split(',')[0]?.trim();
  if (!candidato || !HOST_VALIDO.test(candidato)) return null;
  const hostname = candidato.split(':')[0].toLowerCase();
  if (HOSTS_INTERNOS.has(hostname)) return null;
  return candidato;
}

export function origenPublico(request: Request): string {
  const configurado = desdeAppUrl();
  if (configurado) return configurado;

  const host =
    hostPublico(request.headers.get('x-forwarded-host')) ??
    hostPublico(request.headers.get('host'));
  if (host) {
    const proto = request.headers.get('x-forwarded-proto')?.trim();
    return `${proto === 'http' ? 'http' : 'https'}://${host}`;
  }

  return ORIGEN_POR_DEFECTO;
}

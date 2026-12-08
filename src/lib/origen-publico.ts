/**
 * Origen público (esquema + host, sin barra final) con el que se arman URLs
 * absolutas: redirecciones, QR, enlaces cortos devueltos por la API.
 *
 * Detrás del proxy de Railway la app corre con `next start` en el puerto 8080 y
 * `request.url` trae el origen del propio contenedor (https://localhost:8080),
 * no https://ameiz.in. Por eso `request.url` no se usa como base en producción.
 *
 * Es una lista de hosts permitidos, no una validación de formato: las cabeceras
 * `x-forwarded-host` y `host` pueden venir del cliente, así que solo se
 * aceptan nombres que conocemos.
 *
 *  1. APP_URL (variable de servidor, no NEXT_PUBLIC_*), si es una URL http(s).
 *  2. x-forwarded-host, si no host, solo si el hostname está permitido:
 *     - ameiz.in y RAILWAY_PUBLIC_DOMAIN, sin puerto, siempre en https;
 *     - fuera de producción, localhost y 127.0.0.1 (con puerto opcional).
 *  3. Respaldo: fuera de producción el origen de la propia petición (para que
 *     el desarrollo nunca salte a producción); en producción https://ameiz.in.
 *
 * Nunca lanza.
 */

const ORIGEN_POR_DEFECTO = 'https://ameiz.in';
const HOST_PUBLICO = 'ameiz.in';
const HOSTS_LOCALES = new Set(['localhost', '127.0.0.1']);
// Cualquier cosa que no sea un host (ruta, userinfo, consulta, espacios).
const NO_ES_HOST = /[\s/\\?#@]/;

const enProduccion = () => process.env.NODE_ENV === 'production';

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

/** Host de la cabecera ya normalizado (minúsculas, sin punto final) o null. */
function leerHost(valor: string | null): URL | null {
  const primero = valor?.split(',')[0]?.trim().toLowerCase();
  if (!primero || NO_ES_HOST.test(primero)) return null;
  try {
    const url = new URL(`https://${primero}`);
    if (url.username || url.password || url.pathname !== '/') return null;
    // `new URL` conserva el punto final de un FQDN: se quita uno solo.
    if (url.hostname.endsWith('.')) url.hostname = url.hostname.slice(0, -1);
    return url.hostname ? url : null;
  } catch {
    return null;
  }
}

function hostsPublicos(): Set<string> {
  const hosts = new Set([HOST_PUBLICO]);
  const railway = process.env.RAILWAY_PUBLIC_DOMAIN?.trim().toLowerCase();
  if (railway) hosts.add(railway);
  return hosts;
}

function protocoloDeLaPeticion(request: Request): 'http' | 'https' {
  const reenviado = request.headers.get('x-forwarded-proto')?.trim();
  if (reenviado === 'http' || reenviado === 'https') return reenviado;
  try {
    return new URL(request.url).protocol === 'http:' ? 'http' : 'https';
  } catch {
    return 'https';
  }
}

function desdeCabeceras(request: Request): string | null {
  const publicos = hostsPublicos();
  const candidatos = [
    request.headers.get('x-forwarded-host'),
    request.headers.get('host'),
  ];

  for (const candidato of candidatos) {
    const host = leerHost(candidato);
    if (!host) continue;

    if (publicos.has(host.hostname) && host.port === '') {
      return `https://${host.hostname}`;
    }
    if (!enProduccion() && HOSTS_LOCALES.has(host.hostname)) {
      return `${protocoloDeLaPeticion(request)}://${host.host}`;
    }
  }
  return null;
}

export function origenPublico(request: Request): string {
  try {
    const origen = desdeAppUrl() ?? desdeCabeceras(request);
    if (origen) return origen;

    if (!enProduccion()) return new URL(request.url).origin;
  } catch {
    // Cae al origen por defecto: esta función nunca debe lanzar.
  }
  return ORIGEN_POR_DEFECTO;
}

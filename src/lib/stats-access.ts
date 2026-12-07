import { getSession } from '@/lib/session';
import { getOwnedLink } from '@/lib/link-edit';

/**
 * Regla de la vista de estadísticas de un enlace: solo su dueño o un ADMIN.
 * "No existe" y "no es tuyo" dan el mismo resultado (false), para no revelar
 * qué palabras existen. La usa la página /admin/stats/[keyword]; las rutas de
 * la API aplican la misma regla en línea.
 */
export async function canViewLinkStats(keyword: string): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  return (await getOwnedLink(keyword, session)) !== null;
}

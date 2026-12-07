# Unir y desplegar la integración con el Cotizador: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dejar en producción (`ameiz.in`) la rama `feat/integracion-cotizador`, con lo justo para que SPC cree enlaces cortos de cotizaciones de forma confiable.

**Architecture:** la rama avanza a `master` sin conflictos (avance directo: `origin/master` = `236171c` es la base). Antes de unir se agregan tres arreglos chicos de la API y un `railway.json` con un comando previo al despliegue que aplica el esquema (`prisma db push`). Así las dos columnas nuevas de `User` existen antes de que arranque el código nuevo.

**Tech Stack:** Next.js 16.2.3, Prisma 6.19.3 con `db push` (el repo no usa migraciones), Vitest 3.2.7, Railway (Railpack).

**Spec:** `~/Desktop/Code/cotizador-ameizin/docs/superpowers/specs/2026-12-07-cotizacion-viva-design.md`, sección 11 (parte 0 de la entrega). Contexto de la rama: `docs/plans/2026-09-17-integracion-cotizador.md`.

## Global Constraints

- Servicio de Railway: proyecto «YOURLS AMEIZIN», servicio `YOURLS-NodeJS-AI`, rama `master` del repo `andresnader/YOURLS-NodeJS-AI`, dominio `ameiz.in`, 1 réplica, sin espera de CI (`checkSuites: false`). **Empujar a `master` despliega a producción.**
- El empuje a `master` (Tarea 5) se hace solo con el visto bueno de Andrés, pedido justo antes.
- Los enlaces que ya existen redirigen igual: `redirectType` 301 da 301; cualquier otro valor da 307 (`src/app/[keyword]/route.ts:52`, sin cambios).
- La rama no agrega variables de entorno, y este plan tampoco. Las variables de Railway se leen solo por nombre: nunca se imprimen `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET` ni una llave de API.
- Node `^20.19.0 || >=22.12.0` (lo exige vite 7.3.6). En la Mac hay v26.
- `next build` también revisa los tipos de las pruebas (`tsconfig` incluye `**/*.ts`): una prueba mal tipada rompe el despliegue.
- No tocar la rama `origin/railway/code-change-QT81_l`.
- Mensajes de commit en español, con el estilo del repo (`feat:`, `fix:`, `docs:`), terminados en `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **La base de producción no coincide con el esquema de `master`.** Si hay diferencias fuera de las dos columnas, `db push` en el paso previo las aplica (si no destruyen datos) o aborta el despliegue (si los destruyen). Lo esperado es que solo agregue `webhookUrl` y `webhookSecret`. La Tarea 5 lee el registro del paso previo y para si aplicó algo más.
2. **El plugin de WordPress lee estadísticas de enlaces que no son suyos.** Desde la Tarea 3 recibe 403. Lo esperado es que siga funcionando con los enlaces de su propio usuario. Andrés lo confirma en la Tarea 5.
3. **Un cliente manda una llave revocada o vencida.** Desde la Tarea 1 recibe 401 en vez de crear un enlace anónimo. Una llave válida no cambia nada. Lo cubre la prueba de la Tarea 1 (la llave vencida pasa por el mismo `getSession() === null`).
4. **Dos pedidos piden la misma palabra al mismo tiempo.** Lo esperado es 409 para el segundo, no 500. Lo cubre la Tarea 2.
5. **Un redespliegue mientras se registran clics.** Los `Log` en vuelo se pierden (conocido desde `443c0c9`; el contador `clicks` sí se guarda). Se acepta y no se prueba.

## Lo que SPC usa de aquí (interfaz para la parte 5 de SPC)

- `POST https://ameiz.in/api/v1/shorten` con las cabeceras `content-type: application/json` y `x-api-key: <llave del usuario spc>`.
- Cuerpo: `{"url": "https://cotizacion.ameiz.in/c/<token>", "customKeyword": "<10 caracteres de [a-z0-9]>", "redirectType": 307, "title": "Cotización"}`.
- Respuestas:
  - 200 con `{success: true, data: {keyword, …}}`: el enlace corto es `https://ameiz.in/<data.keyword>`.
  - 409 `conflict`: la palabra ya existe; se reintenta con otra.
  - 401: llave mala.
  - Cualquier otra: falla.
- La palabra se guarda en minúsculas (`sanitizeKeyword`, `src/lib/shorten.ts:29`). Por eso SPC la arma de `[a-z0-9]` y no de base62.
- YOURLS lee la URL destino al crear el enlace (`fetchMetadata`): pide la pantalla del PIN y no ve datos.
- Sin webhook de clics en esta etapa: `webhookUrl` y `webhookSecret` quedan nulos.

---

### Antes de empezar: línea base de la rama

- [ ] **Paso 1: Estado limpio en la rama**

Run: `cd ~/Desktop/Code/yourls-ameizin && git fetch origin && git switch feat/integracion-cotizador && git status -sb`
Expected: `## feat/integracion-cotizador...origin/feat/integracion-cotizador`, sin cambios.

- [ ] **Paso 2: Dependencias y verificación completa**

Run: `npm ci && npx tsc --noEmit && npm test && npm run lint && npm run build`
Expected: `tsc` sin errores; `Test Files  4 passed`, `Tests  25 passed`; `lint` sin errores; el build termina con la lista de rutas. Si algo falla aquí, se arregla antes de la Tarea 1, en su propio commit `fix:`.

---

### Tarea 1: Una `x-api-key` inválida responde 401

Hoy una llave inválida crea un enlace **anónimo** con 200 (`getSession` devuelve `null` y la ruta es pública). SPC creería que el enlace es suyo.

**Files:**
- Modify: `src/lib/handlers/shorten-handler.ts` (`shortenPost`, justo después de `getSession()`)
- Test: `src/lib/handlers/shorten-handler.test.ts` (nuevo)

**Interfaces:**
- Consumes: `getSession(): Promise<SessionPayload | null>` (`src/lib/session.ts`), `unauthorized(detail?)` (`src/lib/api-error.ts:40`).
- Produces: `POST /api/v1/shorten` y `POST /api/shorten` responden 401 `application/problem+json` cuando llega `x-api-key` y no resuelve a una sesión.

- [ ] **Paso 1: Escribir las pruebas que fallan**

Simular `@/lib/session` y `@/lib/shorten` con el mismo patrón de `src/app/api/v1/stats/[keyword]/route.test.ts`.

```ts
it('responde 401 si la x-api-key no es válida, sin crear el enlace', async () => {
  getSession.mockResolvedValue(null);
  const res = await shortenPost(pedido({ url: 'https://example.com' }, { 'x-api-key': 'yn_invalida' }));
  expect(res.status).toBe(401);
  expect(shortenUrl).not.toHaveBeenCalled();
});

it('sin x-api-key ni sesión sigue creando el enlace anónimo como hoy', async () => {
  getSession.mockResolvedValue(null);
  shortenUrl.mockResolvedValue({ ok: true, data: { keyword: 'abc123' } });
  const res = await shortenPost(pedido({ url: 'https://example.com' }));
  expect(res.status).toBe(200);
  expect(shortenUrl).toHaveBeenCalledWith(expect.anything(), null, expect.any(String));
});
```

`pedido(cuerpo, cabeceras = {})` arma un `new Request('https://ameiz.in/api/v1/shorten', { method: 'POST', headers: { 'content-type': 'application/json', ...cabeceras }, body: JSON.stringify(cuerpo) })`.

- [ ] **Paso 2: Correrlas y verlas fallar**

Run: `npx vitest run src/lib/handlers/shorten-handler.test.ts`
Expected: la primera FALLA (`expected 200 to be 401`); la segunda pasa.

- [ ] **Paso 3: Implementar**

En `shortenPost`: `if (!session && request.headers.get('x-api-key')) return unauthorized('Invalid API key');`, antes de leer el cuerpo.

- [ ] **Paso 4: Correr toda la suite**

Run: `npm test && npx tsc --noEmit`
Expected: 27 pruebas pasan; `tsc` sin errores.

- [ ] **Paso 5: Commit**

```bash
git add src/lib/handlers/shorten-handler.ts src/lib/handlers/shorten-handler.test.ts
git commit -m "fix: una x-api-key inválida responde 401 en vez de crear un enlace anónimo"
```

---

### Tarea 2: Dos pedidos con la misma palabra dan 409, no 500

`shortenUrl` revisa si la palabra existe y después crea el enlace. Si dos pedidos llegan juntos, el segundo choca con la restricción única (`P2002`) y sale como 500.

**Files:**
- Modify: `src/lib/shorten.ts` (`shortenUrl`, alrededor de `prisma.url.create`)
- Test: `src/lib/shorten.test.ts` (nuevo)

**Interfaces:**
- Produces: `shortenUrl` devuelve `{ ok: false, error: { type: 'conflict', keyword } }` cuando `create` lanza un error con `code === 'P2002'`. Cualquier otro error se sigue lanzando.

- [ ] **Paso 1: Escribir la prueba que falla**

Simular `@/lib/prisma` (`url.findUnique` resuelve `null`; `url.create` rechaza con `Object.assign(new Error('Unique constraint'), { code: 'P2002' })`), `@/lib/metadata` (`fetchMetadata` resuelve `{ title: null, favicon: null }`) y `@/lib/blacklist` (`isBlacklisted` devuelve `false`).

```ts
it('convierte el choque de la restricción única en conflict', async () => {
  const r = await shortenUrl({ url: 'https://example.com', customKeyword: 'k3y9q2m7x1' }, null, '127.0.0.1');
  expect(r).toEqual({ ok: false, error: { type: 'conflict', keyword: 'k3y9q2m7x1' } });
});

it('cualquier otro error de create se sigue lanzando', async () => {
  urlCreate.mockRejectedValueOnce(new Error('se cayó la base'));
  await expect(shortenUrl({ url: 'https://example.com', customKeyword: 'otra' }, null, '127.0.0.1')).rejects.toThrow('se cayó la base');
});
```

- [ ] **Paso 2: Correr y ver fallar**

Run: `npx vitest run src/lib/shorten.test.ts`
Expected: la primera FALLA (la promesa rechaza con `Unique constraint`); la segunda pasa.

- [ ] **Paso 3: Implementar**

Envolver solo el `prisma.url.create` en `try/catch`. Si el error es un objeto con `code === 'P2002'`, devolver `conflict`. En otro caso, volver a lanzarlo.

- [ ] **Paso 4: Suite completa**

Run: `npm test && npx tsc --noEmit`
Expected: 29 pruebas pasan.

- [ ] **Paso 5: Commit**

```bash
git add src/lib/shorten.ts src/lib/shorten.test.ts
git commit -m "fix: dos pedidos con la misma palabra dan 409 en vez de 500"
```

---

### Tarea 3: El alias viejo de estadísticas revisa el dueño

`6243931` agregó la revisión del dueño en `GET /api/v1/stats/:keyword`. Pero `GET /api/stats/:keyword`, el alias que usa el plugin de WordPress, sigue entregando las estadísticas de cualquier palabra a cualquier llave válida. Si no se arregla, la revisión de la rama se puede saltar.

**Files:**
- Modify: `src/app/api/stats/[keyword]/route.ts`
- Test: `src/app/api/stats/[keyword]/route.test.ts` (nuevo, mismo patrón que el de v1)

**Interfaces:**
- Produces: la misma regla que v1 (dueño o `ADMIN`). La respuesta exitosa conserva la forma de siempre, `{ success: true, data: { ...stats, clicks } }`, y los errores conservan la forma `{ error: '…' }`: 401 `Unauthorized`, 404 `URL not found`, 403 `Forbidden`.

- [ ] **Paso 1: Escribir las pruebas que fallan**

```ts
it('devuelve 403 si la palabra es de otro usuario', async () => {
  getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
  urlFindUnique.mockResolvedValue({ userId: 'u-2' });
  const res = await GET(new Request('https://ameiz.in'), contexto('x7k2'));
  expect(res.status).toBe(403);
  expect(await res.json()).toEqual({ error: 'Forbidden' });
  expect(getKeywordStats).not.toHaveBeenCalled();
});

it('el dueño recibe la forma de siempre', async () => {
  getSession.mockResolvedValue({ id: 'u-1', username: 'ana', role: 'USER' });
  urlFindUnique.mockResolvedValue({ userId: 'u-1' });
  getKeywordStats.mockResolvedValue({ keyword: 'x7k2', totalClicks: 4 });
  const res = await GET(new Request('https://ameiz.in'), contexto('x7k2'));
  expect(await res.json()).toEqual({ success: true, data: { keyword: 'x7k2', totalClicks: 4, clicks: 4 } });
});

it('ADMIN lee cualquier palabra', async () => { /* role 'ADMIN', userId 'u-2' → 200 */ });
it('sin sesión, 401 sin consultar nada', async () => { /* getSession → null → 401, urlFindUnique no llamado */ });
```

- [ ] **Paso 2: Correr y ver fallar**

Run: `npx vitest run "src/app/api/stats/[keyword]/route.test.ts"`
Expected: «403» y «el dueño…» FALLAN; las otras dos pasan.

- [ ] **Paso 3: Implementar**

Antes de `getKeywordStats`: `prisma.url.findUnique({ where: { keyword }, select: { userId: true } })`. Si no hay fila, 404. Si `session.role !== 'ADMIN' && url.userId !== session.id`, 403 `{ error: 'Forbidden' }`.

- [ ] **Paso 4: Suite completa**

Run: `npm test && npx tsc --noEmit`
Expected: 33 pruebas pasan.

- [ ] **Paso 5: Commit**

```bash
git add "src/app/api/stats/[keyword]/route.ts" "src/app/api/stats/[keyword]/route.test.ts"
git commit -m "fix: el alias /api/stats revisa el dueño del enlace como v1"
```

---

### Tarea 4: El esquema se aplica antes de cada despliegue

**Files:**
- Create: `railway.json`
- Modify: `docs/plans/2026-09-17-integracion-cotizador.md`. Agregar al final una línea que remita a este plan: el `db push` manual queda reemplazado por el paso previo al despliegue.

**Interfaces:**
- Produces: Railway corre `npx prisma db push --skip-generate` en la imagen nueva, con las variables del servicio, antes de cambiar el tráfico. Si el paso falla, el despliegue no sale y sigue la versión anterior. `prisma` está en `dependencies`, así que existe en la imagen.

- [ ] **Paso 1: Probar que el cambio de esquema solo agrega**

Run:
```bash
mkdir -p "$TMPDIR/yourls-esquema" && git show origin/master:prisma/schema.prisma > "$TMPDIR/yourls-esquema/master.prisma"
npx prisma migrate diff --from-schema-datamodel "$TMPDIR/yourls-esquema/master.prisma" --to-schema-datamodel prisma/schema.prisma --script
```
Expected: solo `ALTER TABLE "User" ADD COLUMN "webhookSecret" TEXT, ADD COLUMN "webhookUrl" TEXT;` (el orden puede variar). Nada más.

- [ ] **Paso 2: Crear `railway.json`**

```json
{
  "$schema": "https://railway.com/railway.schema.json",
  "deploy": {
    "preDeployCommand": ["npx prisma db push --skip-generate"]
  }
}
```

Solo `deploy.preDeployCommand`. Lo demás (Railpack, comando de arranque, dominio, réplicas) sigue saliendo del panel de Railway.

- [ ] **Paso 3: Validar**

Run: `npx prisma validate && node -e "JSON.parse(require('fs').readFileSync('railway.json','utf8'))" && npm run build`
Expected: `The schema at prisma/schema.prisma is valid`, sin error de JSON, y build correcto.

- [ ] **Paso 4: Commit y empuje de la rama**

```bash
git add railway.json docs/plans/2026-09-17-integracion-cotizador.md
git commit -m "chore: aplicar el esquema de Prisma antes de cada despliegue en Railway"
git push origin feat/integracion-cotizador
```

---

### Tarea 5: Unir a `master` y desplegar (producción)

**Files:** ninguno.

- [ ] **Paso 1: Avance directo en local**

Run: `git switch master && git pull --ff-only && git merge --ff-only feat/integracion-cotizador`
Expected: `Fast-forward`. Si no es avance directo, parar: `master` cambió desde el 07/12.

- [ ] **Paso 2: Verificación sobre lo unido**

Run: `npm ci && npx tsc --noEmit && npm test && npm run lint && npm run build`
Expected: todo verde, 33 pruebas.

- [ ] **Paso 3: Pedir el visto bueno de Andrés**

Mensaje: «Listo para desplegar ameiz.in: N commits nuevos. Antes de arrancar, el despliegue agrega dos columnas vacías a `User`. ¿Empujo a master?». Esperar un sí explícito.

- [ ] **Paso 4: Empujar y vigilar**

Run: `git push origin master`. Después, `list-deployments` del proyecto `d1183c08-4b14-4a88-b107-e2920fe05348`, servicio `a3211bd7-2efc-44c1-8583-18f35d7ee64d`, hasta `SUCCESS`.
Expected: el registro del paso previo dice `Your database is now in sync with your Prisma schema` y no menciona cambios fuera de `User`. Si menciona otros, avisar a Andrés antes de seguir.

- [ ] **Paso 5: Pruebas de humo sin secretos**

```bash
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://ameiz.in/<palabra de un enlace existente que indique Andrés>
curl -s -o /dev/null -w '%{http_code}\n' https://ameiz.in/api/v1/stats/<misma palabra>
curl -s -o /dev/null -w '%{http_code}\n' https://ameiz.in/api/stats/<misma palabra>
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://ameiz.in/api/v1/shorten -H 'content-type: application/json' -H 'x-api-key: yn_invalida' -d '{"url":"https://example.com"}'
curl -s -o /dev/null -w '%{http_code}\n' https://ameiz.in/api/v1/openapi.json
```
Expected: `301` o `307` con el destino de siempre; `401`; `401`; `401`; `200`.

- [ ] **Paso 6: Lo que confirma Andrés**

1. Entra al panel de `ameiz.in`: el ingreso lee la fila `User` con sus columnas nuevas.
2. Abre las estadísticas en el plugin de WordPress y ve que cargan.

Si algo falla, se vuelve al despliegue anterior desde Railway. Las columnas son nulas, así que el código viejo funciona igual con ellas.

---

### Tarea 6: La llave de SPC (la hace Andrés; puede esperar a la parte 5 de SPC)

- [ ] **Paso 1:** Andrés crea en `ameiz.in` un usuario `spc` con rol `USER` y una llave de API para él (`POST /api/keys` o el panel). La llave se muestra una sola vez. El agente no la ve ni la pide.
- [ ] **Paso 2:** Andrés la guarda en Railway, proyecto «Super Cotizador», servicio `super-cotizador-api`, como variable sellada `SPC_YOURLS_API_KEY`.
- [ ] **Paso 3:** El agente confirma que la variable existe, solo por su nombre (`get-service-config` → `variableNames`).

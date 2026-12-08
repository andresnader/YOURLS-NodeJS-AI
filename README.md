## Proyecto YOURLS Node.js

**URL shortener con capacidades AI construido con Next.js, Prisma y PostgreSQL.**

---

## 🤖 Para Agentes IA: Consultar Contexto en Mind

> **IMPORTANTE**: Antes de modificar código, consulta el espacio de Mind para entender el contexto del proyecto.

Este proyecto usa **Mind** para persistir contexto, decisiones y conocimiento acumulado.

```
Espacio: projects/YOURLS-NodeJS-AI
```

### Memorias clave disponibles:

| Memoria | Descripción |
|---------|-------------|
| `project-overview` | Arquitectura general, tech stack, features |
| `database-schema` | Modelos Prisma (Url, Log, User, Option) |
| `api-review-analysis` | Análisis de API, vulnerabilidades, mejoras |
| `redirection-engine` | Flujo de redirección y tracking |
| `mvp-specification` | Requisitos y decisiones originales |

### Documentación adicional:
- `docs/api-review.md` - Análisis completo del API con recomendaciones

### Tech Stack
- **Frontend**: Next.js 15+, React 19, Tailwind CSS 4
- **Backend**: Next.js API Routes, Prisma ORM
- **Database**: PostgreSQL
- **Auth**: Custom con bcryptjs

### Características
- Acortamiento de URLs con keywords personalizados
- Análisis de clicks y estadísticas en tiempo real
- Monitoreo de salud de enlaces
- Generación de códigos QR
- Soporte multi-usuario con roles (ADMIN/USER)
- Extracción de metadatos y favicons

---

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Variables de entorno opcionales

- `APP_URL`: origen público del servicio (por ejemplo `https://ameiz.in`). Es opcional. Si está definida y es una URL `http(s)`, se usa como base de las redirecciones (`/[keyword]`, `/protected/<kw>`), de los QR, de los enlaces cortos del MCP y del redirect al login. Si no está, el origen se deduce de la cabecera `Host`/`X-Forwarded-Host` solo cuando es `ameiz.in` (o `RAILWAY_PUBLIC_DOMAIN`); en desarrollo (`npm run dev`) se queda en `localhost`, y en producción cae a `https://ameiz.in`. Es una variable de servidor, no `NEXT_PUBLIC_*`. Detrás del proxy de Railway `request.url` trae el origen del contenedor (`https://localhost:8080`), por eso no se usa.
- `NEXT_PUBLIC_APP_URL`: si está definida, el endpoint de QR la usa antes que `APP_URL`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

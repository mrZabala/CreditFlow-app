# CreditFlow CRM — Frontend React + TypeScript + Vite

Aplicación empresarial para el CRM **CreditFlow**, desarrollada con **React 19, TypeScript estricto, Vite, TanStack Query, Axios, React Hook Form, Zod, Tailwind CSS y Recharts**.

Se comunica exclusivamente con la API REST ASP.NET Core (.NET 10) de CreditFlow. **Nunca accede directamente a SQL Server.**

---

## Documentación Técnica Incluida

- [`ENDPOINTS.md`](./ENDPOINTS.md): Inventario completo de controladores, rutas, DTOs, enums, errores de negocio, estado de migraciones y endpoints pendientes.
- [`PERMISSIONS_MATRIX.md`](./PERMISSIONS_MATRIX.md): Matriz completa de roles (`Admin`, `Analyst`, `Collector`) y políticas (`AdminOnly`, `CanManageCredits`, `CanRegisterPayments`, `CanManageCollections`, `CanViewReports`).

---

## Requisitos

- **Node.js** 20+ (probado con Node v24)
- **npm** 10+
- **Backend CreditFlow** (.NET 10 SDK + SQL Server / LocalDB) ejecutándose en local (`http://localhost:5050` o `https://localhost:7293`)

---

## Instalación

```bash
npm install
```

---

## Variables de Entorno

Copia `.env.example` a `.env.development` (o `.env`) y ajusta `VITE_API_URL` según el perfil con el que ejecutes el backend:

```env
VITE_API_URL=http://localhost:5050
VITE_API_PREFIX=/api
VITE_APP_NAME=CreditFlow
```

> Nunca incluyas secretos, contraseñas ni cadenas de conexión de base de datos en archivos `.env` del frontend.

---

## Comandos Disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo de Vite (`http://localhost:5173`) |
| `npm run build` | Ejecuta verificación de tipos (`tsc --noEmit`) y construye el bundle de producción |
| `npm run preview` | Sirve localmente el build de producción |
| `npm run typecheck` | Verifica tipos de TypeScript estricto |
| `npm run lint` | Ejecuta ESLint sobre todo el proyecto |
| `npm run format` | Formatea el código fuente con Prettier |
| `npm run test` | Ejecuta la suite completa de pruebas con Vitest + Testing Library + MSW |
| `npm run test:watch` | Ejecuta Vitest en modo interactivo |

---

## Estructura del Proyecto

```text
src/
├── app/                # App, providers globales y enrutador con guards RBAC
├── components/         # Primitivas UI accesibles (Button, Badge, Card, States, Forms, Modal, Pagination, Breadcrumbs)
├── config/             # Variables de entorno y matriz de políticas/roles
├── features/
│   ├── auth/           # Login, registro, perfil, 403, AuthContext, RequirePermission
│   ├── clients/        # Listado paginado, búsqueda exacta por documento, crear/editar/eliminar, detalle
│   ├── loan-products/  # Catálogo de productos, activar/desactivar, CRUD AdminOnly
│   ├── loans/          # Listado paginado, filtros, originación con simulación en vivo, detalle con cronograma
│   ├── installments/   # Consulta de cuotas por préstamo o cliente con filtros de estado y fecha
│   ├── payments/       # Listado paginado, registro idempotente, comprobante de distribución, reversión AdminOnly
│   ├── collections/    # Promesas vencidas, gestiones por préstamo, registro con validaciones de promesa
│   ├── reports/        # Dashboard ejecutivo + Reportes (Portfolio, Aging, Collector Performance, exportación CSV)
│   ├── notifications/  # Vista informativa del módulo pendiente en backend
│   └── settings/       # Cambio de rol de usuario (AdminOnly) + estado de parámetros del sistema
├── hooks/              # useDebounce, useTheme
├── layouts/            # AppLayout responsive con sidebar colapsable, breadcrumbs y tema claro/oscuro
├── lib/                # Axios centralizado (refresh single-flight), errorNormalizer, queryClient, storage
├── test/               # Setup de Vitest, handlers MSW y renderWithProviders
├── types/              # ApiError, paginación y enums numéricos reales del backend
└── utils/              # Formateadores RD$, porcentajes, fechas e idempotency keys
```

---

## Autenticación, Roles y Permisos

- El backend emite un **JWT Bearer** (60 min) y un **Refresh Token rotativo** (7 días) en el cuerpo JSON de `/api/auth/login` y `/api/auth/register`.
- La sesión se almacena en `sessionStorage` y memoria; nunca se imprimen tokens en consola ni se almacenan contraseñas.
- Ante un `401`, el interceptor de Axios realiza un único `POST /api/auth/refresh` (cola de peticiones concurrentes), actualiza el token y reintenta las solicitudes en curso. Si el refresh falla, limpia la sesión y redirige a `/login`.
- Al cerrar sesión, se revoca el token en `POST /api/auth/revoke`.
- Los componentes `<RequirePermission permission="..." />` y `<ProtectedRoute requiredPermission="..." />` reflejan exactamente las políticas del backend; toda autorización definitiva se aplica en ASP.NET Core.

---

## Generación de Tipos desde Swagger/OpenAPI

Cuando el backend esté ejecutándose en modo `Development`, el documento OpenAPI se encuentra en:

```text
http://localhost:5050/swagger/v1/swagger.json
```

Puedes generar tipos TypeScript opcionalmente con:

```bash
npx openapi-typescript http://localhost:5050/swagger/v1/swagger.json -o src/types/openapi.generated.ts
```

---

## Solución de Problemas

- **Error de red (`ERR_NETWORK`):** Verifica que el backend esté corriendo (`dotnet run --project CreditFlow/CreditFlow.csproj`) y que `VITE_API_URL` coincida con el puerto (`http://localhost:5050` para perfil HTTP o `https://localhost:7293` para HTTPS).
- **Error de certificado HTTPS local:** Usa `http://localhost:5050` en `.env.development` o confía el certificado con `dotnet dev-certs https --trust`.
- **Error `LOAN_AUTH_001` (403):** Los usuarios con rol `Analyst` tienen tope de originación de `RD$ 200,000`.
- **Error `404 PROD_007`:** El backend retorna 404 cuando no hay productos crediticios activos; el frontend lo interpreta automáticamente como lista vacía.

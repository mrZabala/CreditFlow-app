# CreditFlow RD — Matriz de Roles y Permisos (Aislamiento Estricto)

> **Principio rector:** Solo **Admin** puede hacer todo. Cada rol tiene un perímetro operativo estricto; las vistas, menús y acciones de un rol están bloqueadas (`403`) y ocultas para los demás. La autorización real se exige en ASP.NET Core.

---

## 1. Roles del Sistema (`AppRoles`)

| Rol | Perímetro Exacto |
| --- | --- |
| **Admin** | Control total. **Único rol** autorizado para gestionar usuarios (`/users`: crear, editar, archivar/restaurar), importar data de cualquier entidad (`/portfolios`: mapeo universal, plantillas, división en partes iguales, reasignación, archivo), gestionar productos crediticios, eliminar clientes, revertir pagos y configurar el sistema. |
| **Analyst** *(Crédito y Auditoría)* | Directorio de clientes (crear/editar), productos (solo lectura), originación y simulación de préstamos (tope RD\$ 200,000), cuotas, registro de pagos, supervisión de **solo lectura** de carteras (`/portfolios`), consulta de cobranzas/promesas y reportes ejecutivos. **Sin acceso (`403`)** a `/users`, `/settings` ni `/my-portfolio`. |
| **Collector** *(Gestor de Cobros)* | Dashboard personal de cobros, **Mi Cartera** (`/my-portfolio` — solo sus cuentas asignadas de cualquier banco/entidad con campos dinámicos `extraData`), registro de pagos, sus gestiones/promesas (`/collections`) y **Mi Desempeño** (`/reports`). **Sin acceso (`403`)** a `/users`, `/portfolios`, `/clients`, `/loan-products`, `/loans`, `/installments` ni `/settings`. |

---

## 2. Matriz Completa por Vista y Acción

| Ruta / Módulo | Acción | Política | Admin | Analyst | Collector |
| --- | --- | --- | :---: | :---: | :---: |
| `/dashboard` | Ejecutivo Global (cartera total, clientes, aging) | `CanManageCredits` | Sí | Sí | — |
| `/dashboard` | Panel Personal del Gestor (solo mi cartera y mis promesas) | Rol `Collector` | — | — | Sí |
| `/my-portfolio` | Cola diaria de cuentas asignadas + registrar gestión + ver `extraData` | `CanWorkAssignedPortfolio` | Sí | 403 | Sí (propias) |
| `/portfolios` | Ver lotes, distribución y cuentas (auditoría) | `CanViewAllPortfolios` | Sí | Sí (solo lectura) | 403 |
| `/portfolios` | Importar archivo (CSV/Excel/TXT/PDF), mapear columnas, plantillas, dividir en partes iguales, reasignar, archivar | `CanManagePortfolios` (`AdminOnly`) | Sí | No | 403 |
| `/clients` | Listar / ver detalle / crear / editar | `CanManageCredits` | Sí | Sí | 403 |
| `/clients` | Eliminar cliente | `AdminOnly` | Sí | No | 403 |
| `/loan-products` | Ver catálogo | `CanManageCredits` | Sí | Sí | 403 |
| `/loan-products` | Crear / editar / activar-desactivar / eliminar | `AdminOnly` | Sí | No | 403 |
| `/loans`, `/installments` | Consultar préstamos y cuotas / Simular / Originar | `CanManageCredits` | Sí (sin tope) | Sí (≤ RD\$ 200k) | 403 |
| `/payments` | Consultar y registrar pagos | `CanRegisterPayments` | Sí | Sí | Sí |
| `/payments` | Revertir pago | `AdminOnly` | Sí | No | No |
| `/collections` | Ver promesas y gestiones | `Authorize` | Sí (todas) | Sí (auditoría) | Sí (propias) |
| `/collections` | Registrar gestión | `CanManageCollections` | Sí | No | Sí |
| `/reports` | Portfolio Summary + Aging | `CanManageCredits` | Sí | Sí | No |
| `/reports` | Desempeño de cobradores | `CanViewReports` | Sí (todos) | Sí (todos) | Sí (solo propio) |
| `/users` | Listar (con recolección en vivo vs meta), crear, editar, asignar meta, archivar/restaurar usuarios | `CanManageUsers` (`AdminOnly`) | Sí | 403 | 403 |
| `/teams` | Crear/editar/archivar equipos de gestores y asignar metas grupales e individuales | `CanManageTeams` (`AdminOnly`) | Sí | 403 | 403 |
| `/settings` | Configuración administrativa | `AdminOnly` | Sí | 403 | 403 |

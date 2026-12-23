# CreditFlow API — Inventario de Endpoints

> **Fuente de verdad:** Inspección directa del backend .NET 10 (`C:\Users\pelie\source\repos\MyDev\CreditFlow`), sus 7 controladores, DTOs, servicios, `Program.cs`, `GlobalExceptionFilterAttribute.cs` y migraciones de EF Core.

---

## 1. Configuración Base y Seguridad

- **URLs locales (`launchSettings.json`):**
  - HTTP: `http://localhost:5050`
  - HTTPS: `https://localhost:7293`
- **Prefijo API:** `/api`
- **Swagger/OpenAPI (Development):** `/swagger` y `/swagger/v1/swagger.json`
- **Health Checks y Root (Públicos):**
  - `GET /` → `{ "service": "CreditFlow API", "status": "ok" }`
  - `GET /health` → Estado de SQL Server (ASP.NET Core HealthChecks)
  - `GET /hc` → Estado de SQL Server (ASP.NET Core HealthChecks)
- **Autenticación:** JWT Bearer (`Authorization: Bearer <token>`)
  - **Algoritmo:** HMAC-SHA256 (`SecurityAlgorithms.HmacSha256`)
  - **Expiración Access Token:** 60 minutos (`Jwt:ExpirationMinutes`)
  - **ClockSkew:** 1 minuto
  - **Refresh Token:** Opaco (64 bytes Base64), almacenado en tabla `auth.RefreshTokens`, vigencia 7 días, rotación en cada refresh (`POST /api/auth/refresh`), enviado en body JSON (no cookie HttpOnly).
  - **CORS:** Política `EveryOne` (`AllowAnyOrigin`, `AllowAnyHeader`, `AllowAnyMethod`). **No usar `withCredentials: true`** porque el backend usa `AllowAnyOrigin()`.
  - **Claims del JWT:** `sub`, `nameidentifier`, `UserId`, `Username`, `name`, `role` (`ClaimTypes.Role`).
- **Serialización de Enums:** Enteros (configuración por defecto de `System.Text.Json`).

---

## 2. Enums del Backend (Valores Numéricos Reales)

| Enum | Valores |
| --- | --- |
| `RiskLevel` | `1` = Low (Bajo), `2` = Medium (Medio), `3` = High (Alto), `4` = Blocked (Bloqueado) |
| `LoanStatus` | `1` = Requested (Solicitado), `2` = Approved (Aprobado), `3` = Current (Al Día), `4` = Overdue (En Mora), `5` = Paid (Pagado), `6` = WrittenOff (Castigado) |
| `InstallmentStatus` | `1` = Pending (Pendiente), `2` = PartiallyPaid (Pagada Parcial), `3` = Paid (Pagada), `4` = Overdue (Vencida) |
| `PaymentMethod` | `1` = Cash (Efectivo), `2` = Transfer (Transferencia), `3` = Card (Tarjeta), `4` = Deposit (Depósito) |
| `CollectionChannel` | `1` = Call (Llamada), `2` = WhatsApp, `3` = Email (Correo), `4` = Visit (Visita), `5` = SMS |
| `CollectionOutcome` | `1` = PromiseToPay (Promesa de Pago), `2` = NoContact (Sin Contacto), `3` = RefusalToPay (Negativa de Pago), `4` = Restructuring (Acuerdo de Reestructuración) |
| `Status` | `1` = Active (Activo), `2` = Inactive (Inactivo) |

---

## 3. Paginación Estándar

**Query params (`PagedRequestDto`):**
- `pageNumber` (`int`, default `1`, min `1`)
- `pageSize` (`int`, default `20`, rango `1..100`)
- `search` (`string`, opcional)
- `sortBy` (`string`, opcional; actualmente cada repositorio ordena por su campo predeterminado según `sortDescending`)
- `sortDescending` (`bool`, default `false`)

**Respuesta (`PagedResponseDto<T>`):**
```json
{
  "items": [],
  "pageNumber": 1,
  "pageSize": 20,
  "totalCount": 0,
  "totalPages": 0,
  "hasPreviousPage": false,
  "hasNextPage": false
}
```

---

## 4. Formato de Errores (`ErrorResponse` y ValidationProblemDetails)

**Errores de negocio / filtros (`GlobalExceptionFilterAttribute` y `OnForbidden`):**
```json
{
  "code": "CLIENT_001",
  "message": "Ya existe un cliente con el mismo número de documento.",
  "statusCode": 409,
  "timestamp": "2026-12-15T00:00:00Z"
}
```

**Errores de validación de modelo ASP.NET Core (`400 Bad Request`):**
```json
{
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "Name": ["El nombre del producto es obligatorio."]
  },
  "traceId": "..."
}
```

---

## 5. Inventario Completo por Controlador

### 5.1 AuthController (`/api/auth`)

| Método | Ruta | Auth / Política | Entrada | Salida / HTTP |
| --- | --- | --- | --- | --- |
| `GET` | `/api/auth/roles` | `AllowAnonymous` | — | `200` `RoleResponseDto[]` |
| `POST` | `/api/auth/register` | `AllowAnonymous` | Body: `RegisterUserDto` | `200` `AuthResponseDto` |
| `POST` | `/api/auth/login` | `AllowAnonymous` | Body: `LoginRequestDto` | `200` `AuthResponseDto` |
| `POST` | `/api/auth/refresh` | `AllowAnonymous` | Body: `RefreshTokenRequestDto` | `200` `AuthResponseDto` |
| `POST` | `/api/auth/revoke` | `Authorize` | Body: `RefreshTokenRequestDto` | `204 NoContent` |
| `PUT` | `/api/auth/users/{id}/role` | `AdminOnly` | Route: `id:int`, Body: `UpdateUserRoleDto` | `200` `UserResponseDto` |
| `GET` | `/api/auth/me` | `Authorize` | — | `200` `UserResponseDto` |

**DTOs:**
- `LoginRequestDto`: `{ usernameOrEmail, password }`
- `RegisterUserDto`: `{ fullName, username, email, password, roleId }`
- `RefreshTokenRequestDto`: `{ refreshToken }`
- `UpdateUserRoleDto`: `{ roleId }`
- `AuthResponseDto`: `{ token, refreshToken, user: UserResponseDto }`
- `UserResponseDto`: `{ id, fullName, username, email, role, lastLoginDate }`
- `RoleResponseDto`: `{ id, name, description }`

**Errores de negocio:** `AUTH_001` (401), `AUTH_002` (403), `AUTH_003` (409), `AUTH_004` (404), `AUTH_REFRESH_001` (400), `AUTH_REFRESH_002` (401), `AUTH_REFRESH_003` (404), `AUTH_ROLE_001` (404), `AUTH_FORBIDDEN` (403).

---

### 5.2 ClientsController (`/api/clients`)

| Método | Ruta | Auth / Política | Entrada | Salida / HTTP |
| --- | --- | --- | --- | --- |
| `GET` | `/api/clients` | `Authorize` | — | `200` `ClientResponseDto[]` |
| `GET` | `/api/clients/paged` | `Authorize` | Query: `PagedRequestDto` (busca en `FullName`, `DocumentNumber`, `Email`; ordena por `FullName`) | `200` `PagedResponseDto<ClientResponseDto>` |
| `GET` | `/api/clients/{id}` | `Authorize` | Route: `id:int` | `200` `ClientResponseDto` |
| `GET` | `/api/clients/by-document/{documentNumber}` | `Authorize` | Route: `documentNumber:string` | `200` `ClientResponseDto` |
| `POST` | `/api/clients` | `CanManageCredits` | Body: `CreateClientDto` | `200` `ClientResponseDto` |
| `PUT` | `/api/clients/{id}` | `CanManageCredits` | Route: `id:int`, Body: `UpdateClientDto` | `200` `ClientResponseDto` |
| `DELETE` | `/api/clients/{id}` | `AdminOnly` | Route: `id:int` | `204 NoContent` |

**DTOs:**
- `CreateClientDto`: `{ documentNumber, fullName, phone, email, address, monthlyIncome, creditLimit, riskLevel }`
- `UpdateClientDto`: extiende `CreateClientDto` + `{ id, active }`
- `ClientResponseDto`: extiende `CreateClientDto` + `{ id, active }`

**Validaciones y errores de negocio:**
- `creditLimit >= 0` (`CLIENT_005`, 400)
- `documentNumber` único normalizado sin guiones/espacios (`CLIENT_001`, 409)
- `email` único en minúsculas (`CLIENT_003`, 409)
- Cliente no encontrado (`CLIENT_002`, 404)
- No eliminar cliente con préstamos activos (`CLIENT_006`, 409)

---

### 5.3 LoanProductsController (`/api/loan-products`)

| Método | Ruta | Auth / Política | Entrada | Salida / HTTP |
| --- | --- | --- | --- | --- |
| `GET` | `/api/loan-products` | `Authorize` | Query: `onlyActive?: bool` (default `true`) | `200` `LoanProductResponseDto[]` (o `404 PROD_007` si no hay registros) |
| `GET` | `/api/loan-products/{id}` | `Authorize` | Route: `id:int` | `200` `LoanProductResponseDto` |
| `POST` | `/api/loan-products` | `AdminOnly` | Body: `CreateLoanProductDto` | `201 Created` `LoanProductResponseDto` |
| `PUT` | `/api/loan-products/{id}` | `AdminOnly` | Route: `id:int`, Body: `UpdateLoanProductDto` | `200` `LoanProductResponseDto` |
| `DELETE` | `/api/loan-products/{id}` | `AdminOnly` | Route: `id:int` | `204 NoContent` |

**DTOs:**
- `CreateLoanProductDto`: `{ name (req, max 100), defaultInterestRate (0..100), lateFeeRate (0..100), minTermMonths (1..360), maxTermMonths (1..360) }`
- `UpdateLoanProductDto`: extiende `CreateLoanProductDto` + `{ active }`
- `LoanProductResponseDto`: `{ id, name, defaultInterestRate, lateFeeRate, minTermMonths, maxTermMonths, active, creationDate }`

**Errores de negocio:** `PROD_001` (404), `PROD_002` (409 nombre duplicado en update), `PROD_003` (400 plazos inválidos), `PROD_004` (400 tasa negativa), `PROD_005` (400 mora negativa), `PROD_006` (409 nombre duplicado en create), `PROD_007` (404 lista vacía).

---

### 5.4 LoansController (`/api/loans`)

| Método | Ruta | Auth / Política | Entrada | Salida / HTTP |
| --- | --- | --- | --- | --- |
| `GET` | `/api/loans` | `Authorize` | — | `200` `LoanResponseDto[]` |
| `GET` | `/api/loans/{id}` | `Authorize` | Route: `id:int` | `200` `LoanDetailResponseDto` (incluye `installments[]`) |
| `GET` | `/api/loans/client/{clientId}` | `Authorize` | Route: `clientId:int` | `200` `LoanResponseDto[]` (incluye `installments[]`) |
| `GET` | `/api/loans/paged` | `Authorize` | Query: `PagedRequestDto`, `status?: LoanStatus`, `clientId?: int` (busca en `LoanNumber`; ordena por `DisbursementDate`) | `200` `PagedResponseDto<LoanResponseDto>` |
| `POST` | `/api/loans` | `CanManageCredits` | Body: `CreateLoanDto` | `200` `LoanDetailResponseDto` |
| `POST` | `/api/loans/simulate` | `CanManageCredits` | Body: `SimulateLoanDto` | `200` `LoanSimulationResponseDto` |

**DTOs:**
- `CreateLoanDto`: `{ clientId, loanProductId, principalAmount, termMonths, interestRate?, startDate, firstPaymentDate }`
- `SimulateLoanDto`: `{ loanProductId, principalAmount, termMonths, customInterestRate?, startDate }`
- `LoanResponseDto`: `{ id, loanNumber, clientId, loanProductId, principalAmount, interestRate, lateFeeRate, termMonths, totalAmount, remainingBalance, status, disbursementDate, firstPaymentDate, installments: InstallmentResponseDto[] }`
- `LoanDetailResponseDto`: extiende `LoanResponseDto` + `{ clientName, loanProductName }`
- `InstallmentResponseDto`: `{ id, installmentNumber, dueDate, principalAmount, interestAmount, lateFeeAmount, totalDue, amountPaid, status, paidDate }`
- `LoanSimulationResponseDto`: `{ monthlyPayment, totalInterest, totalToPay, installments: LoanSimulationInstallmentDto[] }`

**Reglas y errores de negocio:**
- Analistas limitados a `RD$ 200,000` (`LOAN_AUTH_001`, 403).
- `principalAmount > 0` (`LOAN_004`, 400).
- Cliente activo y no bloqueado (`CLIENT_001` 404, `CLIENT_003` 400).
- Crédito disponible suficiente (`CLIENT_004`, 400).
- Producto activo y plazo dentro de `[MinTermMonths, MaxTermMonths]` (`PROD_001` 404, `PROD_002` 400).
- Préstamo no encontrado (`LOAN_001`, 404).

---

### 5.5 PaymentsController (`/api/payments`)

| Método | Ruta | Auth / Política | Entrada | Salida / HTTP |
| --- | --- | --- | --- | --- |
| `GET` | `/api/payments/{id}` | `Authorize` | Route: `id:int` | `200` `PaymentResponseDto` |
| `GET` | `/api/payments/loan/{loanId}` | `Authorize` | Route: `loanId:int` | `200` `PaymentResponseDto[]` |
| `GET` | `/api/payments/paged` | `Authorize` | Query: `PagedRequestDto` (busca en `ReceiptNumber`, `ReferenceNumber`; ordena por `PaymentDate`) | `200` `PagedResponseDto<PaymentResponseDto>` |
| `POST` | `/api/payments` | `CanRegisterPayments` | Body: `CreatePaymentDto` | `200` `PaymentResponseDto` |
| `POST` | `/api/payments/{id}/reverse` | `AdminOnly` | Route: `id:int`, Query: `reason:string` | `200` `PaymentResponseDto` |

**DTOs:**
- `CreatePaymentDto`: `{ loanId, amount, totalPaid, paymentDate, paymentMethod, referenceNumber, notes, idempotencyKey }`
- `PaymentResponseDto`: `{ id, loanId, amount, totalPaid, receiptNumber, paymentDate, paymentMethod, referenceNumber, notes, idempotencyKey, isReversed, reversedDate, reversalReason, allocations: PaymentAllocationResponseDto[] }`
- `PaymentAllocationResponseDto`: `{ id, installmentId, appliedToLateFee, appliedToInterest, appliedToPrincipal, installment }`

**Reglas y errores de negocio:**
- Idempotencia por `idempotencyKey`: retorna pago previo sin duplicar.
- `amount > 0` (`PAY_001`, 400), préstamo no pagado (`LOAN_003`, 400), monto no excede saldo (`PAY_003`, 400).
- Distribución en cascada: Mora → Interés → Capital.
- Anulación: pago no encontrado (`PAY_004`, 404), ya anulado (`PAY_005`, 409).

---

### 5.6 CollectionsController (`/api/collections`)

| Método | Ruta | Auth / Política | Entrada | Salida / HTTP |
| --- | --- | --- | --- | --- |
| `GET` | `/api/collections/loan/{loanId}` | `Authorize` | Route: `loanId:int` | `200` `CollectionActionResponseDto[]` |
| `GET` | `/api/collections/overdue-promises` | `Authorize` | — (para rol `Collector` el backend filtra solo sus propias gestiones) | `200` `CollectionActionResponseDto[]` |
| `POST` | `/api/collections` | `CanManageCollections` | Body: `CreateCollectionActionDto` | `200` `CollectionActionResponseDto` |

**DTOs:**
- `CreateCollectionActionDto`: `{ loanId, actionDate, channel, outcome, notes, promiseDate?, promisedAmount? }`
- `CollectionActionResponseDto`: extiende `CreateCollectionActionDto` + `{ id }`

**Reglas y errores de negocio:**
- Préstamo existente y con saldo pendiente (`LOAN_001` 404, `LOAN_003` 400).
- Si `outcome === CollectionOutcome.PromiseToPay (1)`: `promiseDate` debe ser fecha futura (`COLL_001`, 400) y `promisedAmount > 0` (`COLL_002`, 400).

---

### 5.7 ReportsController (`/api/reports`)

| Método | Ruta | Auth / Política | Entrada | Salida / HTTP |
| --- | --- | --- | --- | --- |
| `GET` | `/api/reports/portfolio-summary` | `CanManageCredits` | — | `200` `PortfolioSummaryDto` |
| `GET` | `/api/reports/aging` | `CanManageCredits` | — | `200` `AgingBucketDto[]` |
| `GET` | `/api/reports/collector-performance` | `CanViewReports` | — (para `Collector` filtra por su propio usuario) | `200` `CollectorPerformanceDto[]` |

**DTOs:**
- `PortfolioSummaryDto`: `{ totalCapitalPlaced, currentOutstandingBalance, totalOverdue, totalCollected, activeLoans, paidLoans, overdueLoans }`
- `AgingBucketDto`: `{ bucket, balance, loanCount }` (`"Current"`, `"1-30 días"`, `"31-60 días"`, `"61-90 días"`, `"+90 días"`)
- `CollectorPerformanceDto`: `{ collector, actions, promisesToPay, fulfilledPromises, fulfillmentPercentage }`

---

## 6. Módulos y Endpoints Faltantes en el Backend (No Inventados)

| Módulo / Funcionalidad | Estado en Backend | Comportamiento en Frontend |
| --- | --- | --- |
| **Cuotas globales (`/api/installments`)** | No existe controlador independiente. Las cuotas se consultan vía `GET /api/loans/{id}` y `GET /api/loans/client/{clientId}`. | Pantalla `/installments` consulta cuotas reales filtrando por préstamo o cliente desde los endpoints reales de préstamos, e indica que no existe endpoint global `/api/installments`. |
| **Notificaciones (`/api/notifications`)** | Tabla `notifications.NotificationLogs` existe en migraciones, pero no hay controlador ni endpoints HTTP. | Pantalla informativa en `/notifications` documentando el contrato pendiente. Sin datos ficticios. |
| **Configuración del sistema (`/api/settings`)** | Tabla `configuration.SystemSettings` existe y se siembra en `DatabaseSeeder`, pero no hay controlador HTTP. | Pantalla `/settings` (AdminOnly) ofrece gestión real de roles de usuario (`PUT /api/auth/users/{id}/role` + `GET /api/auth/roles`) y documenta que `/api/settings` y `GET /api/auth/users` aún no están expuestos en la API. |
| **Actualizar/Eliminar préstamos (`PUT/DELETE /api/loans/{id}`)** | No implementados en `LoansController`. | No se renderizan acciones de edición o eliminación inexistentes. |
| **Listado de usuarios (`GET /api/auth/users`)** | No implementado en `AuthController`. | La actualización de rol permite ingresar el ID de usuario manualmente con selector real de roles desde `GET /api/auth/roles`. |

---

## 7. Estado de Migraciones de Entity Framework Core

Directorio: `CreditFlow.DataAccess/Migrations/`

1. `20261212040509_InitialCreate`
2. `20261214175434_OrganizeTablesIntoSchemas`
3. `20261214190000_EnterpriseSecurityAndConcurrency`
4. `20261215003018_OrganizeTablesIntoSche`
5. `20261215090000_ProductionClosure` (agrega `ParentLoanId`, `AssignedCollectorId`, tablas `configuration.SystemSettings` y `notifications.NotificationLogs`)

`DatabaseSeeder.SeedAsync` ejecuta `await context.Database.MigrateAsync()` al iniciar cuando `Seed:Enabled = true`, sembrando los 3 roles (`Admin`, `Analyst`, `Collector`), 4 productos crediticios iniciales y 3 configuraciones de sistema.

---

## 8. Hallazgos de Validación en Vivo contra el Backend (.NET 10)

Durante la validación real contra `http://localhost:5050` (compilación con 0 errores, `/health` = `200 Healthy`, `/swagger/v1/swagger.json` accesible, `/api/auth/login` = `200 OK`, `/api/auth/refresh` = rotación confirmada, `/api/clients`, `/api/loan-products`, `/api/loans`, `/api/collections/overdue-promises`, `/api/reports/*` = `200 OK`, y rutas protegidas sin token = `401`), se detectaron **2 discrepancias reales en el backend** que no fueron enmascaradas en el frontend:

### Hallazgo 1 — `PagedRequestDto` exige `Search` y `SortBy` como obligatorios (`400 Bad Request`)
- **Endpoints afectados:** `GET /api/clients/paged`, `GET /api/loans/paged`, `GET /api/payments/paged`
- **Error real retornado cuando se omite `search` o `sortBy` (o se envían vacíos):**
  ```json
  {
    "title": "One or more validation errors occurred.",
    "status": 400,
    "errors": {
      "Search": ["The Search field is required."],
      "SortBy": ["The SortBy field is required."]
    }
  }
  ```
- **Causa raíz:** En `CreditFlow.Common/Models/PagedRequestDto.cs` (proyecto con `<Nullable>enable</Nullable>`), `Search` y `SortBy` están declarados como `string` no-nullable, por lo que `[ApiController]` aplica validación `[Required]` implícita. Con `search` no vacío y `sortBy` informado (ej. `?pageNumber=1&pageSize=5&search=a&sortBy=fullName`), el endpoint responde `200 OK`.
- **Modificación necesaria en backend:** Cambiar `Search` y `SortBy` a opcionales en `CreditFlow.Common/Models/PagedRequestDto.cs`:
  ```csharp
  public string? Search { get; set; }
  public string? SortBy { get; set; }
  ```

### Hallazgo 2 — `POST /api/auth/register` devuelve `500 Internal Server Error`
- **Endpoint afectado:** `POST /api/auth/register`
- **Causa raíz:** `BaseRepository<T>.GetByIdAsync` consulta con `.AsNoTracking()`. En `AuthService.RegisterAsync`, al asignar la entidad desacoplada `user.Role = role;` y ejecutar `_users.AddAsync(user)`, EF Core marca el `Role` existente como `Added` e intenta reinsertarlo en `auth.Roles`.
- **Modificación necesaria en backend:** En `CreditFlow.Service/Services/Concrete/AuthService.cs`, asignar `user.RoleId = role.Id;` sin adjuntar el `Role` desacoplado como `Added` (y cargar el nombre de rol al generar el JWT/DTO) o recuperar el rol con tracking.


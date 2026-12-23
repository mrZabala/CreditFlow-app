# Prompt Completo para el Backend (.NET 10) de CreditFlow RD

Copia y pega este prompt en el repositorio del backend (`CreditFlow` — .NET 10, ASP.NET Core Web API, EF Core, SQL Server) para que funcione **100% a la par** con el frontend React (`CreditFlowRD`).

---

```markdown
# Prompt de Implementación Backend — CreditFlow RD (.NET 10 Web API)

Actúa como un arquitecto senior de .NET 10, ASP.NET Core Web API, Entity Framework Core y SQL Server.

Debes extender el backend existente de **CreditFlow** (`CreditFlow`, `CreditFlow.Service` / `BussinesLogic`, `CreditFlow.DataAccess`, `CreditFLow.Domain`, `CreditFlow.Common`) respetando estrictamente su arquitectura en capas, `GlobalExceptionFilterAttribute`, `ErrorResponse`, `BusinessException`, JWT Bearer, AutoMapper, auditoría (`IAuditableEntity`) y migraciones de EF Core.

---

## PARTE 0 — Correcciones críticas en el backend actual (Obligatorias)

Antes de agregar nuevos módulos, corrige estos 2 bugs detectados en la validación en vivo:

1. **`CreditFlow.Common/Models/PagedRequestDto.cs`**:
   - Cambiar `Search` y `SortBy` a nullable para evitar `400 Bad Request` (`"The Search field is required."`) cuando no se envían en query string:
     ```csharp
     public string? Search { get; set; }
     public string? SortBy { get; set; }
     ```
2. **`CreditFlow.Service/Services/Concrete/AuthService.cs` (`RegisterAsync`)**:
   - `BaseRepository.GetByIdAsync` usa `.AsNoTracking()`, por lo que asignar `user.Role = role;` hace que EF Core intente reinsertar el `Role` existente y falle con `500`.
   - Solución: asignar `user.RoleId = role.Id;` (sin adjuntar `role` como `Added`), guardar, y usar `role` solo para mapear/generar el JWT.
   - Además, como **solo el Admin puede crear usuarios**, protege `POST /api/auth/register` con `[Authorize(Policy = SecurityPolicies.AdminOnly)]` (ya no `[AllowAnonymous]`).

---

## PARTE 1 — Nuevas Políticas de Autorización y Enums (`CreditFlow.Common`)

### 1.1 Políticas (`SecurityPolicies.cs` y `Program.cs`)
Mantener `AppRoles` (`Admin`, `Analyst`, `Collector`) y agregar las políticas:
- `AdminOnly` → `Admin`
- `CanManageUsers` → `Admin`
- `CanManageTeams` → `Admin`
- `CanViewTeamPerformance` → `Admin`, `Analyst`
- `CanManagePortfolios` → `Admin`
- `CanViewAllPortfolios` → `Admin`, `Analyst`
- `CanWorkAssignedPortfolio` → `Admin`, `Collector`
- `CanManageCredits` → `Admin`, `Analyst`
- `CanRegisterPayments` → `Admin`, `Analyst`, `Collector`
- `CanManageCollections` → `Admin`, `Collector`
- `CanViewReports` → `Admin`, `Analyst`, `Collector`

### 1.2 Nuevos Enums (valores numéricos EXACTOS — serialización entera por defecto)

```csharp
public enum PortfolioCollectionType
{
    CompulsiveCollection = 1,   // Cobro Compulsivo
    CreditCardSales = 2,        // Tarjetas de Crédito (Venta)
    CreditCardRecovery = 3,     // Tarjetas de Crédito (Recuperación)
    PersonalLoans = 4,          // Préstamos Personales
    PreventiveCollection = 5,   // Cobro Preventivo
    WrittenOffPortfolio = 6     // Cartera Castigada
}

public enum PortfolioBatchStatus
{
    PendingAssignment = 1,
    Assigned = 2,
    InProgress = 3,
    Completed = 4,
    Archived = 5
}

public enum PortfolioAccountStatus
{
    Pending = 1,
    Contacted = 2,
    PromiseToPay = 3,
    PaymentAgreement = 4,
    Paid = 5,
    Unreachable = 6,
    LegalEscalation = 7
}

public enum SplitStrategy
{
    EqualCount = 1,        // División en partes iguales por cantidad de cuentas
    BalancedByAmount = 2   // División balanceada por monto adeudado (greedy min-heap)
}
```

### 1.3 Aislamiento Estricto por Rol en Controladores Existentes
Para garantizar que un `Collector` nunca acceda a datos globales de otros bancos ni a módulos de originación:
- `ClientsController`: aplicar `[Authorize(Policy = SecurityPolicies.CanManageCredits)]` a nivel de controlador (solo `Admin` y `Analyst`; `DELETE` mantiene `AdminOnly`).
- `LoanProductsController`: aplicar `[Authorize(Policy = SecurityPolicies.CanManageCredits)]` para lectura (`Admin` y `Analyst`) y `AdminOnly` para `POST`/`PUT`/`DELETE`.
- `LoansController`: aplicar `[Authorize(Policy = SecurityPolicies.CanManageCredits)]` a nivel de controlador (`Admin` y `Analyst`).
- `PaymentsController`: mantener `CanRegisterPayments` (`Admin`, `Analyst`, `Collector`), filtrando `GET /api/payments/paged` por `CreateBy == currentUsername` cuando el rol es `Collector`.
- `CollectionsController`: un `Collector` solo consulta y crea gestiones propias.

---

## PARTE 2 — Entidades de Dominio y Migración EF Core

Agregar las siguientes entidades en `CreditFLow.Domain/Entities` (heredando de `BaseEntity` / `IAuditableEntity`) y configurarlas en esquema `collections` o `portfolios`:

### 2.1 `PortfolioBatch`
- `BatchCode` (`string`, único, auto-generado ej. `CART-2026-0001`)
- `Name` (`string`, max 150)
- `SourceEntity` (`string`, max 150 — cualquier banco, financiera, cooperativa, telecom o comercio cedente)
- `Currency` (`string`, max 5, default `"DOP"` — soporta `"DOP"`, `"USD"`, `"EUR"`)
- `CollectionType` (`PortfolioCollectionType`)
- `FileName` (`string`, max 260)
- `FileType` (`string`, max 15 — `csv`, `xlsx`, `xls`, `txt`, `pdf`)
- `TotalRecords` (`int`)
- `ValidRecords` (`int`)
- `InvalidRecords` (`int`)
- `TotalDebtAmount` (`decimal(18,2)`)
- `Status` (`PortfolioBatchStatus`)
- `ImportedBy` (`string`, max 100)
- Navegación: `ICollection<PortfolioAccount> Accounts`

### 2.2 `PortfolioAccount`
- `PortfolioBatchId` (`int`, FK → `PortfolioBatches`)
- `ExternalAccountNumber` (`string`, max 100 — número de tarjeta, préstamo, contrato o factura de la entidad)
- `DocumentNumber` (`string`, max 30 — cédula/RNC/pasaporte normalizado sin guiones ni espacios)
- `DebtorName` (`string`, max 180)
- `Phone` (`string`, max 40)
- `SecondaryPhone` (`string?`, max 40)
- `Email` (`string?`, max 150)
- `Address` (`string?`, max 300)
- `ProductName` (`string?`, max 120 — ej. "Visa Gold", "Préstamo Consumo", "Plan Postpago")
- `PrincipalBalance` (`decimal(18,2)`)
- `InterestBalance` (`decimal(18,2)`)
- `LateFeeBalance` (`decimal(18,2)`)
- `TotalDebt` (`decimal(18,2)`)
- `DaysPastDue` (`int`)
- `Status` (`PortfolioAccountStatus`, default `Pending`)
- `AssignedCollectorId` (`int?`, FK → `auth.Users`)
- `AssignedAt` (`DateTime?`)
- `LastActionDate` (`DateTime?`)
- `NextPromiseDate` (`DateTime?`)
- `NextPromiseAmount` (`decimal(18,2)?`)
- `Notes` (`string?`, max 1000)
- `ExtraDataJson` (`string?`, `NVARCHAR(MAX)` — JSON `Dictionary<string, string>` con **todas las columnas adicionales** no mapeadas del archivo del banco, ej. `Sucursal`, `Oficial`, `LimiteTarjeta`, `FechaCorte`, `Garantia`, etc. — cero pérdida de información sin importar la entidad)
- `ClientId` (`int?`, FK opcional → `crm.Clients` si se vincula)
- Navegación: `PortfolioBatch`, `User? AssignedCollector`, `ICollection<PortfolioAccountAction> Actions`
- Índices recomendados: `(PortfolioBatchId, ExternalAccountNumber)` único, `(AssignedCollectorId, Status)`, `DocumentNumber`.

### 2.3 `PortfolioMappingTemplate` (Plantillas reutilizables multi-entidad)
- `Name` (`string`, max 120 — ej. "Formato Tarjetas Banco X")
- `SourceEntity` (`string`, max 150)
- `Currency` (`string`, max 5, default `"DOP"`)
- `ColumnMappingJson` (`string`, `NVARCHAR(MAX)` — JSON con el mapeo `PortfolioColumnMapping`)
- Permite al Admin guardar el formato de cualquier banco/entidad y reutilizarlo en futuras importaciones en 1 clic.

### 2.3 `PortfolioAccountAction`
- `PortfolioAccountId` (`int`, FK → `PortfolioAccounts`)
- `ActionDate` (`DateTime`)
- `Channel` (`CollectionChannel`)
- `Outcome` (`CollectionOutcome`)
- `ResultingStatus` (`PortfolioAccountStatus`)
- `Notes` (`string`, max 1000)
- `PromiseDate` (`DateTime?`)
- `PromisedAmount` (`decimal(18,2)?`)
- `CreatedByUserId` (`int`, FK → `auth.Users`)

### 2.4 `CollectorTeam` y `CollectorGoal` (Equipos de Gestores y Metas)
Agregar las entidades en esquema `portfolios` / `collections`:
- **`CollectorTeam`**: `Name` (max 120), `Description` (max 400), `SupervisorUserId` (`int?`, FK → `auth.Users`), `Currency` (max 5, default `"DOP"`), `TeamGoalAmount` (`decimal(18,2)`), `GoalDueDate` (`DateTime?`), `Active` (`bool`). Navegación: `ICollection<User> Members` (o tabla intermedia / FK `User.TeamId`).
- **`CollectorGoal`** (o campos de meta activa en `CollectorGoal` con `IsCurrent = true` por `UserId`):
  - `UserId` (`int`, FK → `auth.Users`)
  - `TeamId` (`int?`, FK → `CollectorTeams`)
  - `CollectionGoalAmount` (`decimal(18,2)` — cuánto debe recoger el gestor)
  - `TargetClientsCount` (`int` — cuántos clientes objetivo atenderá el gestor)
  - `GoalDueDate` (`DateTime` — fecha de vencimiento de la meta)
  - `Currency` (`string`, max 5, default `"DOP"`)
  - `IsCurrent` (`bool`)
- En `User`: agregar `TeamId` (`int?`, FK → `CollectorTeams`) para vinculación directa.

### 2.5 Ajuste en `User` (si no existe)
- Reutilizar `IsDeleted` + `Active` (o agregar `ArchivedAt` `DateTime?`) para soportar Archivar/Restaurar usuarios sin borrar historial de gestiones.
- Crear y aplicar migración EF Core (`AddPortfoliosAndUserArchiving`).

---

## PARTE 3 — Módulo de Gestión de Usuarios (`/api/users` — Exclusivo `AdminOnly`)

Crear `UsersController` con `[Route("api/users")]` y `[Authorize(Policy = SecurityPolicies.CanManageUsers)]`:

| Método | Ruta | Entrada | Salida | Reglas |
| --- | --- | --- | --- | --- |
| `GET` | `/api/users/paged` | Query: `pageNumber`, `pageSize`, `search?`, `role?`, `includeArchived?` | `PagedResponseDto<ManagedUserDto>` | Incluye conteo real `assignedAccountsCount` (cuentas asignadas activas no pagadas) |
| `GET` | `/api/users/collectors` | — | `CollectorOptionDto[]` | Solo usuarios activos y no archivados con rol `Collector`, con `activeAssignedAccounts` y `activeAssignedBalance` |
| `GET` | `/api/users/{id:int}` | Route `id` | `ManagedUserDto` | `404` si no existe |
| `POST` | `/api/users` | Body: `CreateUserRequestDto` | `201` `ManagedUserDto` | Valida email/username únicos (`AUTH_003` 409), rol válido (`AUTH_004` 404), hash seguro con `PasswordHasher` |
| `PUT` | `/api/users/{id:int}` | Route `id`, Body: `UpdateUserRequestDto` | `200` `ManagedUserDto` | Actualiza `fullName`, `email`, `roleId`, `active`, y si `newPassword` no está vacío actualiza `PasswordHash` |
| `PATCH` | `/api/users/{id:int}/archive` | Route `id` | `204 NoContent` | Impide archivarse a sí mismo (`USER_001` 400). Marca `IsDeleted = true`, `Active = false` y revoca todos sus `RefreshTokens` activos |
| `PATCH` | `/api/users/{id:int}/restore` | Route `id` | `200` `ManagedUserDto` | Marca `IsDeleted = false`, `Active = true` |

**DTOs exactos (camelCase JSON):**
- `ManagedUserDto`: `{ id, fullName, username, email, roleId, role, active, isArchived, assignedAccountsCount, attendedAccountsCount, targetClientsCount, collectionGoalAmount, collectedAmount, goalDueDate, teamId, teamName, lastLoginDate, creationDate }`
- `CollectorOptionDto`: `{ id, fullName, username, email, activeAssignedAccounts, activeAssignedBalance }`
- `CreateUserRequestDto`: `{ fullName, username, email, password, roleId }`
- `UpdateUserRequestDto`: `{ fullName, email, roleId, active, newPassword? }`

### 3.1 Módulo de Equipos y Metas de Gestores (`/api/teams` y `/api/users/{id}/goal`)
Crear `TeamsController` (`[Route("api/teams")]`) y el endpoint de meta en `UsersController`:

| Método | Ruta | Política | Entrada | Salida |
| --- | --- | --- | --- | --- |
| `GET` | `/api/teams` | `CanViewTeamPerformance` (`Admin`, `Analyst`) | — | `CollectorTeamDto[]` (incluye `members[]` con métricas en vivo) |
| `GET` | `/api/teams/performance` | `CanViewTeamPerformance` (`Admin`, `Analyst`) | — | `TeamPerformanceDashboardDto` (KPIs globales, `teams[]`, `collectors[]`) |
| `POST` | `/api/teams` | `CanManageTeams` (`Admin`) | `CreateTeamRequestDto` | `201` `CollectorTeamDto` |
| `PUT` | `/api/teams/{id:int}` | `CanManageTeams` (`Admin`) | Route `id`, `UpdateTeamRequestDto` | `200` `CollectorTeamDto` |
| `PATCH` | `/api/teams/{id:int}/archive` | `CanManageTeams` (`Admin`) | Route `id` | `204 NoContent` |
| `PUT` | `/api/users/{id:int}/goal` | `CanManageTeams` (`Admin`) | Route `id`, `AssignCollectorGoalRequestDto` (`{ collectionGoalAmount, targetClientsCount, goalDueDate, teamId? }`) | `200` `TeamMemberPerformanceDto` |

**Cálculo en vivo de métricas:**
- `collectedAmount` / `recoveredAmount`: suma de pagos efectivos / cuentas marcadas como `Paid` o abonos registrados por ese gestor dentro del período vigente.
- `attendedClientsCount`: cantidad de cuentas asignadas al gestor que tienen `Status != Pending` (o al menos una `PortfolioAccountAction`).
- `goalCompletionPercentage`: `collectionGoalAmount == 0 ? 0 : Math.Round(collectedAmount * 100m / collectionGoalAmount, 2)`.
- `daysRemaining`: `(goalDueDate.Date - DateTime.UtcNow.Date).Days`.
- En `GET /api/portfolios/my-summary` (para `Collector`), incluir: `totalAssigned`, `attendedClientsCount`, `targetClientsCount`, `pendingCount`, `contactedCount`, `promiseToPayCount`, `paidCount`, `totalAssignedDebt`, `recoveredAmount`, `collectionGoalAmount`, `goalCompletionPercentage`, `goalDueDate`, `daysRemaining`, `currency`, `teamName`, `supervisorName`, `actionsToday`.

---

## PARTE 4 — Módulo de Carteras, Importación Multiformato y División Equitativa (`/api/portfolios`)

Crear `PortfoliosController` con `[Route("api/portfolios")]` y `[Authorize]`:

### 4.1 Endpoints Exactos y Seguridad

| Método | Ruta | Política | Entrada | Salida |
| --- | --- | --- | --- | --- |
| `POST` | `/api/portfolios/preview` | `CanManagePortfolios` (`Admin`) | `multipart/form-data`: `file` (`IFormFile`) | `PortfolioPreviewResponseDto` (incluye `detectedColumns[]` y `suggestedMapping`) |
| `POST` | `/api/portfolios/import` | `CanManagePortfolios` (`Admin`) | `multipart/form-data`: `file`, `name`, `sourceEntity`, `currency` (`DOP`/`USD`/`EUR`), `collectionType`, `columnMappingJson?`, `saveTemplateName?`, `strategy?`, `collectorIds[]?` | `201` `PortfolioBatchDto` |
| `GET` | `/api/portfolios/mapping-templates` | `CanManagePortfolios` (`Admin`) | — | `PortfolioMappingTemplateDto[]` |
| `DELETE` | `/api/portfolios/mapping-templates/{id:int}` | `CanManagePortfolios` (`Admin`) | Route `id` | `204 NoContent` |
| `GET` | `/api/portfolios/paged` | `CanViewAllPortfolios` (`Admin`, `Analyst`) | Query: `pageNumber`, `pageSize`, `search?`, `collectionType?`, `status?`, `sourceEntity?` | `PagedResponseDto<PortfolioBatchDto>` |
| `GET` | `/api/portfolios/{id:int}` | `CanViewAllPortfolios` (`Admin`, `Analyst`) | Route `id` | `PortfolioBatchDto` (incluyendo `collectorDistribution[]`) |
| `GET` | `/api/portfolios/{id:int}/accounts` | `CanViewAllPortfolios` (`Admin`, `Analyst`) | Route `id`, Query: `pageNumber`, `pageSize`, `search?`, `status?`, `collectorId?`, `unassignedOnly?` | `PagedResponseDto<PortfolioAccountDto>` |
| `POST` | `/api/portfolios/{id:int}/assign` | `CanManagePortfolios` (`Admin`) | Route `id`, Body: `AssignPortfolioRequestDto` | `AssignPortfolioResponseDto` |
| `PATCH` | `/api/portfolios/{id:int}/archive` | `CanManagePortfolios` (`Admin`) | Route `id` | `204 NoContent` |
| `PATCH` | `/api/portfolios/accounts/{accountId:int}/reassign` | `CanManagePortfolios` (`Admin`) | Route `accountId`, Body: `ReassignAccountRequestDto` | `PortfolioAccountDto` |
| `GET` | `/api/portfolios/my-summary` | `CanWorkAssignedPortfolio` (`Admin`, `Collector`) | — (filtra por `CurrentUserId`) | `MyPortfolioSummaryDto` |
| `GET` | `/api/portfolios/my-assignments` | `CanWorkAssignedPortfolio` (`Admin`, `Collector`) | Query: `pageNumber`, `pageSize`, `search?`, `status?`, `collectionType?`, `batchId?` (filtra estrictamente por `AssignedCollectorId == CurrentUserId` para `Collector`) | `PagedResponseDto<PortfolioAccountDto>` |
| `GET` | `/api/portfolios/accounts/{accountId:int}/actions` | `Authorize` | Route `accountId` (un `Collector` SOLO puede ver si `AssignedCollectorId == CurrentUserId`, sino `403 AUTH_FORBIDDEN`) | `PortfolioAccountActionDto[]` |
| `POST` | `/api/portfolios/accounts/{accountId:int}/actions` | `CanManageCollections` (`Admin`, `Collector`) | Route `accountId`, Body: `LogAccountActionRequestDto` (un `Collector` SOLO puede gestionar sus cuentas asignadas, sino `403`) | `PortfolioAccountActionDto` |

### 4.2 Parser Multiformato (`IPortfolioFileParser`)
Implementar parsers especializados con soporte para archivos hasta 20 MB:
- **CSV (`.csv`)**: usar `CsvHelper` con detección automática de delimitador (`,`, `;`, `|`, `\t`) y UTF-8/Latin1.
- **Excel (`.xlsx` / `.xls`)**: usar `ClosedXML` o `ExcelDataReader` leyendo la primera hoja con encabezados.
- **TXT (`.txt`)**: detectar delimitador (`|`, `\t`, `;`, `,`) o columnas separadas; ignorar líneas vacías.
- **PDF (`.pdf`)**: usar `UglyToad.PdfPig` para extraer texto tabular/líneas estructuradas (cédula RD `000-0000000-0` o 11 dígitos, nombre, cuenta/tarjeta, teléfono y montos RD$) y reportar `warnings` claras si alguna fila no pudo extraerse.

**Mapeo flexible de nombres de columnas (insensible a mayúsculas/acentos):**
- Documento: `documento`, `cedula`, `rnc`, `documentnumber`, `id_cliente`, `identificacion`
- Deudor: `nombre`, `cliente`, `deudor`, `fullname`, `debtorname`, `titular`
- Cuenta/Tarjeta: `cuenta`, `tarjeta`, `prestamo`, `contrato`, `account`, `externalaccountnumber`, `numero_cuenta`
- Teléfono: `telefono`, `celular`, `phone`, `tel`, `movil`
- Deuda total: `deuda`, `saldo`, `monto`, `balance`, `totaldebt`, `adeudado`
- Días de atraso: `dias_atraso`, `mora_dias`, `dpd`, `dayspastdue`, `atraso`
- Producto: `producto`, `tipo_tarjeta`, `productname`

Validar cada fila (requiere al menos `DocumentNumber` o `ExternalAccountNumber`, `DebtorName`, y `TotalDebt >= 0`), contar `totalRowsDetected`, `validRows`, `duplicateRows`, `invalidRows`, `totalDebtAmount`, y devolver las primeras 15 filas en `sampleRows`.

### 4.3 Algoritmo de División en Partes Iguales (`SplitPortfolioAccounts`)
Cuando el Admin envía `collectorIds`:
1. Validar que todos los `collectorIds` correspondan a usuarios activos, no archivados y con rol `Collector` (`PORT_001` 400 si hay lista vacía o usuarios inválidos).
2. Seleccionar las cuentas objetivo del lote (`onlyUnassigned == true ? cuentas sin asignar : todas las cuentas no pagadas`).
3. **Si `strategy == SplitStrategy.EqualCount (1)` (Partes iguales por cantidad):**
   - Reparto round-robin / por bloques iguales: para `N` cuentas y `K` gestores, `base = N / K`, `rem = N % K` → los primeros `rem` gestores reciben `base + 1` y el resto `base` (ejemplo: 103 cuentas entre 4 gestores → 26, 26, 26, 25).
4. **Si `strategy == SplitStrategy.BalancedByAmount (2)` (Balanceado por monto):**
   - Ordenar cuentas por `TotalDebt DESC` y asignar cada cuenta al gestor con menor suma acumulada de deuda en el lote (algoritmo greedy balanceado).
5. Ejecutar dentro de una transacción de EF Core (`BeginTransactionAsync`), actualizar `AssignedCollectorId`, `AssignedAt = DateTime.UtcNow` y `batch.Status = PortfolioBatchStatus.Assigned`.
6. Retornar `AssignPortfolioResponseDto` con el desglose exacto asignado a cada gestor.

### 4.4 Reglas de Negocio al Registrar Gestión (`POST /api/portfolios/accounts/{accountId}/actions`)
- Si el usuario autenticado es `Collector` y `account.AssignedCollectorId != currentUserId` → `403 Forbidden` (`AUTH_FORBIDDEN`).
- Si `outcome == CollectionOutcome.PromiseToPay (1)`:
  - `promiseDate` debe ser futura (`COLL_001` 400).
  - `promisedAmount > 0` (`COLL_002` 400).
  - Actualizar `account.NextPromiseDate` y `account.NextPromiseAmount`.
- Actualizar `account.Status = request.NewStatus` y `account.LastActionDate = DateTime.UtcNow`.
- Si `batch.Status == PortfolioBatchStatus.Assigned`, actualizar a `InProgress`. Si todas las cuentas del lote están en `Paid`, actualizar a `Completed`.

---

## PARTE 5 — DTOs Exactos Esperados por el Frontend (JSON camelCase)

Verificar que las propiedades coincidan exactamente con estos contratos:
- `PortfolioPreviewResponseDto`: `{ fileName, fileType, totalRowsDetected, validRows, duplicateRows, invalidRows, totalDebtAmount, detectedColumns[], suggestedMapping: { documentNumber?, debtorName?, externalAccountNumber?, phone?, secondaryPhone?, email?, address?, productName?, principalBalance?, interestBalance?, lateFeeBalance?, totalDebt?, daysPastDue? }, sampleRows: [{ rowNumber, documentNumber, debtorName, externalAccountNumber, phone, totalDebt, daysPastDue, productName, extraData, isValid, validationError }], warnings[] }`
- `PortfolioMappingTemplateDto`: `{ id, name, sourceEntity, currency, columnMapping }`
- `PortfolioBatchDto`: `{ id, batchCode, name, sourceEntity, currency, collectionType, fileName, fileType, totalRecords, validRecords, invalidRecords, assignedRecords, unassignedRecords, totalDebtAmount, recoveredAmount, status, importedBy, creationDate, collectorDistribution?: [{ collectorId, collectorName, collectorUsername, assignedAccounts, contactedAccounts, paidAccounts, assignedDebt, recoveredAmount }] }`
- `PortfolioAccountDto`: `{ id, portfolioBatchId, batchCode, batchName, sourceEntity, currency, collectionType, externalAccountNumber, documentNumber, debtorName, phone, secondaryPhone, email, address, productName, principalBalance, interestBalance, lateFeeBalance, totalDebt, daysPastDue, status, assignedCollectorId, assignedCollectorName, assignedAt, lastActionDate, nextPromiseDate, nextPromiseAmount, notes, extraData: Record<string, string> }`
- `PortfolioAccountActionDto`: `{ id, portfolioAccountId, actionDate, channel, outcome, resultingStatus, notes, promiseDate, promisedAmount, createdBy }`
- `MyPortfolioSummaryDto`: `{ totalAssigned, pendingCount, contactedCount, promiseToPayCount, paidCount, totalAssignedDebt, recoveredAmount, actionsToday }`
- `AssignPortfolioRequestDto`: `{ collectorIds: int[], strategy: SplitStrategy, onlyUnassigned: bool }`
- `AssignPortfolioResponseDto`: `{ batchId, assignedTotal, distribution: CollectorDistributionDto[] }`

---

## PARTE 6 — Validación Obligatoria en Backend
1. `dotnet build` con 0 errores.
2. Aplicar migración EF Core (`dotnet ef database update`).
3. Verificar en Swagger (`/swagger`) todos los nuevos endpoints de `/api/users` y `/api/portfolios`.
4. Probar flujo completo: Admin crea 2 usuarios `Collector` → sube un CSV/Excel/TXT/PDF a `/api/portfolios/preview` → importa y divide en partes iguales con `/api/portfolios/import` → inicia sesión como cada `Collector` y verifica que `GET /api/portfolios/my-assignments` solo devuelve sus cuentas y que intentar acceder a una cuenta de otro gestor devuelve `403`.
```

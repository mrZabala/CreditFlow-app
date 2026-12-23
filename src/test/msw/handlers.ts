import { http, HttpResponse } from 'msw';
import { getApiBaseUrl } from '@/config/env';
import {
  CollectionChannel,
  CollectionOutcome,
  InstallmentStatus,
  LoanStatus,
  PaymentMethod,
  PortfolioAccountStatus,
  PortfolioBatchStatus,
  PortfolioCollectionType,
  RiskLevel,
} from '@/types/enums';

const base = getApiBaseUrl();

export function createFakeJwt(expSecondsFromNow = 3600): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: '1',
      exp: Math.floor(Date.now() / 1000) + expSecondsFromNow,
    }),
  );
  return `${header}.${payload}.signature`;
}

export const mockAdminUser = {
  id: 1,
  tenantId: 10,
  fullName: 'Administrador CreditFlow',
  username: 'admin',
  email: 'admin@creditflow.local',
  role: 'TenantAdmin',
  lastLoginDate: '2026-12-14T20:00:00Z',
};

export const mockClients = [
  {
    id: 1,
    documentNumber: '00112345678',
    fullName: 'Juan Pérez',
    phone: '809-555-0101',
    email: 'juan@correo.com',
    address: 'Av. Winston Churchill #10',
    monthlyIncome: 85000,
    creditLimit: 250000,
    riskLevel: RiskLevel.Low,
    active: true,
  },
  {
    id: 2,
    documentNumber: '00198765432',
    fullName: 'Ana Gómez',
    phone: '809-555-0202',
    email: 'ana@correo.com',
    address: 'Calle El Conde #25',
    monthlyIncome: 60000,
    creditLimit: 150000,
    riskLevel: RiskLevel.Medium,
    active: true,
  },
];

export const mockProducts = [
  {
    id: 1,
    name: 'Préstamo Personal',
    defaultInterestRate: 18,
    lateFeeRate: 1.5,
    minTermMonths: 6,
    maxTermMonths: 36,
    active: true,
    creationDate: '2026-12-01T00:00:00Z',
  },
];

export const mockLoans = [
  {
    id: 10,
    loanNumber: 'PREST-000010',
    clientId: 1,
    loanProductId: 1,
    clientName: 'Juan Pérez',
    loanProductName: 'Préstamo Personal',
    principalAmount: 100000,
    interestRate: 18,
    lateFeeRate: 1.5,
    termMonths: 12,
    totalAmount: 110016,
    remainingBalance: 92000,
    status: LoanStatus.Current,
    disbursementDate: '2026-11-01T00:00:00Z',
    firstPaymentDate: '2026-12-01T00:00:00Z',
    installments: [
      {
        id: 101,
        installmentNumber: 1,
        dueDate: '2026-12-01T00:00:00Z',
        principalAmount: 7668,
        interestAmount: 1500,
        lateFeeAmount: 0,
        totalDue: 9168,
        amountPaid: 0,
        status: InstallmentStatus.Pending,
        paidDate: null,
      },
    ],
  },
];

export const handlers = [
  http.get(`${base}/auth/roles`, () =>
    HttpResponse.json([
      { id: 1, name: 'Admin', description: 'Administrador' },
      { id: 2, name: 'Analyst', description: 'Analista' },
      { id: 3, name: 'Collector', description: 'Cobrador' },
    ]),
  ),

  http.post(`${base}/auth/login`, async ({ request }) => {
    const body = (await request.json()) as { usernameOrEmail: string; password: string };
    if (body.usernameOrEmail === 'admin' && body.password === 'Admin123!') {
      return HttpResponse.json({
        token: createFakeJwt(),
        refreshToken: 'refresh-token-valid',
        user: mockAdminUser,
      });
    }
    return HttpResponse.json(
      {
        code: 'AUTH_001',
        message: 'Las credenciales proporcionadas no son válidas.',
        statusCode: 401,
      },
      { status: 401 },
    );
  }),

  http.post(`${base}/auth/refresh`, () =>
    HttpResponse.json({
      token: createFakeJwt(),
      refreshToken: 'refresh-token-rotated',
      user: mockAdminUser,
    }),
  ),

  http.post(`${base}/auth/revoke`, () => new HttpResponse(null, { status: 204 })),

  http.get(`${base}/auth/me`, () => HttpResponse.json(mockAdminUser)),

  http.get(`${base}/clients`, () => HttpResponse.json(mockClients)),

  http.get(`${base}/clients/paged`, ({ request }) => {
    const url = new URL(request.url);
    const pageNumber = Number(url.searchParams.get('pageNumber') ?? 1);
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10);
    const search = (url.searchParams.get('search') ?? '').toLowerCase();
    const filtered = search
      ? mockClients.filter(
          (c) =>
            c.fullName.toLowerCase().includes(search) ||
            c.documentNumber.includes(search) ||
            c.email.toLowerCase().includes(search),
        )
      : mockClients;

    return HttpResponse.json({
      items: filtered,
      pageNumber,
      pageSize,
      totalCount: filtered.length,
      totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
      hasPreviousPage: pageNumber > 1,
      hasNextPage: false,
    });
  }),

  http.post(`${base}/clients`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ id: 99, active: true, ...body });
  }),

  http.put(`${base}/clients/:id`, async ({ params, request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...body, id: Number(params.id) });
  }),

  http.delete(`${base}/clients/:id`, () => new HttpResponse(null, { status: 204 })),

  http.get(`${base}/loan-products`, () => HttpResponse.json(mockProducts)),

  http.get(`${base}/loans`, () => HttpResponse.json(mockLoans)),

  http.get(`${base}/loans/paged`, () =>
    HttpResponse.json({
      items: mockLoans,
      pageNumber: 1,
      pageSize: 10,
      totalCount: mockLoans.length,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    }),
  ),

  http.get(`${base}/loans/:id`, () => HttpResponse.json(mockLoans[0])),

  http.post(`${base}/loans/simulate`, () =>
    HttpResponse.json({
      monthlyPayment: 9168,
      totalInterest: 10016,
      totalToPay: 110016,
      installments: [
        {
          installmentNumber: 1,
          dueDate: '2027-01-15T00:00:00Z',
          principalAmount: 7668,
          interestAmount: 1500,
          totalDue: 9168,
        },
      ],
    }),
  ),

  http.post(`${base}/loans`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      ...mockLoans[0],
      id: 25,
      loanNumber: 'PREST-000025',
      principalAmount: Number(body.principalAmount),
    });
  }),

  http.get(`${base}/payments/paged`, () =>
    HttpResponse.json({
      items: [],
      pageNumber: 1,
      pageSize: 10,
      totalCount: 0,
      totalPages: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    }),
  ),

  http.post(`${base}/payments`, async ({ request }) => {
    const body = (await request.json()) as {
      loanId: number;
      amount: number;
      paymentMethod: PaymentMethod;
      paymentDate: string;
      referenceNumber: string;
      notes: string;
      idempotencyKey: string;
    };
    return HttpResponse.json({
      id: 500,
      receiptNumber: 'PAG-000500',
      loanId: body.loanId,
      amount: body.amount,
      totalPaid: body.amount,
      paymentDate: body.paymentDate,
      paymentMethod: body.paymentMethod,
      referenceNumber: body.referenceNumber,
      notes: body.notes,
      idempotencyKey: body.idempotencyKey,
      isReversed: false,
      reversedDate: null,
      reversalReason: null,
      allocations: [
        {
          id: 1,
          installmentId: 101,
          appliedToLateFee: 0,
          appliedToInterest: 1500,
          appliedToPrincipal: Math.max(0, body.amount - 1500),
          installment: mockLoans[0]?.installments[0] ?? null,
        },
      ],
    });
  }),

  http.get(`${base}/collections/overdue-promises`, () =>
    HttpResponse.json([
      {
        id: 1,
        loanId: 10,
        actionDate: '2026-12-01T10:00:00Z',
        channel: CollectionChannel.Call,
        outcome: CollectionOutcome.PromiseToPay,
        notes: 'Cliente prometió transferir el viernes',
        promiseDate: '2026-12-05T00:00:00Z',
        promisedAmount: 9168,
      },
    ]),
  ),

  http.post(`${base}/collections`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ id: 77, ...body });
  }),

  http.get(`${base}/reports/portfolio-summary`, () =>
    HttpResponse.json({
      totalCapitalPlaced: 100000,
      currentOutstandingBalance: 92000,
      totalOverdue: 0,
      totalCollected: 8000,
      activeLoans: 1,
      paidLoans: 0,
      overdueLoans: 0,
    }),
  ),

  http.get(`${base}/reports/aging`, () =>
    HttpResponse.json([
      { bucket: 'Current', balance: 92000, loanCount: 1 },
      { bucket: '1-30 días', balance: 0, loanCount: 0 },
    ]),
  ),

  http.get(`${base}/reports/collector-performance`, () =>
    HttpResponse.json([
      {
        collector: 'admin',
        actions: 5,
        promisesToPay: 3,
        fulfilledPromises: 2,
        fulfillmentPercentage: 66.67,
      },
    ]),
  ),

  // Users Management (AdminOnly)
  http.get(`${base}/users/paged`, () =>
    HttpResponse.json({
      items: [
        {
          id: 1,
          fullName: 'Administrador CreditFlow',
          username: 'admin',
          email: 'admin@creditflow.local',
          roleId: 1,
          role: 'Admin',
          active: true,
          isArchived: false,
          assignedAccountsCount: 0,
          lastLoginDate: '2026-12-14T20:00:00Z',
        },
        {
          id: 3,
          fullName: 'Carlos Gestor',
          username: 'cgestor',
          email: 'carlos@creditflow.local',
          roleId: 3,
          role: 'Collector',
          active: true,
          isArchived: false,
          assignedAccountsCount: 15,
          attendedAccountsCount: 10,
          targetClientsCount: 25,
          collectionGoalAmount: 300000,
          collectedAmount: 185000,
          goalDueDate: '2026-12-31T00:00:00Z',
          teamId: 1,
          teamName: 'Equipo Cobro Compulsivo Norte',
          lastLoginDate: '2026-12-14T19:00:00Z',
        },
      ],
      pageNumber: 1,
      pageSize: 10,
      totalCount: 2,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    }),
  ),

  http.get(`${base}/users/collectors`, () =>
    HttpResponse.json([
      {
        id: 3,
        fullName: 'Carlos Gestor',
        username: 'cgestor',
        email: 'carlos@creditflow.local',
        activeAssignedAccounts: 15,
        activeAssignedBalance: 350000,
      },
      {
        id: 4,
        fullName: 'Laura Cobros',
        username: 'lcobros',
        email: 'laura@creditflow.local',
        activeAssignedAccounts: 12,
        activeAssignedBalance: 290000,
      },
    ]),
  ),

  http.post(`${base}/users`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      id: 10,
      active: true,
      isArchived: false,
      assignedAccountsCount: 0,
      role: 'Collector',
      ...body,
    });
  }),

  http.patch(`${base}/users/:id/archive`, () => new HttpResponse(null, { status: 204 })),

  // Portfolios & Bulk Data Import
  http.get(`${base}/portfolios/paged`, () =>
    HttpResponse.json({
      items: [
        {
          id: 1,
          batchCode: 'CART-2026-001',
          name: 'Tarjetas Vencidas Popular Dic 2026',
          sourceEntity: 'Banco Popular',
          collectionType: PortfolioCollectionType.CreditCardRecovery,
          fileName: 'popular_tarjetas.csv',
          fileType: 'csv',
          totalRecords: 100,
          validRecords: 98,
          invalidRecords: 2,
          assignedRecords: 98,
          unassignedRecords: 0,
          totalDebtAmount: 4500000,
          recoveredAmount: 650000,
          status: PortfolioBatchStatus.InProgress,
          importedBy: 'admin',
          creationDate: '2026-12-10T10:00:00Z',
        },
      ],
      pageNumber: 1,
      pageSize: 10,
      totalCount: 1,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    }),
  ),

  http.get(`${base}/portfolios/mapping-templates`, () =>
    HttpResponse.json([
      {
        id: 1,
        name: 'Formato Tarjetas Genérico',
        sourceEntity: 'Banco Popular',
        currency: 'DOP',
        columnMapping: {
          documentNumber: 'Documento',
          debtorName: 'Nombre',
          externalAccountNumber: 'Cuenta',
          phone: 'Telefono',
          totalDebt: 'Deuda',
          daysPastDue: 'DiasAtraso',
        },
      },
    ]),
  ),

  http.post(`${base}/portfolios/preview`, () =>
    HttpResponse.json({
      fileName: 'bhd_compulsivo.csv',
      fileType: 'csv',
      totalRowsDetected: 103,
      validRows: 100,
      duplicateRows: 2,
      invalidRows: 1,
      totalDebtAmount: 5000000,
      detectedColumns: [
        'Documento',
        'Nombre',
        'Cuenta',
        'Telefono',
        'Deuda',
        'DiasAtraso',
        'Sucursal',
        'Oficial',
      ],
      suggestedMapping: {
        documentNumber: 'Documento',
        debtorName: 'Nombre',
        externalAccountNumber: 'Cuenta',
        phone: 'Telefono',
        totalDebt: 'Deuda',
        daysPastDue: 'DiasAtraso',
      },
      sampleRows: [
        {
          rowNumber: 1,
          documentNumber: '00112345678',
          debtorName: 'Luis Mejía',
          externalAccountNumber: 'TC-4501-9921',
          phone: '809-555-1010',
          totalDebt: 50000,
          daysPastDue: 95,
          productName: 'Visa Clásica',
          isValid: true,
        },
      ],
      warnings: ['2 filas duplicadas serán omitidas automáticamente.'],
    }),
  ),

  http.post(`${base}/portfolios/import`, () =>
    HttpResponse.json({
      id: 2,
      batchCode: 'CART-2026-002',
      name: 'BHD Cobro Compulsivo',
      sourceEntity: 'Banco BHD',
      collectionType: PortfolioCollectionType.CompulsiveCollection,
      fileName: 'bhd_compulsivo.csv',
      fileType: 'csv',
      totalRecords: 103,
      validRecords: 100,
      invalidRecords: 3,
      assignedRecords: 100,
      unassignedRecords: 0,
      totalDebtAmount: 5000000,
      recoveredAmount: 0,
      status: PortfolioBatchStatus.Assigned,
      importedBy: 'admin',
      creationDate: '2026-12-14T21:00:00Z',
    }),
  ),

  http.post(`${base}/portfolios/:id/assign`, ({ params }) =>
    HttpResponse.json({
      batchId: Number(params.id),
      assignedTotal: 100,
      distribution: [
        {
          collectorId: 3,
          collectorName: 'Carlos Gestor',
          collectorUsername: 'cgestor',
          assignedAccounts: 50,
          contactedAccounts: 0,
          paidAccounts: 0,
          assignedDebt: 2500000,
          recoveredAmount: 0,
        },
        {
          collectorId: 4,
          collectorName: 'Laura Cobros',
          collectorUsername: 'lcobros',
          assignedAccounts: 50,
          contactedAccounts: 0,
          paidAccounts: 0,
          assignedDebt: 2500000,
          recoveredAmount: 0,
        },
      ],
    }),
  ),

  http.post(`${base}/tenants/onboard`, () => HttpResponse.json({ id: 10, status: 'ok' })),

  http.get(`${base}/tenants`, () =>
    HttpResponse.json([
      {
        id: 10,
        companyName: 'Financiera Demo',
        taxId: 'RNC123456789',
        companyEmail: 'contacto@demo.com',
        phone: '8095550000',
        address: 'Santo Domingo',
        subscriptionPlan: 'Professional',
        maxUsers: 15,
        isActive: true,
        creationDate: '2026-12-14T00:00:00Z',
      },
    ]),
  ),

  http.patch(`${base}/tenants/:id/status`, async ({ params, request }) => {
    const body = (await request.json()) as { isActive: boolean };
    return HttpResponse.json({
      id: Number(params.id),
      companyName: 'Financiera Demo',
      taxId: 'RNC123456789',
      companyEmail: 'contacto@demo.com',
      phone: '8095550000',
      address: 'Santo Domingo',
      subscriptionPlan: 'Professional',
      maxUsers: 15,
      isActive: body.isActive,
    });
  }),

  http.get(`${base}/portfolios/my-summary`, () =>
    HttpResponse.json({
      totalAssigned: 50,
      attendedClientsCount: 18,
      targetClientsCount: 50,
      pendingCount: 32,
      contactedCount: 12,
      promiseToPayCount: 4,
      paidCount: 2,
      totalAssignedDebt: 2500000,
      recoveredAmount: 185000,
      collectionGoalAmount: 300000,
      goalCompletionPercentage: 61.7,
      goalDueDate: '2026-12-31T00:00:00Z',
      daysRemaining: 16,
      currency: 'DOP',
      teamName: 'Equipo Cobro Compulsivo Norte',
      actionsToday: 9,
    }),
  ),

  // Teams & Collector Goals
  http.get(`${base}/teams`, () =>
    HttpResponse.json([
      {
        id: 1,
        name: 'Equipo Cobro Compulsivo Norte',
        description: 'Tarjetas de crédito +90 días',
        currency: 'DOP',
        teamGoalAmount: 600000,
        collectedAmount: 365000,
        goalCompletionPercentage: 60.8,
        goalDueDate: '2026-12-31T00:00:00Z',
        totalAssignedClients: 100,
        totalAttendedClients: 62,
        memberCount: 2,
        active: true,
        members: [
          {
            userId: 3,
            fullName: 'Carlos Gestor',
            username: 'cgestor',
            teamId: 1,
            teamName: 'Equipo Cobro Compulsivo Norte',
            assignedClientsCount: 50,
            attendedClientsCount: 34,
            targetClientsCount: 50,
            collectionGoalAmount: 300000,
            collectedAmount: 245000,
            goalCompletionPercentage: 81.7,
            goalDueDate: '2026-12-31T00:00:00Z',
            daysRemaining: 16,
            actionsToday: 9,
          },
          {
            userId: 4,
            fullName: 'Laura Cobros',
            username: 'lcobros',
            teamId: 1,
            teamName: 'Equipo Cobro Compulsivo Norte',
            assignedClientsCount: 50,
            attendedClientsCount: 28,
            targetClientsCount: 50,
            collectionGoalAmount: 300000,
            collectedAmount: 120000,
            goalCompletionPercentage: 40.0,
            goalDueDate: '2026-12-20T00:00:00Z',
            daysRemaining: 5,
            actionsToday: 4,
          },
        ],
      },
    ]),
  ),

  http.get(`${base}/teams/performance`, () =>
    HttpResponse.json({
      totalTeams: 1,
      activeCollectors: 2,
      globalGoalAmount: 600000,
      globalCollectedAmount: 365000,
      globalCompletionPercentage: 60.8,
      totalAssignedClients: 100,
      totalAttendedClients: 62,
      teams: [
        {
          id: 1,
          name: 'Equipo Cobro Compulsivo Norte',
          description: 'Tarjetas de crédito +90 días',
          currency: 'DOP',
          teamGoalAmount: 600000,
          collectedAmount: 365000,
          goalCompletionPercentage: 60.8,
          goalDueDate: '2026-12-31T00:00:00Z',
          totalAssignedClients: 100,
          totalAttendedClients: 62,
          memberCount: 2,
          active: true,
          members: [],
        },
      ],
      collectors: [
        {
          userId: 3,
          fullName: 'Carlos Gestor',
          username: 'cgestor',
          teamId: 1,
          teamName: 'Equipo Cobro Compulsivo Norte',
          assignedClientsCount: 50,
          attendedClientsCount: 34,
          targetClientsCount: 50,
          collectionGoalAmount: 300000,
          collectedAmount: 245000,
          goalCompletionPercentage: 81.7,
          goalDueDate: '2026-12-31T00:00:00Z',
          daysRemaining: 16,
          actionsToday: 9,
        },
        {
          userId: 4,
          fullName: 'Laura Cobros',
          username: 'lcobros',
          teamId: 1,
          teamName: 'Equipo Cobro Compulsivo Norte',
          assignedClientsCount: 50,
          attendedClientsCount: 28,
          targetClientsCount: 50,
          collectionGoalAmount: 300000,
          collectedAmount: 120000,
          goalCompletionPercentage: 40.0,
          goalDueDate: '2026-12-20T00:00:00Z',
          daysRemaining: 5,
          actionsToday: 4,
        },
      ],
    }),
  ),

  http.put(`${base}/users/:id/goal`, async ({ params, request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      userId: Number(params.id),
      fullName: 'Carlos Gestor',
      username: 'cgestor',
      assignedClientsCount: 50,
      attendedClientsCount: 34,
      collectedAmount: 245000,
      goalCompletionPercentage: 81.7,
      actionsToday: 9,
      ...body,
    });
  }),

  http.get(`${base}/portfolios/my-assignments`, () =>
    HttpResponse.json({
      items: [
        {
          id: 501,
          portfolioBatchId: 1,
          batchCode: 'CART-2026-001',
          batchName: 'Tarjetas Vencidas Popular Dic 2026',
          sourceEntity: 'Banco Popular',
          collectionType: PortfolioCollectionType.CreditCardRecovery,
          externalAccountNumber: 'TC-4501-9921',
          documentNumber: '00112345678',
          debtorName: 'Luis Mejía',
          phone: '809-555-1010',
          productName: 'Visa Gold',
          principalBalance: 40000,
          interestBalance: 6000,
          lateFeeBalance: 4000,
          totalDebt: 50000,
          daysPastDue: 95,
          status: PortfolioAccountStatus.Pending,
          assignedCollectorId: 3,
          assignedCollectorName: 'Carlos Gestor',
          currency: 'DOP',
          extraData: {
            Sucursal: 'Churchill',
            LimiteTarjeta: 'RD$ 120,000',
          },
        },
      ],
      pageNumber: 1,
      pageSize: 10,
      totalCount: 1,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    }),
  ),

  http.get(`${base}/portfolios/accounts/:accountId/actions`, () => HttpResponse.json([])),

  http.post(`${base}/portfolios/accounts/:accountId/actions`, async ({ params, request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      id: 901,
      portfolioAccountId: Number(params.accountId),
      actionDate: '2026-12-14T21:15:00Z',
      createdBy: 'cgestor',
      ...body,
    });
  }),
];

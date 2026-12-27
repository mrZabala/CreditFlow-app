// Exact numeric enum values matching CreditFlow.Common.Enums (.NET System.Text.Json default)

export enum RiskLevel {
  Low = 1,
  Medium = 2,
  High = 3,
  Blocked = 4,
}

export enum LoanStatus {
  Requested = 1,
  Approved = 2,
  Current = 3,
  Overdue = 4,
  Paid = 5,
  WrittenOff = 6,
  Rejected = 7,
}

export enum InstallmentStatus {
  Pending = 1,
  PartiallyPaid = 2,
  Paid = 3,
  Overdue = 4,
}

export enum PaymentMethod {
  Cash = 1,
  Transfer = 2,
  Card = 3,
  Deposit = 4,
}

export enum CollectionChannel {
  Call = 1,
  WhatsApp = 2,
  Email = 3,
  Visit = 4,
  SMS = 5,
}

export enum CollectionOutcome {
  PromiseToPay = 1,
  NoContact = 2,
  RefusalToPay = 3,
  Restructuring = 4,
}

export enum PortfolioCollectionType {
  CompulsiveCollection = 1,
  CreditCardSales = 2,
  CreditCardRecovery = 3,
  PersonalLoans = 4,
  PreventiveCollection = 5,
  WrittenOffPortfolio = 6,
}

export enum PortfolioBatchStatus {
  PendingAssignment = 1,
  Assigned = 2,
  InProgress = 3,
  Completed = 4,
  Archived = 5,
}

export enum PortfolioAccountStatus {
  Pending = 1,
  Contacted = 2,
  PromiseToPay = 3,
  PaymentAgreement = 4,
  Paid = 5,
  Unreachable = 6,
  LegalEscalation = 7,
  Returned = 8,
  RefusedToPay = 9,
}

export enum AgentSpecialty {
  Collection = 1,
  CardSales = 2,
  Mixed = 3,
}

export enum CardLeadStage {
  Lead = 1,
  Contacted = 2,
  OfferPresented = 3,
  Documentation = 4,
  Approved = 5,
  DeliveredActivated = 6,
  Rejected = 7,
}

export enum PaymentReconciliationStatus {
  Reported = 1,
  Reconciled = 2,
  Rejected = 3,
}

export enum DispositionScope {
  Collection = 1,
  CardSales = 2,
  Both = 3,
}

export enum PhoneType {
  Mobile = 1,
  Home = 2,
  Work = 3,
  Reference = 4,
  Other = 5,
}

export enum PhoneStatus {
  ActiveValidated = 1,
  NoAnswerVoicemail = 2,
  WrongNumber = 3,
  OutOfServiceBlocked = 4,
}

export enum ContactTemplateChannel {
  WhatsApp = 1,
  Email = 2,
  Sms = 3,
}

export enum AgentLiveStatus {
  Offline = 0,
  Available = 1,
  InManagement = 2,
  OnBreak = 3,
}

export enum SplitStrategy {
  EqualCount = 1,
  BalancedByAmount = 2,
}

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  [RiskLevel.Low]: 'Bajo',
  [RiskLevel.Medium]: 'Medio',
  [RiskLevel.High]: 'Alto',
  [RiskLevel.Blocked]: 'Bloqueado',
};

export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  [LoanStatus.Requested]: 'Solicitado',
  [LoanStatus.Approved]: 'Aprobado',
  [LoanStatus.Current]: 'Al Día',
  [LoanStatus.Overdue]: 'En Mora',
  [LoanStatus.Paid]: 'Pagado',
  [LoanStatus.WrittenOff]: 'Castigado',
  [LoanStatus.Rejected]: 'Rechazado',
};

export const INSTALLMENT_STATUS_LABELS: Record<InstallmentStatus, string> = {
  [InstallmentStatus.Pending]: 'Pendiente',
  [InstallmentStatus.PartiallyPaid]: 'Pagada Parcial',
  [InstallmentStatus.Paid]: 'Pagada',
  [InstallmentStatus.Overdue]: 'Vencida',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PaymentMethod.Cash]: 'Efectivo',
  [PaymentMethod.Transfer]: 'Transferencia',
  [PaymentMethod.Card]: 'Tarjeta',
  [PaymentMethod.Deposit]: 'Depósito',
};

export const COLLECTION_CHANNEL_LABELS: Record<CollectionChannel, string> = {
  [CollectionChannel.Call]: 'Llamada',
  [CollectionChannel.WhatsApp]: 'WhatsApp',
  [CollectionChannel.Email]: 'Correo',
  [CollectionChannel.Visit]: 'Visita',
  [CollectionChannel.SMS]: 'SMS',
};

export const COLLECTION_OUTCOME_LABELS: Record<CollectionOutcome, string> = {
  [CollectionOutcome.PromiseToPay]: 'Promesa de Pago',
  [CollectionOutcome.NoContact]: 'Sin Contacto',
  [CollectionOutcome.RefusalToPay]: 'Negativa de Pago',
  [CollectionOutcome.Restructuring]: 'Acuerdo de Reestructuración',
};

export const RISK_LEVEL_OPTIONS = [
  { value: RiskLevel.Low, label: RISK_LEVEL_LABELS[RiskLevel.Low] },
  { value: RiskLevel.Medium, label: RISK_LEVEL_LABELS[RiskLevel.Medium] },
  { value: RiskLevel.High, label: RISK_LEVEL_LABELS[RiskLevel.High] },
  { value: RiskLevel.Blocked, label: RISK_LEVEL_LABELS[RiskLevel.Blocked] },
];

export const LOAN_STATUS_OPTIONS = [
  { value: LoanStatus.Requested, label: LOAN_STATUS_LABELS[LoanStatus.Requested] },
  { value: LoanStatus.Approved, label: LOAN_STATUS_LABELS[LoanStatus.Approved] },
  { value: LoanStatus.Current, label: LOAN_STATUS_LABELS[LoanStatus.Current] },
  { value: LoanStatus.Overdue, label: LOAN_STATUS_LABELS[LoanStatus.Overdue] },
  { value: LoanStatus.Paid, label: LOAN_STATUS_LABELS[LoanStatus.Paid] },
  { value: LoanStatus.WrittenOff, label: LOAN_STATUS_LABELS[LoanStatus.WrittenOff] },
  { value: LoanStatus.Rejected, label: LOAN_STATUS_LABELS[LoanStatus.Rejected] },
];

export const INSTALLMENT_STATUS_OPTIONS = [
  { value: InstallmentStatus.Pending, label: INSTALLMENT_STATUS_LABELS[InstallmentStatus.Pending] },
  {
    value: InstallmentStatus.PartiallyPaid,
    label: INSTALLMENT_STATUS_LABELS[InstallmentStatus.PartiallyPaid],
  },
  { value: InstallmentStatus.Paid, label: INSTALLMENT_STATUS_LABELS[InstallmentStatus.Paid] },
  { value: InstallmentStatus.Overdue, label: INSTALLMENT_STATUS_LABELS[InstallmentStatus.Overdue] },
];

export const PAYMENT_METHOD_OPTIONS = [
  { value: PaymentMethod.Cash, label: PAYMENT_METHOD_LABELS[PaymentMethod.Cash] },
  { value: PaymentMethod.Transfer, label: PAYMENT_METHOD_LABELS[PaymentMethod.Transfer] },
  { value: PaymentMethod.Card, label: PAYMENT_METHOD_LABELS[PaymentMethod.Card] },
  { value: PaymentMethod.Deposit, label: PAYMENT_METHOD_LABELS[PaymentMethod.Deposit] },
];

export const COLLECTION_CHANNEL_OPTIONS = [
  { value: CollectionChannel.Call, label: COLLECTION_CHANNEL_LABELS[CollectionChannel.Call] },
  {
    value: CollectionChannel.WhatsApp,
    label: COLLECTION_CHANNEL_LABELS[CollectionChannel.WhatsApp],
  },
  { value: CollectionChannel.Email, label: COLLECTION_CHANNEL_LABELS[CollectionChannel.Email] },
  { value: CollectionChannel.Visit, label: COLLECTION_CHANNEL_LABELS[CollectionChannel.Visit] },
  { value: CollectionChannel.SMS, label: COLLECTION_CHANNEL_LABELS[CollectionChannel.SMS] },
];

export const COLLECTION_OUTCOME_OPTIONS = [
  {
    value: CollectionOutcome.PromiseToPay,
    label: COLLECTION_OUTCOME_LABELS[CollectionOutcome.PromiseToPay],
  },
  {
    value: CollectionOutcome.NoContact,
    label: COLLECTION_OUTCOME_LABELS[CollectionOutcome.NoContact],
  },
  {
    value: CollectionOutcome.RefusalToPay,
    label: COLLECTION_OUTCOME_LABELS[CollectionOutcome.RefusalToPay],
  },
  {
    value: CollectionOutcome.Restructuring,
    label: COLLECTION_OUTCOME_LABELS[CollectionOutcome.Restructuring],
  },
];

export const PORTFOLIO_COLLECTION_TYPE_LABELS: Record<PortfolioCollectionType, string> = {
  [PortfolioCollectionType.CompulsiveCollection]: 'Cobro Compulsivo',
  [PortfolioCollectionType.CreditCardSales]: 'Tarjetas de Crédito (Venta)',
  [PortfolioCollectionType.CreditCardRecovery]: 'Tarjetas de Crédito (Recuperación)',
  [PortfolioCollectionType.PersonalLoans]: 'Préstamos Personales',
  [PortfolioCollectionType.PreventiveCollection]: 'Cobro Preventivo',
  [PortfolioCollectionType.WrittenOffPortfolio]: 'Cartera Castigada',
};

export const PORTFOLIO_BATCH_STATUS_LABELS: Record<PortfolioBatchStatus, string> = {
  [PortfolioBatchStatus.PendingAssignment]: 'Pendiente de Asignar',
  [PortfolioBatchStatus.Assigned]: 'Asignada',
  [PortfolioBatchStatus.InProgress]: 'En Gestión',
  [PortfolioBatchStatus.Completed]: 'Completada',
  [PortfolioBatchStatus.Archived]: 'Archivada',
};

export const PORTFOLIO_ACCOUNT_STATUS_LABELS: Record<PortfolioAccountStatus, string> = {
  [PortfolioAccountStatus.Pending]: 'Activo / Pendiente',
  [PortfolioAccountStatus.Contacted]: 'Contactado',
  [PortfolioAccountStatus.PromiseToPay]: 'Promesa de Pago',
  [PortfolioAccountStatus.PaymentAgreement]: 'Acuerdo de Pago',
  [PortfolioAccountStatus.Paid]: 'Pago',
  [PortfolioAccountStatus.Unreachable]: 'Ilocalizable',
  [PortfolioAccountStatus.LegalEscalation]: 'Escalada Legal',
  [PortfolioAccountStatus.Returned]: 'Devuelto',
  [PortfolioAccountStatus.RefusedToPay]: 'Negado a Pago',
};

export const PHONE_STATUS_LABELS: Record<PhoneStatus, string> = {
  [PhoneStatus.ActiveValidated]: 'Activo / Validado',
  [PhoneStatus.NoAnswerVoicemail]: 'No contesta / Buzón',
  [PhoneStatus.WrongNumber]: 'Errado',
  [PhoneStatus.OutOfServiceBlocked]: 'Fuera de servicio',
};

export const PHONE_TYPE_LABELS: Record<PhoneType, string> = {
  [PhoneType.Mobile]: 'Móvil',
  [PhoneType.Home]: 'Casa',
  [PhoneType.Work]: 'Trabajo',
  [PhoneType.Reference]: 'Referencia',
  [PhoneType.Other]: 'Otro',
};

export const CARD_LEAD_STAGE_LABELS: Record<CardLeadStage, string> = {
  [CardLeadStage.Lead]: 'Lead',
  [CardLeadStage.Contacted]: 'Contactado',
  [CardLeadStage.OfferPresented]: 'Oferta Presentada',
  [CardLeadStage.Documentation]: 'Documentación',
  [CardLeadStage.Approved]: 'Aprobada',
  [CardLeadStage.DeliveredActivated]: 'Entregada / Activada',
  [CardLeadStage.Rejected]: 'Rechazada',
};

export const PAYMENT_RECONCILIATION_LABELS: Record<PaymentReconciliationStatus, string> = {
  [PaymentReconciliationStatus.Reported]: 'Reportado',
  [PaymentReconciliationStatus.Reconciled]: 'Conciliado',
  [PaymentReconciliationStatus.Rejected]: 'Rechazado',
};

export const AGENT_LIVE_STATUS_LABELS: Record<AgentLiveStatus, string> = {
  [AgentLiveStatus.Offline]: 'OFFLINE',
  [AgentLiveStatus.Available]: 'DISPONIBLE',
  [AgentLiveStatus.InManagement]: 'EN GESTIÓN',
  [AgentLiveStatus.OnBreak]: 'PAUSA',
};

export const AGENT_SPECIALTY_LABELS: Record<AgentSpecialty, string> = {
  [AgentSpecialty.Collection]: 'Cobranza',
  [AgentSpecialty.CardSales]: 'Ventas Tarjetas',
  [AgentSpecialty.Mixed]: 'Mixto',
};

export const SPLIT_STRATEGY_LABELS: Record<SplitStrategy, string> = {
  [SplitStrategy.EqualCount]: 'Partes iguales (por cantidad de cuentas)',
  [SplitStrategy.BalancedByAmount]: 'Balanceado (por monto adeudado)',
};

export const PORTFOLIO_COLLECTION_TYPE_OPTIONS = Object.entries(
  PORTFOLIO_COLLECTION_TYPE_LABELS,
).map(([value, label]) => ({ value: Number(value) as PortfolioCollectionType, label }));

export const PORTFOLIO_ACCOUNT_STATUS_OPTIONS = Object.entries(
  PORTFOLIO_ACCOUNT_STATUS_LABELS,
).map(([value, label]) => ({ value: Number(value) as PortfolioAccountStatus, label }));

export const SPLIT_STRATEGY_OPTIONS = Object.entries(SPLIT_STRATEGY_LABELS).map(
  ([value, label]) => ({ value: Number(value) as SplitStrategy, label }),
);

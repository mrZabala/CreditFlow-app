import axios from 'axios';
import type { ApiError } from '@/types/api';

interface BackendErrorPayload {
  code?: string;
  Code?: string;
  message?: string;
  Message?: string;
  statusCode?: number;
  StatusCode?: number;
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
  traceId?: string;
}

const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'La solicitud contiene datos inválidos. Revisa los campos e intenta nuevamente.',
  401: 'Tu sesión ha expirado o las credenciales no son válidas.',
  403: 'No tienes permisos suficientes para realizar esta acción.',
  404: 'El recurso solicitado no fue encontrado.',
  409: 'Conflicto con el estado actual de los datos. Verifica duplicados o cambios recientes.',
  422: 'No se pudo procesar la solicitud debido a reglas de validación.',
  500: 'Ocurrió un error interno en el servidor. Intenta nuevamente más tarde.',
};

export function isApiError(error: unknown): error is ApiError {
  if (axios.isAxiosError(error) || error instanceof Error) {
    return false;
  }
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    'message' in error &&
    typeof (error as ApiError).status === 'number' &&
    typeof (error as ApiError).message === 'string'
  );
}

export function normalizeApiError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (axios.isCancel(error)) {
    return {
      status: 0,
      code: 'ERR_CANCELED',
      message: 'La solicitud fue cancelada.',
    };
  }

  if (axios.isAxiosError<BackendErrorPayload>(error)) {
    if (!error.response) {
      return {
        status: 0,
        code: 'ERR_NETWORK',
        message: 'No se pudo conectar con la API de CreditFlow. Verifica que el backend esté activo y tu conexión de red.',
        isNetworkError: true,
      };
    }

    const status = error.response.status;
    const data = error.response.data;

    const code = data?.code ?? data?.Code;
    const details = data?.errors;
    const traceId = data?.traceId;

    let message =
      data?.message ??
      data?.Message ??
      data?.detail ??
      (details ? extractFirstValidationMessage(details) : undefined) ??
      data?.title ??
      DEFAULT_MESSAGES[status] ??
      'Error inesperado al comunicarse con el servidor.';

    if (status === 400 && data?.title === 'One or more validation errors occurred.' && details) {
      message = extractFirstValidationMessage(details) ?? message;
    }

    return {
      status,
      code,
      message,
      details,
      traceId,
    };
  }

  if (error instanceof Error) {
    return {
      status: 0,
      code: 'ERR_CLIENT',
      message: error.message || 'Ocurrió un error inesperado en la aplicación.',
    };
  }

  return {
    status: 0,
    code: 'ERR_UNKNOWN',
    message: 'Ocurrió un error inesperado.',
  };
}

function extractFirstValidationMessage(details: Record<string, string[]>): string | undefined {
  for (const messages of Object.values(details)) {
    if (Array.isArray(messages) && messages.length > 0 && messages[0]) {
      return messages[0];
    }
  }
  return undefined;
}

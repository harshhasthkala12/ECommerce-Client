import axios, { type AxiosError } from "axios";

import type { ApiErrorPayload } from "./types";

const FALLBACK_ERROR_MESSAGE = "An unexpected API error occurred.";

export class ApiError extends Error {
  readonly status: number | undefined;
  readonly errorCode: string | undefined;
  /** Compatibility alias for existing consumers. */
  readonly code: string | undefined;
  readonly details: ApiErrorPayload | undefined;
  readonly isCanceled: boolean;

  constructor({
    message,
    status,
    errorCode,
    code,
    details,
    isCanceled = false,
    cause,
  }: {
    message: string;
    status?: number;
    errorCode?: string;
    code?: string;
    details?: ApiErrorPayload;
    isCanceled?: boolean;
    cause?: unknown;
  }) {
    super(message, { cause });
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode ?? code;
    this.code = this.errorCode;
    this.details = details;
    this.isCanceled = isCanceled;
  }
}

function getErrorMessage(error: AxiosError<ApiErrorPayload>): string {
  const nestedError = error.response?.data?.error;
  if (nestedError && typeof nestedError === "object") {
    const message = nestedError.message;
    if (typeof message === "string") return message;
  }
  const message = error.response?.data?.message;

  if (Array.isArray(message)) return message.join(", ");
  if (message) return message;
  if (typeof error.response?.data?.error === "string")
    return error.response.data.error;

  return error.message || FALLBACK_ERROR_MESSAGE;
}

/** Converts transport failures into the single error shape used by services. */
export function parseApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (!axios.isAxiosError<ApiErrorPayload>(error)) {
    return new ApiError({
      message: error instanceof Error ? error.message : FALLBACK_ERROR_MESSAGE,
      cause: error,
    });
  }

  return new ApiError({
    message: getErrorMessage(error),
    status: error.response?.status,
    errorCode: (() => {
      const payload = error.response?.data;
      if (typeof payload?.errorCode === "string") return payload.errorCode;
      if (payload?.error && typeof payload.error === "object") {
        const code = payload.error.code;
        if (typeof code === "string") return code;
      }
      return typeof payload?.code === "string" ? payload.code : error.code;
    })(),
    details: error.response?.data,
    isCanceled: axios.isCancel(error) || error.code === "ERR_CANCELED",
    cause: error,
  });
}

export interface ApiResponse<TData, TMeta = unknown> {
  success: true;
  timestamp: string;
  data: TData;
  message?: string;
  meta?: TMeta;
}

export interface ApiErrorPayload {
  success?: false;
  message?: string | string[];
  error?: string | { code?: string; message?: string };
  errorCode?: string;
  code?: string;
  statusCode?: number;
  [key: string]: unknown;
}

export interface RequestOptions {
  /** Cancels the request when the signal is aborted. */
  signal?: AbortSignal;
}

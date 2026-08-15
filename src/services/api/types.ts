export interface ApiResponse<TData, TMeta = unknown> {
  data: TData;
  message?: string;
  meta?: TMeta;
}

export interface ApiErrorPayload {
  message?: string | string[];
  error?: string;
  statusCode?: number;
  [key: string]: unknown;
}

export interface RequestOptions {
  /** Cancels the request when the signal is aborted. */
  signal?: AbortSignal;
}

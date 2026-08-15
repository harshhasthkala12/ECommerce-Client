import axios, {
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

import { env } from "@/config";

import { parseApiError } from "./errors";

const ACCESS_TOKEN_STORAGE_KEY = "access_token";

function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;

  try {
    return window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Placeholder for clearing auth state once authentication is implemented. */
function handleUnauthorized(): void {
  // Intentionally empty: connect the future auth logout action here.
}

function attachAccessToken(
  config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig {
  const token = getAccessToken();

  if (token) {
    config.headers = AxiosHeaders.from(config.headers);
    config.headers.set("Authorization", `Bearer ${token}`);
  }

  return config;
}

function logDevelopmentRequest(
  config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig {
  if (process.env.NODE_ENV === "development") {
    const method = config.method?.toUpperCase() ?? "GET";
    console.info(`[API REQUEST] ${method} ${api.getUri(config)}`);
  }

  return config;
}

function handleResponse(response: AxiosResponse): AxiosResponse {
  return response;
}

function handleResponseError(error: unknown): Promise<never> {
  const apiError = parseApiError(error);

  if (apiError.status === 401) {
    handleUnauthorized();
  }

  return Promise.reject(apiError);
}

export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: env.apiTimeoutMs,
  withCredentials: true,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(logDevelopmentRequest);
api.interceptors.request.use(attachAccessToken);
api.interceptors.response.use(handleResponse, handleResponseError);

export const apiClient = api;
export default api;

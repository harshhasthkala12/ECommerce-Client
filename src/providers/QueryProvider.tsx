"use client";

import { useState, type ReactNode } from "react";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import { useAppInitialization } from "@/hooks/useAppInitialization";

const STALE_TIME_MS = 60_000;
// TanStack Query v5 renamed cacheTime to gcTime.
const CACHE_TIME_MS = 5 * 60_000;
const MAX_QUERY_RETRIES = 2;

function handleQueryError(error: Error): void {
  if (process.env.NODE_ENV === "development") {
    console.error("[TanStack Query] Query failed:", error);
  }
}

function handleMutationError(error: Error): void {
  if (process.env.NODE_ENV === "development") {
    console.error("[TanStack Query] Mutation failed:", error);
  }
}

function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: handleQueryError,
    }),
    mutationCache: new MutationCache({
      onError: handleMutationError,
    }),
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        gcTime: CACHE_TIME_MS,
        retry: MAX_QUERY_RETRIES,
        refetchOnMount: false,
        refetchOnReconnect: true,
        refetchOnWindowFocus: false,
        throwOnError: false,
      },
      mutations: {
        retry: false,
        throwOnError: false,
      },
    },
  });
}

interface QueryProviderProps {
  children: ReactNode;
}

function InitializedQueryContent({ children }: QueryProviderProps) {
  useAppInitialization();

  return (
    <>
      {children}
      {process.env.NODE_ENV === "development" && (
        <ReactQueryDevtools initialIsOpen={false} />
      )}
    </>
  );
}

export function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <InitializedQueryContent>{children}</InitializedQueryContent>
    </QueryClientProvider>
  );
}

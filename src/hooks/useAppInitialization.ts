"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { application, categories, products } from "@/lib/queryKeys";
import { apiClient, ENDPOINTS, type ApiResponse } from "@/services/api";
import { categoryService } from "@/services/category";
import { productService } from "@/services/product";

interface BackendHealth {
  status: "ok";
  uptime: number;
  timestamp: string;
  environment: string;
  database: {
    status: "up";
    responseTimeMs: number;
  };
}

export interface AppInitializationState {
  isInitializing: boolean;
  isInitialized: boolean;
  error: Error | null;
}

const commonProductParams = { limit: 8 };

export function useAppInitialization(): AppInitializationState {
  const queryClient = useQueryClient();
  const startedRef = useRef(false);
  const [state, setState] = useState<AppInitializationState>({
    isInitializing: true,
    isInitialized: false,
    error: null,
  });

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let isMounted = true;

    async function initialize(): Promise<void> {
      try {
        await queryClient.fetchQuery({
          queryKey: application.health(),
          queryFn: ({ signal }) =>
            apiClient
              .get<ApiResponse<BackendHealth>>(ENDPOINTS.HEALTH, { signal })

              .then(({ data }) => data),
        });

        await Promise.all([
          ...[0, 1].map((level) =>
            queryClient.prefetchQuery({
              queryKey: categories.list({ level }),
              queryFn: ({ signal }) =>
                categoryService.getCategories({ level }, { signal }),
            }),
          ),
          queryClient.prefetchQuery({
            queryKey: categories.tree(),
            queryFn: ({ signal }) =>
              categoryService.getCategoryTree({ signal }),
          }),
          queryClient.prefetchQuery({
            queryKey: products.featured(commonProductParams),
            queryFn: ({ signal }) =>
              productService.getFeaturedProducts(commonProductParams, {
                signal,
              }),
          }),
          queryClient.prefetchQuery({
            queryKey: products.newArrivals(commonProductParams),
            queryFn: ({ signal }) =>
              productService.getNewArrivals(commonProductParams, {
                signal,
              }),
          }),
        ]);

        if (isMounted) {
          setState({
            isInitializing: false,
            isInitialized: true,
            error: null,
          });
        }
      } catch (error) {
        if (isMounted) {
          setState({
            isInitializing: false,
            isInitialized: false,
            error: error instanceof Error ? error : new Error(String(error)),
          });
        }
      }
    }

    void initialize();

    return () => {
      isMounted = false;
    };
  }, [queryClient]);

  return state;
}

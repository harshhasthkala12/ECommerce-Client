import { isTerminalPaymentState } from "./payment-status";
import type { PaymentStatusResponse } from "@/types";

type TimerHandle = ReturnType<typeof setTimeout>;

export interface PaymentStatusPollerOptions {
  poll(signal: AbortSignal): Promise<PaymentStatusResponse>;
  intervalMs: number;
  timeoutMs: number;
  onStatus(response: PaymentStatusResponse): void;
  onError(error: unknown): void;
  onTimeout(): void;
  now?: () => number;
  schedule?: (callback: () => void, delayMs: number) => TimerHandle;
  cancel?: (handle: TimerHandle) => void;
}

export interface PaymentStatusPoller {
  start(paused?: boolean): boolean;
  pause(): boolean;
  resume(): boolean;
  stop(): void;
  isRunning(): boolean;
  isPaused(): boolean;
}

export function createPaymentStatusPoller(
  options: PaymentStatusPollerOptions,
): PaymentStatusPoller {
  const now = options.now ?? Date.now;
  const schedule = options.schedule ?? setTimeout;
  const cancel = options.cancel ?? clearTimeout;
  let running = false;
  let paused = false;
  let startedAt = 0;
  let timer: TimerHandle | null = null;
  let request: AbortController | null = null;

  const clearTimer = () => {
    if (timer !== null) cancel(timer);
    timer = null;
  };

  const stop = () => {
    running = false;
    paused = false;
    clearTimer();
    request?.abort();
    request = null;
  };

  const timeout = () => {
    stop();
    options.onTimeout();
  };

  const scheduleNext = () => {
    if (!running || paused) return;
    const remaining = options.timeoutMs - (now() - startedAt);
    if (remaining <= 0) {
      timeout();
      return;
    }
    clearTimer();
    timer = schedule(
      () => {
        timer = null;
        void tick();
      },
      Math.min(options.intervalMs, remaining),
    );
  };

  const tick = async () => {
    if (!running || paused) return;
    if (now() - startedAt >= options.timeoutMs) {
      timeout();
      return;
    }

    request = new AbortController();
    try {
      const response = await options.poll(request.signal);
      if (!running) return;
      options.onStatus(response);
      if (isTerminalPaymentState(response.state)) stop();
      else scheduleNext();
    } catch (error) {
      if (!running || request.signal.aborted) return;
      options.onError(error);
      scheduleNext();
    } finally {
      request = null;
    }
  };

  return {
    start(startPaused = false) {
      if (running) return false;
      running = true;
      paused = startPaused;
      startedAt = now();
      if (!paused) void tick();
      return true;
    },
    pause() {
      if (!running || paused) return false;
      paused = true;
      clearTimer();
      request?.abort();
      return true;
    },
    resume() {
      if (!running || !paused) return false;
      paused = false;
      scheduleNext();
      return true;
    },
    stop,
    isRunning: () => running,
    isPaused: () => paused,
  };
}

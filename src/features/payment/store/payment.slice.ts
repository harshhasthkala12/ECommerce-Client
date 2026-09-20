import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";

import type { ApiError } from "@/services/api";
import {
  getPhonePePaymentStatus,
  initiatePhonePePayment,
} from "@/services/payment/payment.service";
import type {
  InitiatePaymentResponse,
  PaymentErrorCode,
  PaymentMethod,
  PaymentState,
  PaymentStatus,
  PaymentStatusResponse,
} from "@/types";
import type { RootState } from "@/store";

import type { PaymentRecoveryState } from "./payment-recovery.storage";

export interface PaymentErrorState {
  message: string;
  status?: number;
  errorCode?: PaymentErrorCode | string;
}

export interface PaymentStateSlice {
  orderNumber: string | null;
  merchantOrderId: string | null;
  state: PaymentState | null;
  paymentStatus: PaymentStatus | null;
  redirectUrl: string | null;
  lastPollTime: number | null;
  paymentMethod: Extract<PaymentMethod, "partial_cod" | "upi"> | null;
  onlineAmount: number | null;
  codAmount: number | null;
  timestamp: number | null;
  guestToken: string | null;
  loading: boolean;
  error: PaymentErrorState | null;
}

const initialState: PaymentStateSlice = {
  orderNumber: null,
  merchantOrderId: null,
  state: null,
  paymentStatus: null,
  redirectUrl: null,
  lastPollTime: null,
  paymentMethod: null,
  onlineAmount: null,
  codAmount: null,
  timestamp: null,
  guestToken: null,
  loading: false,
  error: null,
};

export const normalizePaymentError = (error: unknown): PaymentErrorState => {
  const apiError = error as Partial<ApiError>;
  return {
    message:
      error instanceof Error ? error.message : "The payment request failed.",
    ...(typeof apiError.status === "number" ? { status: apiError.status } : {}),
    ...(typeof apiError.errorCode === "string"
      ? { errorCode: apiError.errorCode }
      : typeof apiError.code === "string"
        ? { errorCode: apiError.code }
        : {}),
  };
};

export const initiatePhonePe = createAsyncThunk<
  { orderNumber: string; response: InitiatePaymentResponse },
  string,
  { rejectValue: PaymentErrorState }
>("payment/initiatePhonePe", async (orderNumber, { rejectWithValue }) => {
  try {
    return {
      orderNumber,
      response: await initiatePhonePePayment(orderNumber),
    };
  } catch (error) {
    return rejectWithValue(normalizePaymentError(error));
  }
});

export const fetchPhonePePaymentStatus = createAsyncThunk<
  {
    orderNumber: string;
    response: PaymentStatusResponse;
    polledAt: number;
  },
  string,
  { rejectValue: PaymentErrorState }
>("payment/fetchPhonePeStatus", async (orderNumber, { rejectWithValue }) => {
  try {
    const response = await getPhonePePaymentStatus(orderNumber);
    return { orderNumber, response, polledAt: Date.now() };
  } catch (error) {
    return rejectWithValue(normalizePaymentError(error));
  }
});

const paymentSlice = createSlice({
  name: "payment",
  initialState,
  reducers: {
    hydratePayment(_state, action: PayloadAction<PaymentRecoveryState | null>) {
      return action.payload
        ? {
            ...initialState,
            ...action.payload,
          }
        : initialState;
    },
    preparePhonePePayment(_state, action: PayloadAction<PaymentRecoveryState>) {
      return {
        ...initialState,
        ...action.payload,
      };
    },
    beginPhonePeStatusCheck(state) {
      state.loading = true;
      state.error = null;
    },
    receivePhonePeStatus(
      state,
      action: PayloadAction<{
        orderNumber: string;
        response: PaymentStatusResponse;
        polledAt: number;
      }>,
    ) {
      state.orderNumber = action.payload.orderNumber;
      state.merchantOrderId = action.payload.response.merchantOrderId;
      state.state = action.payload.response.state;
      state.paymentStatus = action.payload.response.paymentStatus;
      state.lastPollTime = action.payload.polledAt;
      state.loading = false;
      state.error = null;
      if (action.payload.response.state === "COMPLETED")
        state.redirectUrl = null;
    },
    failPhonePeStatusCheck(state, action: PayloadAction<PaymentErrorState>) {
      state.loading = false;
      state.error = action.payload;
    },
    clearPayment: () => initialState,
    clearPaymentRedirect(state) {
      state.redirectUrl = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(initiatePhonePe.pending, (state, action) => {
        state.orderNumber = action.meta.arg;
        state.redirectUrl = null;
        state.loading = true;
        state.error = null;
      })
      .addCase(initiatePhonePe.fulfilled, (state, action) => {
        state.orderNumber = action.payload.orderNumber;
        state.merchantOrderId = action.payload.response.merchantOrderId;
        state.state = action.payload.response.state;
        state.paymentStatus = action.payload.response.paymentStatus;
        state.redirectUrl = action.payload.response.tokenUrl;
        state.loading = false;
        state.error = null;
      })
      .addCase(initiatePhonePe.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? {
          message: action.error.message ?? "The payment request failed.",
        };
      })
      .addCase(fetchPhonePePaymentStatus.pending, (state, action) => {
        state.orderNumber = action.meta.arg;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPhonePePaymentStatus.fulfilled, (state, action) => {
        state.orderNumber = action.payload.orderNumber;
        state.merchantOrderId = action.payload.response.merchantOrderId;
        state.state = action.payload.response.state;
        state.paymentStatus = action.payload.response.paymentStatus;
        state.lastPollTime = action.payload.polledAt;
        state.loading = false;
        state.error = null;
        if (action.payload.response.state === "COMPLETED")
          state.redirectUrl = null;
      })
      .addCase(fetchPhonePePaymentStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? {
          message: action.error.message ?? "The payment status request failed.",
        };
      });
  },
});

export const {
  clearPayment,
  clearPaymentRedirect,
  beginPhonePeStatusCheck,
  receivePhonePeStatus,
  failPhonePeStatusCheck,
  hydratePayment,
  preparePhonePePayment,
} = paymentSlice.actions;
export const paymentReducer = paymentSlice.reducer;

export const selectPaymentState = (state: RootState) => state.payment;
export const selectPaymentRecovery = (
  state: RootState,
): PaymentRecoveryState | null => {
  const payment = state.payment;
  if (
    !payment.orderNumber ||
    payment.state === "COMPLETED" ||
    (payment.paymentMethod !== "upi" &&
      payment.paymentMethod !== "partial_cod") ||
    !payment.timestamp ||
    !payment.guestToken
  )
    return null;
  return {
    orderNumber: payment.orderNumber,
    merchantOrderId: payment.merchantOrderId,
    state: payment.state,
    paymentStatus: payment.paymentStatus,
    lastPollTime: payment.lastPollTime,
    paymentMethod: payment.paymentMethod,
    onlineAmount: payment.onlineAmount,
    codAmount: payment.codAmount,
    timestamp: payment.timestamp,
    guestToken: payment.guestToken,
  };
};

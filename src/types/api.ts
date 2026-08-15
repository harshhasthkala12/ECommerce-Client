export interface ApiResponse<T> {
  success: true;
  timestamp: string;
  data: T;
}

export interface ApiError {
  success: false;
  timestamp: string;
  statusCode: number;
  message: string | string[];
  errorCode: string;
  path?: string;
}

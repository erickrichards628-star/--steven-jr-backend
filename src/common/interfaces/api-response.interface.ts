export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  meta?: Record<string, unknown>;
  errors?: unknown[];
}

export const successResponse = <T>(
  message: string,
  data?: T,
  meta?: Record<string, unknown>,
): ApiResponse<T> => ({ success: true, message, data, meta });

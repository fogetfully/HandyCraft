import {
  apiClient,
  setAccessToken,
  useFrontendMocks,
} from "./apiClient";
import { authResponse } from "../mocks/auth.js";
import type { AuthResponse, LoginRequest, RegisterRequest } from "./types";

export async function register(input: RegisterRequest): Promise<void> {
  if (useFrontendMocks) {
    return;
  }
  await apiClient.post("/auth/register", input);
}

export async function verifyEmail(token: string): Promise<void> {
  await apiClient.post("/auth/verify-email", { token });
}

export async function resendVerification(email: string): Promise<void> {
  await apiClient.post("/auth/resend-verification", { email });
}

export async function login(input: LoginRequest): Promise<AuthResponse> {
  if (useFrontendMocks) {
    setAccessToken(authResponse.accessToken);
    return authResponse;
  }

  const { data } = await apiClient.post<AuthResponse>("/auth/login", input);
  setAccessToken(data.accessToken);
  return data;
}

export async function refreshAccessToken(): Promise<AuthResponse> {
  if (useFrontendMocks) {
    setAccessToken(authResponse.accessToken);
    return authResponse;
  }

  const { data } = await apiClient.post<AuthResponse>("/auth/refresh");
  setAccessToken(data.accessToken);
  return data;
  // todo: роутинг на страницу логина при 401 и еще что-то
}

export async function logout(): Promise<void> {
  if (useFrontendMocks) {
    setAccessToken(null);
    return;
  }

  await apiClient.post("/auth/logout");
  setAccessToken(null);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await apiClient.post("/auth/password-reset", { email });
}

export async function confirmPasswordReset(
  token: string,
  newPassword: string,
): Promise<void> {
  await apiClient.post("/auth/password-reset/confirm", { token, newPassword });
  setAccessToken(null);
}

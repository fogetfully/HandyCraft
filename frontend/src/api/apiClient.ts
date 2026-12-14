import axios from "axios";

export const baseUrl = import.meta.env.VITE_BASE_URL || "/api/v1";
export const useFrontendMocks =
  import.meta.env.VITE_USE_FRONTEND_MOCKS !== "false";

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export const apiClient = axios.create({
  baseURL: baseUrl,
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.set("Authorization", `Bearer ${accessToken}`);
  }
  return config;
});

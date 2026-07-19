import axios, { InternalAxiosRequestConfig } from 'axios';
const BASE_URL = import.meta.env.VITE_API_BACKEND_URL || 'http://localhost:9412';
const ENV_API_TOKEN = import.meta.env.VITE_API_TOKEN;
export const API_BASE_URL = BASE_URL;
// Old localhost fallback preserved for reference:
// export const API_BASE_URL = import.meta.env.VITE_API_BACKEND_URL || 'http://localhost:7045';

// Extend axios config to support a per-request flag that suppresses the
// global 401/403 → login redirect, letting the caller handle the error itself.
declare module 'axios' {
  interface AxiosRequestConfig {
    skipAuthRedirect?: boolean;
  }
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const localToken = localStorage.getItem('token') || localStorage.getItem('access_token');
  const bearerToken = localToken ? `Bearer ${localToken}` : ENV_API_TOKEN ? `Bearer ${ENV_API_TOKEN}` : undefined;
  const isAuthRoute =
    config.url?.includes('/auth/login') ||
    config.url?.includes('/auth/register') ||
    config.url?.includes('/patients/register');

  if (bearerToken && !isAuthRoute) {
    if (config.headers && typeof (config.headers as any).set === 'function') {
      (config.headers as any).set('Authorization', bearerToken);
    } else {
      config.headers = {
        ...(config.headers || {}),
        Authorization: bearerToken,
      } as typeof config.headers;
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Old auth route detection preserved for reference:
    // const isAuthRoute = error.config?.url?.includes('/auth/login') || error.config?.url?.includes('/auth/register');
    const isAuthRoute =
      error.config?.url?.includes('/auth/login') ||
      error.config?.url?.includes('/auth/register') ||
      error.config?.url?.includes('/patients/register');

    // If the caller set skipAuthRedirect: true, forward the error to them
    // instead of triggering the global logout + redirect.
    const skipRedirect = error.config?.skipAuthRedirect === true;

    if (
      error.response &&
      (error.response.status === 401 || error.response.status === 403) &&
      !isAuthRoute &&
      !skipRedirect
    ) {
      // Global 401/403 Unauthorized handler
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;

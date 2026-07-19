// src/utils/api.ts

// Centralized API base URL from environment
const BASE_URL = import.meta.env.VITE_API_BACKEND_URL;
export const API_BACKEND_URL = BASE_URL || 'http://localhost:9412';
// Old local fallback preserved for reference:
// export const API_BACKEND_URL = import.meta.env.VITE_API_BACKEND_URL as string;

// Helper for building endpoints
export const apiUrl = (path: string) => `${API_BACKEND_URL}${path}`;

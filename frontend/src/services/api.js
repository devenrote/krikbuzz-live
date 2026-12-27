import axios from 'axios';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const api = axios.create({
  baseURL: API_BASE_URL ? `${API_BASE_URL}/api` : '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('krikbuzz_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const message =
      error.response?.data?.error ||
      (error.code === 'ECONNABORTED' ? 'Request timed out. Please try again.' : error.message);

    // Emit global event on expired/invalid session tokens
    if (status === 401 && localStorage.getItem('krikbuzz_token')) {
      const url = error.config?.url || '';
      if (!url.includes('/auth/login') && !url.includes('/auth/signup')) {
        window.dispatchEvent(new CustomEvent('krikbuzz:unauthorized'));
      }
    }

    error.friendlyMessage = message;
    return Promise.reject(error);
  }
);

export default api;

import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired or deleted account is logged out everywhere. A wrong password at login is left alone.
api.interceptors.response.use(undefined, (err) => {
  if (err.response?.status === 401 && err.config.url !== '/auth/login') {
    localStorage.removeItem('token');
    window.dispatchEvent(new Event('auth:expired'));
  }
  return Promise.reject(err);
});

// Turns any API/network error into one readable sentence
export const errMsg = (err) => {
  const data = err.response?.data;
  if (data?.details?.length) return data.details.map((d) => d.message).join('. ');
  return data?.message || err.message || 'Something went wrong';
};

export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const shortDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export default api;

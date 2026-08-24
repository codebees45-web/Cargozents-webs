import axios from "axios";
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';

// Typically you use localhost for emulator, or your local IP for physical device.
// e.g. "http://192.168.1.X:5000"
const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:5000";

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach JWT
api.interceptors.request.use(async (config) => {
  try {
    const token = await SecureStore.getItemAsync("cargozents_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) {
    console.error("Error reading token from SecureStore", error);
  }
  return config;
});

// Handle expired token or role mismatch
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const isAuthRoute = error.config?.url?.includes("/auth/");
    const isRoleMismatch = error.response?.status === 403 && error.response?.data?.message?.includes('is not permitted to access');

    if ((error.response?.status === 401 || isRoleMismatch) && !isAuthRoute) {
      await SecureStore.deleteItemAsync("cargozents_token");
      await SecureStore.deleteItemAsync("cargozents_user");
      router.replace("/login");
    }

    return Promise.reject(error);
  }
);

export default api;

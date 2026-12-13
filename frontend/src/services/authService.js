import api from './api';

export const registerUser = (payload) => api.post('/auth/register', payload);
export const loginUser = (payload) => api.post('/auth/login', payload);
export const verifyOtp = (payload) => api.post('/auth/verify-otp', payload);
export const resendOtp = (payload) => api.post('/auth/resend-otp', payload);
export const forgotPassword = (payload) => api.post('/auth/forgot-password', payload);
export const resetPassword = (payload) => api.post('/auth/reset-password', payload);
export const completeProfile = (payload) => api.patch('/auth/complete-profile', payload);

// Profile functions (backend uses the JWT to know who you are, so no userId)
export const getProfile = () => api.get('/auth/me');
export const updateProfile = (payload) => api.patch('/auth/me', payload);
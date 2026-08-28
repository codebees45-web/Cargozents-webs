import api from './api';

// Dashboard stats
export const getAdminStats = () => api.get('/admin/stats');

// Drivers
export const getAdminDrivers = (params = {}) => api.get('/admin/drivers', { params });
export const verifyDriver = (id) => api.patch(`/admin/drivers/${id}/verify`);
export const suspendDriver = (id) => api.patch(`/admin/drivers/${id}/suspend`);
export const deleteDriver = (id) => api.delete(`/admin/drivers/${id}`);

// Shipments
export const getAdminShipments = (params = {}) => api.get('/admin/shipments', { params });
export const updateShipmentStatus = (id, status) => api.patch(`/admin/shipments/${id}/status`, { status });
export const assignDriver = (shipmentId, driverId) => api.patch(`/admin/shipments/${shipmentId}/assign`, { driverId });

// Reports
export const getReports = (params = {}) => api.get('/admin/reports', { params });

// Payouts
export const getPayouts = (params = {}) => api.get('/admin/payouts', { params });
export const processPayout = (id) => api.patch(`/admin/payouts/${id}/process`);

// Notifications (Admin broadcast)
export const getAdminNotifications = () => api.get('/admin/notifications');
export const sendNotification = (data) => api.post('/admin/notifications', data);

// Prebookings
export const getAdminPrebookings = (params = {}) => api.get('/admin/prebookings', { params });
export const approvePrebooking = (id) => api.patch(`/admin/prebookings/${id}/approve`);
export const rejectPrebooking = (id) => api.patch(`/admin/prebookings/${id}/reject`);

// Settings
export const getAdminSettings = () => api.get('/admin/settings');
export const updateAdminSettings = (data) => api.put('/admin/settings', data);

// Users
export const getUsers = (params = {}) => api.get('/admin/users', { params });

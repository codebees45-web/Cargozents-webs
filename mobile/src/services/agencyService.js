import api from './api';

// Overview / Dashboard
export const getAgencyOverview = () => api.get('/agency/overview');

// Orders Received
export const getAgencyOrders = (params = {}) => api.get('/orders/agency', { params });
export const updateAgencyOrderStatus = (id, status) => api.patch(`/orders/${id}/status`, { status });

// Fleet (Trucks)
export const getFleet = () => api.get('/agency/fleet');
export const addTruck = (data) => api.post('/agency/fleet', data);
export const updateTruck = (id, data) => api.put(`/agency/fleet/${id}`, data);
export const deleteTruck = (id) => api.delete(`/agency/fleet/${id}`);

// Drivers
export const getAgencyDrivers = () => api.get('/agency/drivers');
export const addDriver = (data) => api.post('/agency/drivers', data);
export const removeDriver = (id) => api.delete(`/agency/drivers/${id}`);

// Fleet Tracking - live locations
export const getFleetLocations = () => api.get('/agency/fleet-locations');

// Prebooking
export const getAgencyPrebookings = () => api.get('/prebookings/agency');
export const createAgencyPrebooking = (data) => api.post('/prebookings', data);

// Notifications
export const getAgencyNotifications = () => api.get('/notifications');
export const markNotificationRead = (id) => api.patch(`/notifications/${id}/read`);

// Support
export const submitComplaint = (data) => api.post('/complaints', data);

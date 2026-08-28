import api from './api';

// Shipments
export const getMyShipments = (params = {}) => api.get('/shipments/my', { params });
export const postShipment = (data) => api.post('/shipments', data);
export const updateShipment = (id, data) => api.put(`/shipments/${id}`, data);
export const deleteShipment = (id) => api.delete(`/shipments/${id}`);
export const getShipmentById = (id) => api.get(`/shipments/${id}`);

// Products
export const getProducts = () => api.get('/products');
export const createProduct = (data) => api.post('/products', data);
export const updateProduct = (id, data) => api.put(`/products/${id}`, data);
export const deleteProduct = (id) => api.delete(`/products/${id}`);

// Orders (Shipper side)
export const getShipperOrders = (params = {}) => api.get('/orders/shipper', { params });
export const updateOrderStatus = (id, status) => api.patch(`/orders/${id}/status`, { status });

// Subscription
export const getSubscriptionPlans = () => api.get('/subscriptions/plans');
export const getCurrentSubscription = () => api.get('/subscriptions/current');
export const subscribeToPlan = (planId) => api.post('/subscriptions/subscribe', { planId });

// Notifications
export const getShipperNotifications = () => api.get('/notifications');
export const markNotificationRead = (id) => api.patch(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => api.patch('/notifications/read-all');

// Prebooking
export const getShipperPrebookings = () => api.get('/prebookings/shipper');
export const createPrebooking = (data) => api.post('/prebookings', data);
export const cancelPrebooking = (id) => api.patch(`/prebookings/${id}/cancel`);

// Support
export const submitComplaint = (data) => api.post('/complaints', data);
export const getComplaints = () => api.get('/complaints/my');

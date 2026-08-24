import api from './api';

const buyerService = {
  createShipment: async (shipmentData) => {
    const response = await api.post('/buyer/shipments', shipmentData);
    return response.data;
  },
  getMyOrders: async () => {
    const response = await api.get('/buyer/orders');
    return response.data;
  },
  getOrderById: async (orderId) => {
    const response = await api.get(`/buyer/orders/${orderId}`);
    return response.data;
  },
  cancelOrder: async (orderId) => {
    const response = await api.patch(`/buyer/orders/${orderId}/cancel`);
    return response.data;
  },
  getShipmentEstimate: async (payload) => {
    const response = await api.post('/buyer/estimate', payload);
    return response.data;
  },
  trackShipment: async (orderId) => {
    const response = await api.get(`/buyer/orders/${orderId}/tracking`);
    return response.data;
  },
  getPaymentHistory: async () => {
    const response = await api.get('/buyer/payments');
    return response.data;
  },
  getNotifications: async () => {
    const response = await api.get('/buyer/notifications');
    return response.data;
  },
  getSavedAddresses: async () => {
    const response = await api.get('/buyer/addresses');
    return response.data;
  },
  saveAddress: async (addressData) => {
    const response = await api.post('/buyer/addresses', addressData);
    return response.data;
  },
  deleteAddress: async (addressId) => {
    const response = await api.delete(`/buyer/addresses/${addressId}`);
    return response.data;
  },
};

export default buyerService;

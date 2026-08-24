import api from './api';

// Pushes one GPS fix from the driver's own device up to the backend.
export const shareLiveLocation = (coords) => api.patch('/drivers/location', coords);

// Explicitly flips the vehicle's isSharingLocation flag off.
export const stopLiveLocation = (vehicleId) => api.patch('/drivers/location/stop', { vehicleId });

// Runs the Parivahan (Sarathi/VAHAN) automated check against a document.
export const verifyDocumentWithParivahan = (documentId, payload = {}) =>
  api.post(`/drivers/documents/${documentId}/verify-parivahan`, payload);

// Toggle driver availability
export const toggleAvailability = (isAvailable) => api.patch('/drivers/availability', { isAvailable });

// Get driver's vehicles
export const getMyVehicles = () => api.get('/drivers/vehicles/mine');

// Get driver's documents
export const getMyDocuments = () => api.get('/drivers/documents/mine');

// Register a vehicle
export const registerVehicle = (data) => api.post('/drivers/vehicles', data);

// Submit a document
export const submitDocument = (data) => api.post('/drivers/documents', data);

// Get driver wallet
export const getWallet = () => api.get('/drivers/wallet');

import api from "./api";

const pricingService = {
  calculatePrice: async (payload) => {
    const response = await api.post("/pricing/calculate", payload);
    return response.data;
  },
  // Every truck class priced for one trip.
  getQuotes: async (payload) => {
    const response = await api.post("/pricing/quotes", payload);
    return response.data;
  },
  getVehicleCatalog: async () => {
    const response = await api.get("/pricing/vehicles");
    return response.data;
  },
};

export default pricingService;
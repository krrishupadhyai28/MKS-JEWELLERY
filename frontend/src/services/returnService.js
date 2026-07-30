import adminApi from "./adminApi";
import api from "./api";

const returnService = {
  createReturnRequest: async (payload) => {
    const response = await api.post("/api/returns", payload);
    return response.data;
  },

  getCustomerReturns: async () => {
    const response = await api.get("/api/returns");
    return response.data;
  },

  getCustomerReturnById: async (returnId) => {
    const response = await api.get(`/api/returns/${returnId}`);
    return response.data;
  },

  uploadCustomerReturnImages: async (returnId, images) => {
    const response = await api.post(`/api/returns/${returnId}/images`, { images });
    return response.data;
  },

  getAdminReturns: async () => {
    const response = await adminApi.get("/api/admin/returns");
    return response.data;
  },

  getAdminReturnById: async (returnId) => {
    const response = await adminApi.get(`/api/admin/returns/${returnId}`);
    return response.data;
  },

  updateAdminReturnStatus: async (returnId, payload) => {
    const response = await adminApi.put(`/api/admin/returns/${returnId}/status`, payload);
    return response.data;
  },

  processRefund: async (returnId, payload) => {
    const response = await adminApi.post(`/api/admin/returns/${returnId}/refund`, payload);
    return response.data;
  },
};

export default returnService;

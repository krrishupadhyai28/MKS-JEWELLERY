import adminApi from "./adminApi";
import api from "./api";

const bannerService = {
  getActiveBanners: async () => {
    const response = await api.get("/api/banners/active");
    return response.data;
  },

  getAdminBanners: async () => {
    const response = await adminApi.get("/api/admin/banners");
    return response.data;
  },

  createBanner: async (payload) => {
    const response = await adminApi.post("/api/admin/banners", payload);
    return response.data;
  },

  updateBanner: async (bannerId, payload) => {
    const response = await adminApi.put(`/api/admin/banners/${bannerId}`, payload);
    return response.data;
  },

  deleteBanner: async (bannerId) => {
    const response = await adminApi.delete(`/api/admin/banners/${bannerId}`);
    return response.data;
  },

  toggleBanner: async (bannerId) => {
    const response = await adminApi.put(`/api/admin/banners/${bannerId}/toggle`);
    return response.data;
  },
};

export default bannerService;

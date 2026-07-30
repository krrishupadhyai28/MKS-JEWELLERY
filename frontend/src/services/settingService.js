import adminApi from "./adminApi";
import api from "./api";

const settingService = {
  getAllAdminSettings: async () => {
    const response = await adminApi.get("/api/admin/settings");
    return response.data;
  },

  getAdminSettingSection: async (section) => {
    const response = await adminApi.get(`/api/admin/settings/${section}`);
    return response.data;
  },

  updateAdminSettingSection: async (section, data) => {
    const response = await adminApi.put(`/api/admin/settings/${section}`, data);
    return response.data;
  },

  getAdminProfile: async () => {
    const response = await adminApi.get("/api/admin/profile");
    return response.data;
  },

  updateAdminProfile: async (data) => {
    const response = await adminApi.put("/api/admin/profile", data);
    return response.data;
  },

  changePassword: async (data) => {
    const response = await api.put("/api/auth/change-password", data);
    return response.data;
  },

  getCustomerAccountSettings: async () => {
    const response = await api.get("/api/auth/account-settings");
    return response.data;
  },

  updateCustomerAccountSettings: async (data) => {
    const response = await api.put("/api/auth/account-settings", data);
    return response.data;
  },
};

export default settingService;

import adminApi from "./adminApi";
import api from "./api";

const cmsService = {
  getAdminPages: async () => {
    const response = await adminApi.get("/api/admin/cms/pages");
    return response.data;
  },

  createPage: async (payload) => {
    const response = await adminApi.post("/api/admin/cms/pages", payload);
    return response.data;
  },

  updatePage: async (pageId, payload) => {
    const response = await adminApi.put(`/api/admin/cms/pages/${pageId}`, payload);
    return response.data;
  },

  publishPage: async (pageId) => {
    const response = await adminApi.put(`/api/admin/cms/pages/${pageId}/publish`);
    return response.data;
  },

  getPublishedPage: async (slug) => {
    const response = await api.get(`/api/cms/${slug}`);
    return response.data;
  },
};

export default cmsService;

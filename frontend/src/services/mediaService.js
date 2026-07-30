import adminApi from "./adminApi";

const mediaService = {
  getFolders: async () => {
    const response = await adminApi.get("/api/admin/media/folders");
    return response.data;
  },

  createFolder: async (payload) => {
    const response = await adminApi.post("/api/admin/media/folders", payload);
    return response.data;
  },

  getAssets: async (folderId = null) => {
    const response = await adminApi.get("/api/admin/media", {
      params: { folder_id: folderId },
    });
    return response.data;
  },

  uploadAsset: async (payload) => {
    const response = await adminApi.post("/api/admin/media/upload", payload);
    return response.data;
  },

  replaceAsset: async (assetId, payload) => {
    const response = await adminApi.put(`/api/admin/media/${assetId}/replace`, payload);
    return response.data;
  },

  deleteAsset: async (assetId) => {
    const response = await adminApi.delete(`/api/admin/media/${assetId}`);
    return response.data;
  },

  searchAssets: async (query) => {
    const response = await adminApi.get("/api/admin/media/search", {
      params: { q: query },
    });
    return response.data;
  },
};

export default mediaService;

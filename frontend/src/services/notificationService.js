import adminApi from "./adminApi";
import api from "./api";

const notificationService = {
  getNotifications: async () => {
    const response = await api.get("/api/notifications");
    return response.data;
  },

  markAsRead: async (notificationId) => {
    const response = await api.put(`/api/notifications/${notificationId}/read`);
    return response.data;
  },

  markAllAsRead: async () => {
    const response = await api.put("/api/notifications/read-all");
    return response.data;
  },

  getUnreadCount: async (isAdmin = false) => {
    const client = isAdmin ? adminApi : api;

    const response = await client.get(
      "/api/notifications/unread-count"
    );

    return response.data;
  },

  getAdminNotifications: async () => {
    const response = await adminApi.get("/api/notifications");
    return response.data;
  },
};

export default notificationService;

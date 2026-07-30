import api from "./api";
import adminApi from "./adminApi";

const authService = {
  adminLogin: async (credentials) => {
    const response = await adminApi.post("/api/admin/login", credentials);
    
    // Normalizing backend keys ('user' -> 'admin') for frontend compatibility
    return {
      token: response.data.token,
      admin: response.data.user,
    };
  },

  customerLogin: async (credentials) => {
    const response = await api.post("/api/auth/login", credentials);
    return response.data;
  },

  forgotPassword: async ({ email, role }) => {
    const response = await api.post("/api/auth/forgot-password", { email, role });
    return response.data;
  },

  verifyOtp: async ({ email, otp, role }) => {
    const response = await api.post("/api/auth/verify-otp", { email, otp, role });
    return response.data;
  },

  resetPassword: async ({ email, resetToken, newPassword, confirmPassword, role }) => {
    const response = await api.post("/api/auth/reset-password", {
      email,
      resetToken,
      newPassword,
      confirmPassword,
      role,
    });
    return response.data;
  },

  changePassword: async ({ currentPassword, newPassword, confirmPassword, isAdmin = false }) => {
    const client = isAdmin ? adminApi : api;
    const response = await client.put("/api/auth/change-password", {
      currentPassword,
      newPassword,
      confirmPassword,
    });
    return response.data;
  },
};

export default authService;
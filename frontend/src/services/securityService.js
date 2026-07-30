import api from "./api";

const securityService = {
  async changePassword(data) {
    const response = await api.put(
      "/api/auth/change-password",
      {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
        confirmPassword: data.confirmPassword,
      }
    );

    return response.data;
  },
};

export default securityService;
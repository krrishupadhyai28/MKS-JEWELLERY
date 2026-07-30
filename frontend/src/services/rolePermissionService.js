import adminApi from "./adminApi";

const rolePermissionService = {
  getRoles: async () => {
    const response = await adminApi.get("/api/admin/roles");
    return response.data;
  },

  createRole: async (payload) => {
    const response = await adminApi.post("/api/admin/roles", payload);
    return response.data;
  },

  updateRole: async (roleId, payload) => {
    const response = await adminApi.put(`/api/admin/roles/${roleId}`, payload);
    return response.data;
  },

  deleteRole: async (roleId) => {
    const response = await adminApi.delete(`/api/admin/roles/${roleId}`);
    return response.data;
  },

  getPermissions: async () => {
    const response = await adminApi.get("/api/admin/permissions");
    return response.data;
  },

  getRolePermissions: async (roleId) => {
    const response = await adminApi.get(
      `/api/admin/roles/${roleId}/permissions`
    );
    return response.data;
  },

  updateRolePermissions: async (roleId, permissionIds) => {
    const response = await adminApi.put(`/api/admin/roles/${roleId}/permissions`, {
      permission_ids: permissionIds,
    });
    return response.data;
  },

  assignUserRole: async (userId, roleId) => {
    const response = await adminApi.put(`/api/admin/users/${userId}/role`, {
      role_id: roleId,
    });
    return response.data;
  },
};

export default rolePermissionService;
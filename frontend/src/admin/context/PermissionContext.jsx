import { createContext, useContext, useMemo } from "react";
import { useAuth } from "./AuthContext";

const PermissionContext = createContext({
  permissions: [],
  roles: [],
  hasPermission: () => false,
  hasRole: () => false,
});

export function PermissionProvider({ children }) {
  const { admin } = useAuth();

  const permissions = useMemo(
    () => (Array.isArray(admin?.permissions) ? admin.permissions : []),
    [admin]
  );

  const roles = useMemo(
    () => (Array.isArray(admin?.roles) ? admin.roles : []),
    [admin]
  );

  const hasPermission = (permissionCode) => permissions.includes(permissionCode);
  const hasRole = (roleCode) => roles.some((role) => role.code === roleCode);

  return (
    <PermissionContext.Provider
      value={{
        permissions,
        roles,
        hasPermission,
        hasRole,
      }}
    >
      {children}
    </PermissionContext.Provider>
  );
}

export function usePermissions() {
  return useContext(PermissionContext);
}

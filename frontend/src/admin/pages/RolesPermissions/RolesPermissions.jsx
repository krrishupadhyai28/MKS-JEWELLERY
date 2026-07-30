import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import rolePermissionService from "../../../services/rolePermissionService";

function RolesPermissions() {
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [selectedPermissionIds, setSelectedPermissionIds] = useState([]);
  const [newRoleCode, setNewRoleCode] = useState("");
  const [newRoleName, setNewRoleName] = useState("");

  // STEP 3: Left unchanged
  const fetchRolePermissions = async (roleId) => {
    try {
      const ids = await rolePermissionService.getRolePermissions(roleId);
      // Ensure ids is an array of permission IDs
      setSelectedPermissionIds(Array.isArray(ids) ? ids : []);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load role permissions");
      setSelectedPermissionIds([]);
    }
  };

  // STEP 4: Left unchanged
  const handleRoleSelect = async (role) => {
    setSelectedRoleId(role.role_id);
    await fetchRolePermissions(role.role_id);
  };

  // STEP 5: Left unchanged
  const loadAll = async () => {
    try {
      setLoading(true);
      const [rolesData, permissionsData] = await Promise.all([
        rolePermissionService.getRoles(),
        rolePermissionService.getPermissions(),
      ]);

      const validRoles = Array.isArray(rolesData) ? rolesData : [];
      setRoles(validRoles);
      setPermissions(Array.isArray(permissionsData) ? permissionsData : []);

      // Auto-select the first role on initial load if none is selected
      if (validRoles.length > 0 && !selectedRoleId) {
        const defaultRole = validRoles[0];
        setSelectedRoleId(defaultRole.role_id);
        await fetchRolePermissions(defaultRole.role_id);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load roles and permissions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const groupedPermissions = useMemo(() => {
    return permissions.reduce((acc, item) => {
      const key = item.module || "general";
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {});
  }, [permissions]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Roles & Permissions</h1>
        <p className="mt-2 text-gray-500">Manage roles, module access and API-level permissions.</p>
      </div>

      {/* Create New Role */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="grid gap-3 md:grid-cols-3">
          <input
            value={newRoleCode}
            onChange={(e) => setNewRoleCode(e.target.value)}
            placeholder="Role code (manager)"
            className="rounded-xl border border-gray-300 px-4 py-3"
          />
          <input
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
            placeholder="Role name"
            className="rounded-xl border border-gray-300 px-4 py-3"
          />
          <button
            onClick={async () => {
              if (!newRoleCode.trim() || !newRoleName.trim()) {
                toast.error("Role code and name are required");
                return;
              }
              await rolePermissionService.createRole({
                code: newRoleCode.trim(),
                name: newRoleName.trim(),
              });
              setNewRoleCode("");
              setNewRoleName("");
              toast.success("Role created");
              await loadAll();
            }}
            className="rounded-xl bg-black px-4 py-3 font-semibold text-white"
          >
            Create Role
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Role List - STEP 6: Kept handleRoleSelect */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-gray-900">Roles</h2>
          {loading ? (
            <p className="mt-3 text-sm text-gray-500">Loading roles...</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {roles.map((role) => (
                <li key={role.role_id} className="flex items-center gap-2">
                  <button
                    onClick={() => handleRoleSelect(role)}
                    className={`flex-1 rounded-lg px-3 py-2 text-left text-sm ${
                      selectedRoleId === role.role_id
                        ? "bg-[#C9A227] text-white"
                        : "border border-gray-300 text-gray-700"
                    }`}
                  >
                    {role.name}
                  </button>
                  {!role.is_system && (
                    <button
                      onClick={async () => {
                        await rolePermissionService.deleteRole(role.role_id);
                        toast.success("Role deleted");
                        if (selectedRoleId === role.role_id) {
                          setSelectedRoleId(null);
                        }
                        await loadAll();
                      }}
                      className="rounded-lg border border-red-500 px-2 py-1 text-xs text-red-500"
                    >
                      Delete
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Permissions Grid */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="font-semibold text-gray-900">Permission Matrix</h2>
          <p className="mt-1 text-sm text-gray-500">Select permissions and save for selected role.</p>

          <div className="mt-4 space-y-4">
            {Object.entries(groupedPermissions).map(([module, list]) => (
              <div key={module} className="rounded-lg border border-gray-200 p-3">
                <h3 className="font-semibold capitalize text-gray-800">{module}</h3>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {list.map((perm) => {
                    const checked = selectedPermissionIds.includes(perm.permission_id);
                    return (
                      <label key={perm.permission_id} className="flex items-center gap-2 text-sm text-gray-700">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedPermissionIds((prev) => [...prev, perm.permission_id]);
                            } else {
                              setSelectedPermissionIds((prev) =>
                                prev.filter((id) => id !== perm.permission_id)
                              );
                            }
                          }}
                        />
                        {perm.code}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* STEP 7: Updated Save Button logic */}
          <button
            onClick={async () => {
              if (!selectedRoleId) {
                toast.error("Select a role first");
                return;
              }
              await rolePermissionService.updateRolePermissions(
                selectedRoleId,
                selectedPermissionIds
              );
              await fetchRolePermissions(selectedRoleId);
              toast.success("Permissions updated");
            }}
            className="mt-5 rounded-xl bg-black px-6 py-3 text-white"
          >
            Save Permissions
          </button>
        </div>
      </div>
    </div>
  );
}

export default RolesPermissions;
import { Link, useNavigate } from "react-router-dom";
import { useState, useCallback, useMemo } from "react";
import MainLayout from "../../layouts/MainLayout";
import { useCustomerAuth } from "../../context/CustomerAuthContext";
import toast from "react-hot-toast";
import api from "../../../services/api";
import securityService from "../../../services/securityService";

const initialForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

function Security() {
  const navigate = useNavigate();
  const { logout } = useCustomerAuth();

  const [formData, setFormData] = useState(initialForm);

  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const hasChanges = useMemo(
    () => JSON.stringify(formData) !== JSON.stringify(initialForm),
    [formData]
  );

  const passwordChecks = useMemo(() => {
    const password = formData.newPassword;

    return {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /\d/.test(password),
      special: /[^A-Za-z0-9]/.test(password),
    };
  }, [formData.newPassword]);

  const strength = useMemo(() => {
    const passed = Object.values(passwordChecks).filter(Boolean).length;

    if (passed <= 2)
      return {
        label: "Weak",
        color: "bg-red-500",
      };

    if (passed === 3 || passed === 4)
      return {
        label: "Medium",
        color: "bg-yellow-500",
      };

    return {
      label: "Strong",
      color: "bg-green-600",
    };
  }, [passwordChecks]);

  const validateForm = useCallback(() => {
    if (!formData.currentPassword.trim()) {
      return "Current password is required.";
    }

    if (!formData.newPassword.trim()) {
      return "New password is required.";
    }

    if (!formData.confirmPassword.trim()) {
      return "Confirm password is required.";
    }

    if (formData.newPassword !== formData.confirmPassword) {
      return "New password and confirm password must match.";
    }

    if (!Object.values(passwordChecks).every(Boolean)) {
      return "Please create a stronger password.";
    }

    return "";
  }, [formData, passwordChecks]);

  const handleChangePassword = async (e) => {
    e.preventDefault();

    const validationError = validateForm();

    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      setSaving(true);

      const response = await securityService.changePassword(formData);

      toast.success(
        response.message || "Password changed successfully."
      );

      setFormData(initialForm);
    } catch (error) {
      toast.error(
        error.response?.data?.error || "Failed to change password."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);

    try {
      await api.post("/api/auth/logout");
    } catch (error) {
      console.error(error);
    } finally {
      if (typeof logout === "function") {
        logout();
      }

      toast.success("Logged out successfully");

      setLoggingOut(false);

      navigate("/");
    }
  };

  return (
    <MainLayout>
      <section className="min-h-screen bg-[#FAF7F2] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold sm:text-4xl lg:text-5xl">
            Security
          </h1>

          <p className="mt-3 text-gray-500">
            Change your account password securely.
          </p>

          <div className="mt-12 grid gap-8 lg:grid-cols-4">
            {/* Sidebar */}
            <div className="h-fit rounded-3xl bg-white p-6 shadow-lg">
              <Link
                to="/profile"
                className="block w-full rounded-xl border py-3 text-center font-medium transition duration-300 hover:bg-[#C9A227] hover:text-white"
              >
                Profile
              </Link>

              <Link
                to="/account-settings"
                className="mt-4 block w-full rounded-xl border py-3 text-center font-medium transition duration-300 hover:bg-[#C9A227] hover:text-white"
              >
                Account Settings
              </Link>

              <Link
                to="/orders"
                className="mt-4 block w-full rounded-xl border py-3 text-center font-medium transition duration-300 hover:bg-[#C9A227] hover:text-white"
              >
                My Orders
              </Link>

              <Link
                to="/saved-address"
                className="mt-4 block w-full rounded-xl border py-3 text-center font-medium transition duration-300 hover:bg-[#C9A227] hover:text-white"
              >
                Saved Address
              </Link>

              <Link
                to="/wishlist"
                className="mt-4 block w-full rounded-xl border py-3 text-center font-medium transition duration-300 hover:bg-[#C9A227] hover:text-white"
              >
                Wishlist
              </Link>

              <Link
                to="/security"
                className="mt-4 block w-full rounded-xl bg-black py-3 text-center font-medium text-white"
              >
                Security
              </Link>

              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="mt-4 w-full rounded-xl border border-red-500 py-3 font-medium text-red-500 transition duration-300 hover:bg-red-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>

            {/* Content */}
            <div className="lg:col-span-3">
              <div className="rounded-3xl bg-white p-6 shadow-lg sm:p-8">
                <h2 className="text-2xl font-bold sm:text-3xl">
                  Change Password
                </h2>

                <p className="mt-2 text-gray-500">
                  Update your password to keep your account secure.
                </p>

                <form
                  onSubmit={handleChangePassword}
                  className="mt-8 space-y-6"
                >
                  {/* Current Password */}
                  <div>
                    <label className="mb-2 block font-medium">
                      Current Password
                    </label>

                    <div className="relative">
                      <input
                        type={showCurrentPassword ? "text" : "password"}
                        value={formData.currentPassword}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            currentPassword: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border p-4 pr-20 outline-none focus:border-[#C9A227]"
                        placeholder="Current Password"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowCurrentPassword(!showCurrentPassword)
                        }
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-[#C9A227]"
                      >
                        {showCurrentPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="mb-2 block font-medium">
                      New Password
                    </label>

                    <div className="relative">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        value={formData.newPassword}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            newPassword: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border p-4 pr-20 outline-none focus:border-[#C9A227]"
                        placeholder="New Password"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowNewPassword(!showNewPassword)
                        }
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-[#C9A227]"
                      >
                        {showNewPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="mb-2 block font-medium">
                      Confirm New Password
                    </label>

                    <div className="relative">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        value={formData.confirmPassword}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            confirmPassword: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border p-4 pr-20 outline-none focus:border-[#C9A227]"
                        placeholder="Confirm New Password"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword(!showConfirmPassword)
                        }
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-[#C9A227]"
                      >
                        {showConfirmPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  {/* Password Strength */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-medium">
                        Password Strength
                      </span>

                      <span
                        className={`font-semibold ${
                          strength.label === "Strong"
                            ? "text-green-600"
                            : strength.label === "Medium"
                            ? "text-yellow-600"
                            : "text-red-600"
                        }`}
                      >
                        {strength.label}
                      </span>
                    </div>

                    <div className="h-3 overflow-hidden rounded-full bg-gray-200">
                      <div
                        className={`${strength.color} h-full transition-all duration-300`}
                        style={{
                          width: `${
                            (Object.values(passwordChecks).filter(Boolean)
                              .length /
                              5) *
                            100
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Password Requirements */}
                  <div className="rounded-2xl border bg-gray-50 p-5">
                    <h3 className="mb-3 font-semibold">
                      Password Requirements
                    </h3>

                    <ul className="space-y-2 text-sm">
                      <li
                        className={
                          passwordChecks.length
                            ? "text-green-600"
                            : "text-gray-500"
                        }
                      >
                        ✓ At least 8 characters
                      </li>

                      <li
                        className={
                          passwordChecks.uppercase
                            ? "text-green-600"
                            : "text-gray-500"
                        }
                      >
                        ✓ One uppercase letter
                      </li>

                      <li
                        className={
                          passwordChecks.lowercase
                            ? "text-green-600"
                            : "text-gray-500"
                        }
                      >
                        ✓ One lowercase letter
                      </li>

                      <li
                        className={
                          passwordChecks.number
                            ? "text-green-600"
                            : "text-gray-500"
                        }
                      >
                        ✓ One number
                      </li>

                      <li
                        className={
                          passwordChecks.special
                            ? "text-green-600"
                            : "text-gray-500"
                        }
                      >
                        ✓ One special character
                      </li>
                    </ul>
                  </div>

                  <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => setFormData(initialForm)}
                      disabled={!hasChanges || saving}
                      className="w-full rounded-xl border border-gray-300 px-8 py-4 font-semibold transition duration-300 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    >
                      Reset
                    </button>

                    <button
                      type="submit"
                      disabled={!hasChanges || saving}
                      className="w-full rounded-xl bg-black px-8 py-4 font-semibold text-white transition duration-300 hover:bg-[#C9A227] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    >
                      {saving ? "Updating..." : "Change Password"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default Security;
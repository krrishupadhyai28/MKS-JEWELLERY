import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FaArrowLeft, FaEye, FaEyeSlash, FaLock } from "react-icons/fa";
import toast from "react-hot-toast";
import authService from "../../../services/authService";

const validatePassword = (password, confirmPassword) => {
  if (!password || !confirmPassword) return "Both password fields are required.";
  if (password !== confirmPassword) return "Passwords do not match.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password) || !/[!@#$%^&*()_\-+=[\]{}|\\:;"'<>,.?/~`]/.test(password)) {
    return "Password must include uppercase, lowercase, number and special character.";
  }
  return "";
};

function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = useMemo(() => location.state?.email || sessionStorage.getItem("adminResetEmail") || "", [location.state]);
  const role = location.state?.role || "admin";
  const resetToken = sessionStorage.getItem("adminResetToken") || "";

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({ password: "", confirmPassword: "" });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!email || !resetToken) {
      toast.error("Reset session expired. Please request a new OTP.");
      navigate("/admin/forgot-password");
      return;
    }

    const validationError = validatePassword(formData.password, formData.confirmPassword);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      setSaving(true);
      const response = await authService.resetPassword({
        email,
        resetToken,
        newPassword: formData.password,
        confirmPassword: formData.confirmPassword,
        role,
      });

      toast.success(response.message || "Password reset successful.");
      sessionStorage.removeItem("adminResetToken");
      sessionStorage.removeItem("adminResetEmail");
      navigate("/admin/login");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to reset password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F6F2] p-6">
      <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-2xl">
        <div className="flex justify-center">
          <img src="/logo.png" alt="MK Jewellers" className="h-20" />
        </div>

        <div className="mt-6 text-center">
          <h1 className="text-3xl font-bold text-gray-900">Reset Password</h1>
          <p className="mt-2 text-gray-500">Create a new secure password for {email || "your account"}.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6" noValidate>
          <div>
            <label htmlFor="admin-new-password" className="mb-2 block font-medium">
              New Password
            </label>
            <div className="relative">
              <FaLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                id="admin-new-password"
                type={showPassword ? "text" : "password"}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter new password"
                className="w-full rounded-xl border border-gray-300 py-3 pl-12 pr-12 outline-none focus:border-[#C9A227]"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
                aria-label={showPassword ? "Hide new password" : "Show new password"}
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="admin-confirm-password" className="mb-2 block font-medium">
              Confirm Password
            </label>
            <div className="relative">
              <FaLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                id="admin-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Confirm password"
                className="w-full rounded-xl border border-gray-300 py-3 pl-12 pr-12 outline-none focus:border-[#C9A227]"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              >
                {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#C9A227] py-3 font-semibold text-white transition hover:bg-[#B08D1F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Resetting..." : "Reset Password"}
          </button>
        </form>

        <div className="mt-8 text-center">
          <Link to="/admin/login" className="inline-flex items-center gap-2 font-medium text-[#C9A227] hover:underline">
            <FaArrowLeft />
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ResetPassword;

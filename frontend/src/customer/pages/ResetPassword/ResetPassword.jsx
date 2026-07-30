import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../layouts/MainLayout";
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
  const navigate = useNavigate();
  const location = useLocation();
  const email = useMemo(
    () => location.state?.email || sessionStorage.getItem("customerResetEmail") || "",
    [location.state]
  );
  const role = location.state?.role || "customer";
  const resetToken = sessionStorage.getItem("customerResetToken") || "";

  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!email || !resetToken) {
      toast.error("Reset session expired. Please request OTP again.");
      navigate("/forgot-password");
      return;
    }

    const validationError = validatePassword(newPassword, confirmPassword);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      setSaving(true);
      const response = await authService.resetPassword({
        email,
        role,
        resetToken,
        newPassword,
        confirmPassword,
      });

      toast.success(response.message || "Password reset successful.");
      sessionStorage.removeItem("customerResetToken");
      sessionStorage.removeItem("customerResetEmail");
      navigate("/login");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to reset password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <MainLayout>
      <section className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-6 py-16">
        <div className="w-full max-w-md rounded-3xl bg-white p-10 shadow-xl">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-[#111111]">Reset Password</h1>
            <p className="mt-3 text-gray-500">Create a new password for {email || "your account"}.</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-10 space-y-6">
            <div>
              <label htmlFor="customer-new-password" className="mb-2 block font-medium text-gray-700">
                New Password
              </label>
              <input
                id="customer-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-4 py-4 outline-none focus:border-[#C9A227]"
                autoComplete="new-password"
                required
              />
            </div>

            <div>
              <label htmlFor="customer-confirm-password" className="mb-2 block font-medium text-gray-700">
                Confirm Password
              </label>
              <input
                id="customer-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-4 py-4 outline-none focus:border-[#C9A227]"
                autoComplete="new-password"
                required
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-black py-4 font-semibold text-white transition hover:bg-[#C9A227] disabled:cursor-not-allowed disabled:bg-gray-400"
            >
              {saving ? "Resetting..." : "Reset Password"}
            </button>
          </form>

          <div className="mt-8 text-center">
            <Link to="/login" className="font-semibold text-[#C9A227] hover:underline">
              ← Back to Login
            </Link>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default ResetPassword;

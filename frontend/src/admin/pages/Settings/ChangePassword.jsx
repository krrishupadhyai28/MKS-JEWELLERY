import { useState } from "react";
import { FaLock, FaEye, FaEyeSlash } from "react-icons/fa";
import toast from "react-hot-toast";
import authService from "../../../services/authService";

const initialState = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const validatePasswordChange = ({ currentPassword, newPassword, confirmPassword }) => {
  if (!currentPassword || !newPassword || !confirmPassword) {
    return "All password fields are required.";
  }
  if (newPassword !== confirmPassword) {
    return "New password and confirm password do not match.";
  }
  if (newPassword.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/\d/.test(newPassword) || !/[!@#$%^&*()_\-+=[\]{}|\\:;"'<>,.?/~`]/.test(newPassword)) {
    return "Password must include uppercase, lowercase, number, and special character.";
  }
  return "";
};

function ChangePassword() {
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [formData, setFormData] = useState(initialState);
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errorMessage = validatePasswordChange(formData);
    if (errorMessage) {
      toast.error(errorMessage);
      return;
    }

    try {
      setSaving(true);
      const response = await authService.changePassword({
        ...formData,
        isAdmin: true,
      });
      toast.success(response.message || "Password updated successfully.");
      setFormData(initialState);
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to update password.");
    } finally {
      setSaving(false);
    }
  };

  const passwordInput = (label, id, name, value, show, setShow, placeholder) => (
    <div>
      <label htmlFor={id} className="mb-2 block font-medium">
        {label}
      </label>
      <div className="relative">
        <FaLock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          id={id}
          type={show ? "text" : "password"}
          name={name}
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          className="w-full rounded-xl border border-gray-300 py-3 pl-11 pr-12 outline-none focus:border-[#C9A227]"
          required
          autoComplete={name === "currentPassword" ? "current-password" : "new-password"}
        />
        <button
          type="button"
          onClick={() => setShow((prev) => !prev)}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
          aria-label={show ? `Hide ${label}` : `Show ${label}`}
        >
          {show ? <FaEyeSlash /> : <FaEye />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Change Password</h1>
        <p className="mt-2 text-gray-500">Update your account password for better security.</p>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {passwordInput(
            "Current Password",
            "currentPassword",
            "currentPassword",
            formData.currentPassword,
            showCurrent,
            setShowCurrent,
            "Enter current password"
          )}

          {passwordInput(
            "New Password",
            "newPassword",
            "newPassword",
            formData.newPassword,
            showNew,
            setShowNew,
            "Enter new password"
          )}

          {passwordInput(
            "Confirm New Password",
            "confirmPassword",
            "confirmPassword",
            formData.confirmPassword,
            showConfirm,
            setShowConfirm,
            "Confirm new password"
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#C9A227] px-8 py-3 font-semibold text-white transition hover:bg-[#b08d1f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ChangePassword;

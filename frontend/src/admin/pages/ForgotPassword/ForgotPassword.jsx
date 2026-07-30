import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaArrowLeft, FaEnvelope } from "react-icons/fa";
import toast from "react-hot-toast";
import authService from "../../../services/authService";

function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error("Please enter a valid email address.");
      return;
    }

    try {
      setLoading(true);
      const response = await authService.forgotPassword({
        email: email.trim(),
        role: "admin",
      });

      if (response.debugOtp) {
        toast.success(`OTP generated (dev): ${response.debugOtp}`);
      } else {
        toast.success(response.message || "If the account exists, an OTP has been sent.");
      }

      navigate("/admin/verify-otp", { state: { email: email.trim(), role: "admin" } });
    } catch (error) {
      toast.error(error.response?.data?.error || "Unable to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F6F2] p-6">
      <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-2xl">
        <div className="flex justify-center">
          <img src="/logo.png" alt="MK Jewellers" className="h-20" />
        </div>

        <div className="mt-6 text-center">
          <h1 className="text-3xl font-bold text-gray-900">Forgot Password</h1>
          <p className="mt-2 text-gray-500">Enter your registered admin email to receive an OTP.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6" noValidate>
          <div>
            <label htmlFor="admin-forgot-email" className="mb-2 block font-medium">
              Email Address
            </label>
            <div className="relative">
              <FaEnvelope className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                id="admin-forgot-email"
                type="email"
                placeholder="admin@mkjewellers.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-gray-300 py-3 pl-12 pr-4 outline-none focus:border-[#C9A227]"
                required
                autoComplete="email"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#C9A227] py-3 font-semibold text-white transition hover:bg-[#B08D1F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Sending..." : "Send OTP"}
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

export default ForgotPassword;

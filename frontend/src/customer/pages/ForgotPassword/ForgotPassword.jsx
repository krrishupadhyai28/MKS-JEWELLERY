import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiMail } from "react-icons/fi";
import MainLayout from "../../layouts/MainLayout";
import toast from "react-hot-toast";
import authService from "../../../services/authService";

function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      toast.error("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const response = await authService.forgotPassword({
        email: normalizedEmail,
        role: "customer",
      });

      if (response.debugOtp) {
        toast.success(`OTP generated (dev): ${response.debugOtp}`);
      } else {
        toast.success(response.message || "If the account exists, OTP has been sent.");
      }

      navigate("/verify-otp", { state: { email: normalizedEmail, role: "customer" } });
    } catch (error) {
      toast.error(error.response?.data?.error || "Unable to send reset OTP.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <section className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-6 py-16">
        <div className="w-full max-w-md rounded-3xl bg-white p-10 shadow-xl">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-[#111111]">Forgot Password</h1>
            <p className="mt-3 text-gray-500">
              Enter your registered email address and we&apos;ll send you a 6-digit OTP.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-10 space-y-6" noValidate>
            <div>
              <label htmlFor="customer-forgot-email" className="mb-2 block font-medium text-gray-700">
                Email Address
              </label>

              <div className="flex items-center rounded-xl border border-gray-300 bg-white px-4 transition focus-within:border-[#C9A227]">
                <FiMail className="text-gray-400" />
                <input
                  id="customer-forgot-email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-4 outline-none"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-black py-4 font-semibold text-white transition hover:bg-[#C9A227] disabled:cursor-not-allowed disabled:bg-gray-400"
            >
              {loading ? "Sending..." : "Send OTP"}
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

export default ForgotPassword;

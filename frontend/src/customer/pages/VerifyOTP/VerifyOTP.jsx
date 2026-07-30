import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../layouts/MainLayout";
import toast from "react-hot-toast";
import authService from "../../../services/authService";

function VerifyOTP() {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || "";
  const role = location.state?.role || "customer";
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const inputRefs = useRef([]);

  const handleChange = (value, index) => {
    if (!/^[0-9]?$/.test(value)) return;
    const next = [...otp];
    next[index] = value;
    setOtp(next);
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) {
      toast.error("Session expired. Please request OTP again.");
      navigate("/forgot-password");
      return;
    }

    const enteredOtp = otp.join("");
    if (!/^\d{6}$/.test(enteredOtp)) {
      toast.error("Please enter a valid 6-digit OTP.");
      return;
    }

    try {
      setLoading(true);
      const response = await authService.verifyOtp({
        email,
        otp: enteredOtp,
        role,
      });
      sessionStorage.setItem("customerResetToken", response.resetToken);
      sessionStorage.setItem("customerResetEmail", email);
      toast.success(response.message || "OTP verified successfully.");
      navigate("/reset-password", { state: { email, role } });
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to verify OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      toast.error("Session expired. Please request OTP again.");
      navigate("/forgot-password");
      return;
    }

    try {
      setResending(true);
      const response = await authService.forgotPassword({ email, role });
      if (response.debugOtp) {
        toast.success(`OTP regenerated (dev): ${response.debugOtp}`);
      } else {
        toast.success(response.message || "OTP resent successfully.");
      }
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (error) {
      toast.error(error.response?.data?.error || "Unable to resend OTP.");
    } finally {
      setResending(false);
    }
  };

  return (
    <MainLayout>
      <section className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-6 py-16">
        <div className="w-full max-w-md rounded-3xl bg-white p-10 shadow-xl">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-[#111111]">Verify OTP</h1>
            <p className="mt-3 text-gray-500">Enter the 6-digit OTP sent to {email || "your email"}.</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-10 space-y-6">
            <div className="flex justify-center gap-3">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(element) => {
                    inputRefs.current[index] = element;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleChange(e.target.value, index)}
                  className="h-14 w-12 rounded-xl border border-gray-300 text-center text-xl font-semibold outline-none focus:border-[#C9A227]"
                  aria-label={`OTP digit ${index + 1}`}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-black py-4 font-semibold text-white transition hover:bg-[#C9A227] disabled:cursor-not-allowed disabled:bg-gray-400"
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="font-semibold text-[#C9A227] hover:underline disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resending ? "Resending..." : "Resend OTP"}
            </button>
          </div>

          <div className="mt-4 text-center">
            <Link to="/forgot-password" className="font-semibold text-[#C9A227] hover:underline">
              ← Back
            </Link>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default VerifyOTP;
